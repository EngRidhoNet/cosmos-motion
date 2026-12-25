#!/usr/bin/env python3
"""Fits an existing song to a film.

  python3 scripts/fit_track.py song.mp3 out.m4a --length 97.6 [--peak 65 --at 14.2]

--peak is the second in the song where it opens up, --at the second in the film
where that should land. Very quiet passages are raised gently so they survive a
phone speaker, the end fades with the picture, and the result sits at -16 LUFS.
"""
import argparse
import re
import subprocess

import numpy as np

RATE = 48000


def decode(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-map", "0:a:0", "-ac", "2", "-ar", str(RATE), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)


def ffmpeg_in(args, x):
    return subprocess.run(["ffmpeg", "-hide_banner", "-y", "-f", "f32le", "-ac", "2", "-ar", str(RATE), "-i", "-", *args],
                          input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stderr.decode()


def loudness(x):
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", ffmpeg_in(["-af", "ebur128", "-f", "null", "-"], x))[-1])


def lift_quiet(x, most=9.0):
    """Half of the distance below the loud passages is given back, up to `most` dB."""
    hop = RATE // 10
    n = len(x) // hop
    power = (x[: n * hop] ** 2).mean(axis=1).reshape(n, hop).mean(axis=1)
    window = np.hanning(41)
    power = np.convolve(np.pad(power, 20, mode="edge"), window / window.sum(), "valid")
    level = 10 * np.log10(power + 1e-7)
    gain = np.clip((np.percentile(level, 85) - 6 - level) * 0.5, 0, most)
    gain = np.convolve(np.pad(gain, 20, mode="edge"), window / window.sum(), "valid")
    return x * 10 ** (np.interp(np.arange(len(x)), np.arange(n) * hop + hop / 2, gain) / 20)[:, None]


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("song")
    p.add_argument("out")
    p.add_argument("--length", type=float, required=True)
    p.add_argument("--peak", type=float, default=0)
    p.add_argument("--at", type=float, default=0)
    a = p.parse_args()

    song = decode(a.song)
    total = round(a.length * RATE)
    start = round((a.peak - a.at) * RATE) if a.peak else 0
    x = np.zeros((total, 2))
    src, dst = max(start, 0), max(-start, 0)
    part = song[src : src + total - dst]
    x[dst : dst + len(part)] = part
    end = min(dst + len(part), total)

    x[dst:end] = lift_quiet(x[dst:end])
    t = np.arange(total) / RATE
    x *= np.clip((t - dst / RATE) / 1.5, 0, 1)[:, None]
    x *= (np.sin(np.clip((end / RATE - t) / 5.0, 0, 1) * np.pi / 2) ** 2)[:, None]
    x *= 10 ** ((-16 - loudness(x)) / 20)
    ffmpeg_in(["-af", "alimiter=limit=0.8:level=0:attack=5:release=80", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", a.out], x)
    print(f"wrote {a.out}: song from {src / RATE:.1f}s, film {a.length:.1f}s")
    if end < total:
        print(f"NOTE  the song ends at {end / RATE:.1f}s, before the film does")


if __name__ == "__main__":
    main()
