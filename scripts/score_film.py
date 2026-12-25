#!/usr/bin/env python3
"""Composes a score for any film from its timeline.

    node scripts/film.mjs score <film>        (the usual way)
    python3 scripts/score_film.py cues.json out.m4a

The mood of each scene picks harmony and instruments; key, motif and chord
order come from the film's name, so every film sounds like itself and the
same script always gives the same music. Scenes are played in parallel.
"""
import json
import sys
import zlib
from concurrent.futures import ProcessPoolExecutor

import numpy as np

import orchestra
from orchestra import boom, cello, choir, glass, noise_band, piano, strings, sub, swell

# name: (bass, string voicing, melody notes from low to high)
CHORDS = {
    "D": ("D2", ["D3", "A3", "D4", "F#4"], ["D4", "F#4", "A4", "D5", "F#5", "A5"]),
    "A": ("A1", ["A2", "E3", "A3", "C#4"], ["C#4", "E4", "A4", "C#5", "E5", "A5"]),
    "As": ("A1", ["A2", "E3", "A3", "D4"], ["D4", "E4", "A4", "D5", "E5", "A5"]),
    "Bm": ("B1", ["B2", "F#3", "B3", "D4"], ["D4", "F#4", "B4", "D5", "F#5", "B5"]),
    "G": ("G1", ["G2", "D3", "B3", "F#4"], ["D4", "G4", "B4", "D5", "F#5", "B5"]),
    "Em": ("E2", ["E3", "B3", "E4", "G4"], ["E4", "G4", "B4", "E5", "G5", "B5"]),
    "F#m": ("F#1", ["F#2", "C#3", "A3", "C#4"], ["C#4", "F#4", "A4", "C#5", "F#5", "A5"]),
    "C": ("C2", ["C3", "G3", "E4", "A4"], ["E4", "G4", "C5", "E5", "G5", "C6"]),
}
# mood: (chord length in seconds, loudness, possible progressions)
MOODS = {
    "wonder": (5.0, 0.72, [["D", "C", "G", "As"], ["Bm", "G", "D", "C"], ["G", "D", "C", "As"]]),
    "tender": (4.0, 0.80, [["D", "G", "Bm", "A"], ["Bm", "G", "D", "A"], ["G", "D", "Em", "A"]]),
    "travel": (2.5, 0.98, [["Bm", "G", "D", "A"], ["D", "A", "Bm", "G"], ["Em", "G", "D", "A"]]),
    "tension": (5.2, 0.70, [["Bm", "F#m", "G", "F#m"], ["Em", "Bm", "C", "Bm"]]),
    "hope": (3.2, 1.02, [["G", "A", "Bm", "D"], ["D", "A", "G", "A"], ["G", "D", "A", "Bm"]]),
    "epic": (3.8, 1.18, [["D", "A", "Bm", "G"], ["Bm", "G", "D", "A"], ["G", "D", "As", "A"]]),
}


def play_scene(job):
    """Runs in its own process; returns the part of the mix it filled."""
    cues, i, seed, transpose = job
    orchestra.start(cues["seconds"], seed * 101 + i, transpose)
    scene = cues["scenes"][i]
    rng = np.random.default_rng(seed * 7 + i)
    motif = np.random.default_rng(seed).integers(0, 5, 8)  # shared by the whole film
    mood = scene["mood"]
    pace, _, progressions = MOODS[mood]
    a = scene["from"] + (0.5 if i == 0 else 0.35)
    last = i == len(cues["scenes"]) - 1
    b = cues["closing"]["from"] if last else scene["from"] + scene["duration"] - 0.5
    count = max(1, round((b - a) / pace))
    step = (b - a) / count
    chords = progressions[rng.integers(len(progressions))]
    line = []  # legato melody for the cello

    if mood == "tension":
        noise_band(a - 0.3, b - a + 1.6, 170, 900, 0.026, 2.2, 3.0, 0.85, 0.5)
        noise_band(a, b - a + 1, 1400, 5200, 0.0034, 2.5, 3, 0.9, 0.5)
        for t0 in np.arange(a + 0.8, b - 1, 3.1):
            boom(t0 + rng.uniform(-0.4, 0.4), rng.uniform(0.14, 0.28), 40, 4.5, rng.uniform(-0.5, 0.5))
    if mood in ("wonder", "tender"):
        noise_band(a - 0.3, b - a + 1.2, 110, 460, 0.0065, 2.5, 3, 0.5, 0.7)
    if mood == "epic":
        boom(a + 0.2, 0.30, 44, 6)

    for c in range(count):
        t0 = a + c * step
        bass, pad, notes = CHORDS[chords[c % len(chords)]]
        hold = step + 0.9
        grow = c / max(1, count - 1)
        note = lambda k: notes[int(motif[(c * 3 + k) % 8] + (k % 2)) % 6]

        if mood == "wonder":
            sub(bass, t0, hold, 0.15)
            strings(pad, t0 - 0.2, hold + 0.4, 0.040, 1.9, 1.7)
            if c % 2 == 0:
                choir([notes[3], notes[4]], t0 + 0.4, hold, 0.012)
            for k in range(int(step / 0.95)):
                glass(note(k)[:-1] + str(5 + (k % 3 != 0)), t0 + 0.4 + k * 0.95 + rng.uniform(-0.08, 0.08), rng.uniform(0.34, 0.55))
            piano(notes[2], t0 + 0.15, 0.34, 7, 0.18, 0.8)
        elif mood == "tender":
            strings(pad[:3], t0 - 0.2, hold, 0.026, 1.4, 1.5)
            for k, n in enumerate((bass, pad[1], pad[2])):
                piano(n, t0 + k * 0.42, 0.40)
            for k, at in enumerate((0.0, 0.8, 1.6, 2.8)):
                if at < step - 0.3:
                    piano(note(k), t0 + at, rng.uniform(0.46, 0.66))
        elif mood == "travel":
            sub(bass, t0, hold - 0.2, 0.17)
            strings(pad[:3], t0 - 0.2, hold, 0.034 + 0.008 * grow, 0.9, 1.1, 1.1)
            beat = step / 8
            for k, n in enumerate((pad[0], pad[1], pad[2], pad[3], notes[2], pad[3], pad[2], pad[1])):
                piano(n, t0 + k * beat, 0.42 + 0.10 * grow + (0.12 if k % 4 == 0 else 0), 3.0, 0.15, 0.45)
            line.append((notes[int(motif[c % 8]) % 4], t0, t0 + step))
        elif mood == "tension":
            sub(bass, t0, hold, 0.17)
            strings(pad[:2], t0 - 0.2, hold + 0.6, 0.028, 2.0, 2.0, 0.6)
            if c % 2:
                strings([notes[1]], t0 + 0.6, hold - 0.6, 0.012, 2, 2, 0.7)
            piano(note(0), t0 + 1.1, 0.36, 7, 0.2, 0.8)
        elif mood == "hope":
            sub(bass, t0, hold - 0.2, 0.13 + 0.07 * grow)
            strings(pad, t0 - 0.2, hold, 0.030 + 0.020 * grow, 1.1, 1.3, 1.0 + 0.4 * grow)
            steps = max(4, round(step / 0.45))
            for k in range(steps):
                piano(notes[min(5, int(k % 3 + 1 + 2 * grow))], t0 + k * step / steps, 0.32 + 0.16 * grow, 4, 0.16, 0.65)
                if k % 2:
                    glass(notes[2 + k % 3][:-1] + "6", t0 + k * step / steps + 0.2, 0.24 + 0.2 * grow)
            line.append((notes[int(motif[c % 8]) % 4 + 1], t0, t0 + step))
        else:  # epic
            sub(bass, t0, hold, 0.22)
            strings(pad, t0 - 0.2, hold, 0.054, 0.9, 1.3, 1.4)
            strings(notes[2:5], t0, hold, 0.020, 1.2, 1.3, 1.6)
            choir([notes[0], notes[2], notes[3]], t0, hold, 0.018)
            piano(note(0), t0 + 0.05, 0.6, 7, 0.17, 0.75)
            piano(note(1), t0 + step / 2, 0.5, 7, 0.17, 0.75)
            line.append((notes[int(motif[c % 8]) % 3 + 1], t0, t0 + step))
    if line:
        cello(line, 0.066 if mood == "epic" else 0.048)

    opening = cues.get("opening")
    if opening and scene["from"] <= opening["from"] < scene["from"] + scene["duration"]:
        o = opening["from"]
        if o > 2.2:
            swell(o - 2.2, o + 0.7, 0.040)
        boom(o + 0.7, 0.36, 44, 6)
        strings(["D3", "A3", "D4", "F#4", "A4"], o + 0.5, opening["to"] - o, 0.044, 1.0, 2.2, 1.5)
        choir(["D4", "A4", "D5", "F#5"], o + 0.6, opening["to"] - o, 0.016)

    if last:
        c0 = cues["closing"]["from"]
        end = cues["seconds"]
        swell(c0 - 2.4, c0 + 0.4, 0.038)
        boom(c0 + 0.4, 0.36, 44, 6)
        bars = ["D", "G", "As"] if end - c0 > 11 else ["G"]
        span = min(3.6, (end - c0 - 6) / len(bars))
        for k, name in enumerate(bars + ["D"]):
            bass, pad, notes = CHORDS[name]
            t0 = c0 + 0.3 + k * span
            d = span + 0.8 if k < len(bars) else end - t0 - 0.2
            strings(pad, t0 - 0.2, d, 0.052, 1.0, 1.4 if k < len(bars) else min(6, d * 0.7), 1.4)
            sub(bass, t0, d - 0.2, 0.20)
            choir([notes[0], notes[2], notes[3]], t0, d, 0.018)
            for m, at in enumerate((0, span * 0.35, span * 0.7)):
                piano(notes[int(motif[(k * 3 + m) % 8]) % 5 + 1], t0 + at, 0.56 - 0.07 * k, 7, 0.17, 0.75)
            glass(notes[4][:-1] + "6", t0 + 1.1, 0.4)

    # hand back only the stretch that contains sound
    x = int(max(0, scene["from"] - 3) * orchestra.SR)
    y = orchestra.N if last else min(orchestra.N, int((scene["from"] + scene["duration"] + 9) * orchestra.SR))
    return x, orchestra.dry[:, x:y].astype("f4"), orchestra.wet[:, x:y].astype("f4")


def main():
    cues = json.load(open(sys.argv[1]))
    seed = zlib.crc32(cues["name"].encode()) % 100000
    transpose = int(np.random.default_rng(seed).integers(-3, 4))
    jobs = [(cues, i, seed, transpose) for i in range(len(cues["scenes"]))]
    with ProcessPoolExecutor(max_workers=4) as pool:
        parts = list(pool.map(play_scene, jobs))
    orchestra.start(cues["seconds"], seed, transpose)
    for x, dry, wet in parts:
        orchestra.dry[:, x : x + dry.shape[1]] += dry
        orchestra.wet[:, x : x + wet.shape[1]] += wet

    arc = [(0, 0.55)]
    for s in cues["scenes"]:
        arc.append((s["from"] + min(3.0, s["duration"] * 0.4), MOODS[s["mood"]][1]))
    if cues.get("opening"):
        arc.append((cues["opening"]["from"] + 0.7, 1.12))
    arc += [(cues["closing"]["from"] + 0.6, 1.22), (cues["closing"]["to"], 1.05), (cues["seconds"], 0.6)]
    orchestra.finish(sys.argv[2], sorted(arc))


if __name__ == "__main__":
    main()
