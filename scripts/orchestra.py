"""The CosmosMotion orchestra: every instrument is synthesised with numpy.

Call `start(seconds, seed)`, play instruments, then `finish(path, arc)`.
"""
import subprocess
import tempfile
import wave
from pathlib import Path

import numpy as np

SR = 48000
LENGTH = N = rng = T = dry = wet = None
TRANSPOSE = 0


def start(seconds, seed, transpose=0):
    global LENGTH, N, rng, T, dry, wet, TRANSPOSE
    LENGTH = float(seconds)
    N = int(SR * LENGTH)
    rng = np.random.default_rng(seed)
    T = np.arange(N) / SR
    dry = np.zeros((2, N))
    wet = np.zeros((2, N))  # reverb send
    TRANSPOSE = transpose


NOTE = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}


def hz(name):
    return 440.0 * 2 ** ((NOTE[name[:-1]] + 12 * (int(name[-1]) + 1) - 69 + TRANSPOSE) / 12)


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def place(sig, at, pan=0.0, gain=1.0, send=0.5):
    i = int(at * SR)
    if i >= N:
        return
    sig = sig[: N - i] * gain
    a = (pan + 1) * np.pi / 4
    for ch, g in enumerate((np.cos(a), np.sin(a))):
        dry[ch, i : i + len(sig)] += sig * g * (1 - send * 0.5)
        wet[ch, i : i + len(sig)] += sig * g * send


def env(dur, attack, release):
    t = np.arange(int(dur * SR)) / SR
    return smooth(t / attack) * smooth((dur - t) / release)


def strings(names, at, dur, gain=0.05, attack=2.2, release=2.6, bright=1.0):
    """Ensemble pad: several detuned players per note, soft bow spectrum."""
    t = np.arange(int(dur * SR)) / SR
    e = env(dur, attack, release)
    for k, name in enumerate(names):
        f0 = hz(name)
        for player in range(4):
            det = 2 ** (rng.normal(0, 4.5) / 1200)
            vib = 0.0022 * np.sin(2 * np.pi * rng.uniform(4.2, 5.4) * t + rng.uniform(0, 6.28)) * smooth(t / 2)
            phase = 2 * np.pi * np.cumsum(f0 * det * (1 + vib)) / SR + rng.uniform(0, 6.28)
            s = np.zeros_like(t)
            for h in range(1, 13):
                if f0 * h > 9000:
                    break
                cutoff = np.exp(-(f0 * h) / (1500 * bright))
                s += np.sin(h * phase + rng.uniform(0, 6.28)) * cutoff / h ** 0.9
            swell = 1 + 0.16 * np.sin(2 * np.pi * rng.uniform(0.08, 0.2) * t + rng.uniform(0, 6.28))
            place(s * e * swell, at + rng.uniform(0, 0.05), rng.uniform(-0.75, 0.75), gain / 2, 0.6)


def choir(names, at, dur, gain=0.03):
    """Wordless voices: harmonics shaped by 'ah' formants."""
    t = np.arange(int(dur * SR)) / SR
    e = env(dur, 2.8, 3.0)
    for name in names:
        f0 = hz(name)
        for _ in range(3):
            vib = 0.004 * np.sin(2 * np.pi * rng.uniform(4.6, 5.6) * t + rng.uniform(0, 6.28)) * smooth(t / 1.5)
            phase = 2 * np.pi * np.cumsum(f0 * 2 ** (rng.normal(0, 6) / 1200) * (1 + vib)) / SR
            s = np.zeros_like(t)
            for h in range(1, 16):
                f = f0 * h
                if f > 6000:
                    break
                amp = sum(a * np.exp(-(((f - c) / w) ** 2)) for c, w, a in ((620, 190, 1.0), (1080, 220, 0.5), (2600, 380, 0.13)))
                s += np.sin(h * phase + rng.uniform(0, 6.28)) * (amp + 0.18 / h ** 2)
            place(s * e, at + rng.uniform(0, 0.08), rng.uniform(-0.6, 0.6), gain, 0.8)


def piano(name, at, vel=0.6, dur=6.0, gain=0.2, send=0.55):
    """Felt piano: inharmonic partials, two-stage decay, soft hammer."""
    f0 = hz(name)
    t = np.arange(int(dur * SR)) / SR
    s = np.zeros_like(t)
    B = 0.00035
    for h in range(1, 14):
        f = f0 * h * np.sqrt(1 + B * h * h)
        if f > 9000:
            break
        amp = np.exp(-(h - 1) * (0.78 - 0.32 * vel)) * (1 if h != 7 else 0.4)
        decay = (0.42 + f / 900) * (0.75 + 0.5 * (f0 > 400))
        for det in (-0.35, 0.3):
            s += amp * np.sin(2 * np.pi * (f + det) * t + rng.uniform(0, 6.28)) * (0.72 * np.exp(-t * decay * 1.5) + 0.28 * np.exp(-t * decay * 0.4)) / 2
    knock = np.convolve(rng.normal(0, 1, 1600) * np.exp(-np.arange(1600) / 260), np.ones(60) / 60, "same")
    s[:1600] += knock * 0.10 * vel
    s *= smooth(t / 0.005) * smooth((dur - t) / 0.9)
    pan = np.clip((np.log2(f0 / 262)) * 0.22, -0.55, 0.55)
    place(s, at + rng.uniform(-0.008, 0.012), pan, gain * vel, send)


def glass(name, at, vel=0.4, gain=0.055):
    f0 = hz(name)
    t = np.arange(int(5 * SR)) / SR
    s = sum(a * np.sin(2 * np.pi * f0 * r * t) * np.exp(-t * d) for r, a, d in ((1, 1, 0.9), (2.0, 0.35, 1.5), (3.01, 0.18, 2.6), (5.42, 0.06, 5)))
    place(s * smooth(t / 0.012), at, rng.uniform(-0.8, 0.8), gain * vel, 0.92)


def cello(notes, gain=0.12):
    """Legato solo line: [(name, start, end)], gliding between pitches."""
    a, b = notes[0][1], notes[-1][2]
    n = int((b - a + 1.4) * SR)
    t = np.arange(n) / SR
    pitch = np.zeros(n)
    amp = np.zeros(n)
    for name, s0, s1 in notes:
        i, j = int((s0 - a) * SR), int((s1 - a) * SR)
        pitch[i:] = np.log2(hz(name))
        amp[i:j] = 1
    k = int(0.09 * SR)
    kern = np.hanning(k) / np.hanning(k).sum()
    pad = np.concatenate([np.full(k, pitch[0]), pitch, np.full(k, pitch[-1])])
    pitch = np.convolve(pad, kern, "same")[k:-k]
    k2 = int(0.55 * SR)
    amp = np.convolve(amp, np.hanning(k2) / np.hanning(k2).sum(), "same")
    vib = 0.0035 * np.sin(2 * np.pi * 5.1 * t + 0.6 * np.sin(2 * np.pi * 0.31 * t)) * (0.4 + 0.6 * amp)
    phase = 2 * np.pi * np.cumsum(2 ** pitch * (1 + vib)) / SR
    s = np.zeros(n)
    for h in range(1, 18):
        body = 1 + 0.9 * np.exp(-(((h * 2 ** pitch.mean()) - 420) / 260) ** 2)
        s += np.sin(h * phase + rng.uniform(0, 6.28)) * np.exp(-h * 0.26) * body / h ** 0.5
    place(s * amp * smooth(t / 0.7), a, -0.12, gain, 0.6)


def sub(name, at, dur, gain=0.16):
    t = np.arange(int(dur * SR)) / SR
    f = hz(name)
    # weighted towards the octave, so it still speaks on phone speakers
    s = np.sin(2 * np.pi * f * t) + 0.75 * np.sin(4 * np.pi * f * t) + 0.3 * np.sin(6 * np.pi * f * t)
    place(s * env(dur, 1.8, 2.2), at, 0, gain * 0.36, 0.15)


def noise_band(at, dur, lo, hi, gain, attack=2.0, release=2.0, gust=0.6, send=0.4):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = np.fft.rfftfreq(n, 1 / SR)
    shape = np.exp(-((np.log2(np.maximum(f, 1) / np.sqrt(lo * hi)) / (np.log2(hi / lo) / 2)) ** 2) * 1.4) / np.sqrt(np.maximum(f, 20) / 200)
    for pan in (-0.8, 0.8):
        s = np.fft.irfft(np.fft.rfft(rng.normal(0, 1, n)) * shape, n)
        s /= np.sqrt(np.mean(s ** 2)) + 1e-9
        g = 1 + gust * (0.6 * np.sin(2 * np.pi * 0.13 * t + rng.uniform(0, 6)) + 0.4 * np.sin(2 * np.pi * 0.31 * t + rng.uniform(0, 6)))
        place(s * g * env(dur, attack, release), at, pan, gain, send)


def boom(at, gain=0.3, f0=46, length=5.0, pan=0.0):
    t = np.arange(int(length * SR)) / SR
    phase = 2 * np.pi * np.cumsum(f0 * (0.62 + 0.38 * np.exp(-t * 5))) / SR
    s = np.sin(phase) * np.exp(-t * 1.15) * smooth(t / 0.03)
    place(s, at, pan, gain, 0.75)


def swell(at, peak, gain=0.05):
    """Reversed-cymbal style air that lands on `peak`."""
    n = int((peak - at) * SR)
    t = np.arange(n) / n
    f = np.fft.rfftfreq(n, 1 / SR)
    shape = np.exp(-((np.log2(np.maximum(f, 1) / 3800) / 1.5) ** 2))
    for pan in (-0.7, 0.7):
        s = np.fft.irfft(np.fft.rfft(rng.normal(0, 1, n)) * shape, n)
        s /= np.sqrt(np.mean(s ** 2)) + 1e-9
        place(s * t ** 3.2 * smooth((1 - t) / 0.04), at, pan, gain, 0.8)


def finish(target, arc):
    """Hall reverb, dynamics and loudness. `arc` is [(second, gain), ...]."""
    L = int(4.2 * SR)
    tail = np.arange(L) / SR
    f = np.fft.rfftfreq(L, 1 / SR)
    size = N + L
    out = np.zeros((2, N))
    for ch in range(2):
        ir = np.zeros(L)
        for lo, hi, rt in ((60, 400, 3.8), (400, 1800, 3.1), (1800, 7000, 1.7)):
            band = np.exp(-((np.log2(np.maximum(f, 1) / np.sqrt(lo * hi)) / (np.log2(hi / lo) / 1.7)) ** 2))
            ir += np.fft.irfft(np.fft.rfft(rng.normal(0, 1, L)) * band, L) * np.exp(-6.9 * tail / rt)
        ir *= smooth(tail / 0.025)
        ir /= np.sqrt(np.sum(ir ** 2))
        src = 0.86 * wet[ch] + 0.14 * wet[1 - ch]
        out[ch] = dry[ch] + 0.62 * np.fft.irfft(np.fft.rfft(src, size) * np.fft.rfft(ir, size), size)[:N]

    F = np.fft.rfftfreq(N, 1 / SR)
    out = np.fft.irfft(np.fft.rfft(out, axis=1) * smooth((F - 22) / 14), N, axis=1)
    gain_curve = np.interp(T, [a[0] for a in arc], [a[1] for a in arc])
    out *= gain_curve
    out *= smooth(T / 0.6) * smooth((LENGTH - 0.15 - T) / 3.4)
    out /= np.max(np.abs(out)) / 1.1
    out = np.tanh(out) * 0.92

    target = Path(target)
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        raw = Path(tmp) / "score.wav"
        with wave.open(str(raw), "wb") as w:
            w.setnchannels(2)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes((out.T * 32767).astype("<i2").tobytes())
        # One static gain to -16 LUFS: loudness is matched, the dynamics are kept.
        probe = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(raw), "-af", "ebur128", "-f", "null", "-"],
                               check=True, capture_output=True, text=True).stderr
        measured = float(probe.rsplit("I:", 1)[1].split("LUFS")[0])
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(raw),
                        "-af", f"volume={-16 - measured:.2f}dB,alimiter=limit=0.84:level=disabled",
                        "-ar", str(SR), "-c:a", "aac", "-b:a", "256k", str(target)], check=True)
    print(f"wrote {target}")
