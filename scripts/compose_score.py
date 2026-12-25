#!/usr/bin/env python3
"""The original score for "Seeds of Stars", written by hand for that film.

    python3 scripts/compose_score.py public/audio/seeds-of-stars.m4a

Cue times match SHOTS in src/film/script.ts. Films made from a JSON script
get their music from scripts/score_film.py instead.
"""
import sys

import orchestra
from orchestra import boom, cello, choir, glass, noise_band, piano, strings, sub, swell

orchestra.start(110.0, 1943)

# ------------------------------------------------------------------ the score
# I. Nebula: a single tone in the dark, slowly gathering colour
noise_band(0, 21, 90, 420, 0.010, 3, 5, 0.5, 0.7)
sub("D2", 0.4, 11.5, 0.15)
strings(["D3", "A3"], 0.8, 11, 0.040, 4)
strings(["F4", "C5"], 4.5, 7.5, 0.020, 3)
choir(["A4", "D5"], 5.6, 6.5, 0.012)
for t0, n in ((2.2, "A5"), (3.9, "D6"), (6.1, "F6"), (7.6, "C6"), (9.0, "A6")):
    glass(n, t0, 0.55)

# II. Galaxy: harmony opens, glass turns like the spiral
sub("A#1", 10.6, 5.2, 0.17)
strings(["A#2", "F3", "D4", "A4"], 10.4, 5.6, 0.042)
sub("C2", 15.4, 5.0, 0.17)
strings(["C3", "G3", "E4", "A4"], 15.2, 5.4, 0.044)
choir(["D5", "F5"], 11.2, 4.8, 0.012)
choir(["E5", "G5"], 15.6, 5.0, 0.014)
for i, n in enumerate(["D5", "F5", "A5", "C6", "A5", "F5", "G5", "A5", "C6", "E6", "C6", "A5", "G5", "E5"]):
    glass(n, 11.4 + i * 0.6, 0.34 + 0.02 * i)

# III. Sunrise and title: suspended, then D major breaks over the limb
swell(18.6, 21.7, 0.045)
strings(["A2", "E3", "A3", "D4"], 19.0, 3.4, 0.046, 1.6, 1.2)
sub("A1", 19.0, 3.0, 0.17)
boom(21.7, 0.42, 44, 6)
sub("D2", 21.6, 5.4, 0.24)
strings(["D3", "A3", "D4", "F#4", "A4"], 21.5, 5.6, 0.060, 1.0, 1.8, 1.5)
strings(["D5", "F#5", "A5"], 21.9, 5.0, 0.026, 1.6, 2, 1.7)
choir(["D4", "A4", "D5", "F#5"], 21.6, 5.6, 0.021)
sub("G1", 26.6, 3.2, 0.20)
strings(["G2", "D3", "B3", "F#4", "A4"], 26.4, 3.6, 0.050, 1.2, 1.6, 1.2)
sub("A1", 29.4, 3.2, 0.18)
strings(["A2", "E3", "A3", "C#4", "E4"], 29.2, 3.6, 0.044, 1.2, 1.6, 1.1)
for t0, n in ((22.4, "A5"), (23.6, "D6"), (24.8, "F#6"), (26.8, "B5"), (28.0, "D6"), (29.6, "E6")):
    glass(n, t0, 0.5)

# IV. The field: the theme, on a felt piano
noise_band(31.5, 12.5, 900, 4200, 0.0042, 2, 2, 0.8, 0.3)
theme = [("F#4", 32.6, 0.62), ("A4", 33.4, 0.55), ("D5", 34.2, 0.70), ("C#5", 35.4, 0.55), ("A4", 36.2, 0.48),
         ("B4", 37.4, 0.64), ("A4", 38.2, 0.50), ("F#4", 39.0, 0.52), ("E4", 40.2, 0.58), ("F#4", 41.0, 0.50), ("A4", 41.8, 0.55)]
for n, t0, v in theme:
    piano(n, t0, v)
for t0, notes in ((32.6, ("D2", "A2", "F#3")), (35.0, ("G2", "D3", "B3")), (37.4, ("B1", "F#2", "D3")), (40.2, ("A1", "E2", "C#3"))):
    for i, n in enumerate(notes):
        piano(n, t0 + i * 0.4, 0.42)
strings(["D3", "A3", "F#4"], 32.2, 3.4, 0.028)
strings(["G2", "D3", "B3"], 34.8, 3.2, 0.030)
strings(["B2", "F#3", "D4"], 37.2, 3.4, 0.032)
strings(["A2", "E3", "C#4"], 40.0, 3.6, 0.034)

# V. The expeditions: an ostinato that keeps travelling
beat = 0.3125
prog = [("B", ["B2", "F#3", "B3", "D4", "F#4", "D4", "B3", "F#3"], "B1"), ("G", ["G2", "D3", "G3", "B3", "D4", "B3", "G3", "D3"], "G1"),
        ("D", ["D3", "A3", "D4", "F#4", "A4", "F#4", "D4", "A3"], "D2"), ("A", ["A2", "E3", "A3", "C#4", "E4", "C#4", "A3", "E3"], "A1"),
        ("G", ["G2", "D3", "G3", "B3", "D4", "B3", "G3", "D3"], "G1")]
for b, (_, arp, root) in enumerate(prog):
    t0 = 43.2 + b * beat * 8
    sub(root, t0, beat * 8 + 0.9, 0.18)
    for i, n in enumerate(arp):
        piano(n, t0 + i * beat, 0.40 + 0.03 * b + (0.12 if i % 4 == 0 else 0), 3.0, 0.15, 0.45)
strings(["B2", "F#3", "D4"], 43.0, 3.2, 0.032, 1.2, 1.2)
strings(["G2", "D3", "B3", "D4"], 45.6, 3.2, 0.036, 1.0, 1.2)
strings(["D3", "A3", "F#4"], 48.0, 3.3, 0.040, 1.0, 1.2, 1.2)
strings(["A2", "E3", "C#4", "E4"], 50.5, 3.3, 0.042, 1.0, 1.2, 1.2)
strings(["G2", "D3", "B3"], 53.0, 3.0, 0.034, 1.0, 2.0)
cello([("D4", 45.8, 47.0), ("F#4", 47.0, 49.2), ("E4", 49.2, 50.4), ("C#4", 50.4, 52.4), ("B3", 52.4, 55.0)], 0.050)

# VI. The siege: wind, distance, almost no music
noise_band(54.0, 13.5, 170, 900, 0.034, 2.5, 4.0, 0.85, 0.5)
noise_band(54.5, 12.0, 1400, 5200, 0.0042, 3, 4, 0.9, 0.5)
sub("B1", 55.4, 10.4, 0.17)
strings(["B2", "F#3"], 55.6, 10.0, 0.028, 3, 3, 0.6)
strings(["C4"], 58.0, 6.5, 0.012, 3, 3, 0.7)
for t0, g, p in ((56.0, 0.30, -0.5), (58.7, 0.20, 0.5), (61.1, 0.26, 0.2), (61.6, 0.13, -0.3)):
    boom(t0, g, 40, 4.5, p)
for n, t0 in (("F#4", 57.0), ("D4", 59.8), ("B3", 62.4)):
    piano(n, t0, 0.36, 7, 0.2, 0.8)

# VII. The vault: one cello, one candle
noise_band(65.0, 12, 160, 600, 0.0085, 3, 4, 0.6, 0.6)
cello([("B3", 65.8, 67.8), ("D4", 67.8, 69.4), ("C#4", 69.4, 70.2), ("A3", 70.2, 71.8), ("G3", 71.8, 73.4), ("F#3", 73.4, 77.2)], 0.082)
for t0, notes in ((65.6, ("B1", "F#2", "D3")), (68.6, ("G1", "D2", "B2")), (71.6, ("E2", "B2", "G3")), (74.4, ("F#1", "C#2", "B2"))):
    for i, n in enumerate(notes):
        piano(n, t0 + i * 0.5, 0.36, 7, 0.2, 0.65)
strings(["B2", "F#3", "D4"], 65.4, 3.8, 0.018)
strings(["G2", "D3", "B3"], 68.4, 3.8, 0.020)
strings(["E3", "B3", "G4"], 71.4, 3.6, 0.021)
strings(["F#3", "B3", "C#4"], 74.2, 3.8, 0.021)

# VIII. Germination: the theme climbs with the shoot
grow = [("G", 77.2, ["G2", "D3", "B3"], "G1"), ("A", 80.0, ["A2", "E3", "C#4"], "A1"), ("B", 82.8, ["B2", "F#3", "D4", "F#4"], "B1"), ("G2", 85.4, ["G2", "D3", "B3", "D4", "A4"], "G1")]
for i, (_, t0, notes, root) in enumerate(grow):
    strings(notes, t0 - 0.2, 3.6, 0.026 + 0.010 * i, 1.4, 1.4, 0.9 + 0.18 * i)
    sub(root, t0, 3.2, 0.12 + 0.03 * i)
climb = ["D4", "F#4", "A4", "B4", "D5", "E5", "F#5", "A5"]
for i in range(20):
    piano(climb[(i * 3 % 5) + min(3, i // 6)], 77.6 + i * 0.48, 0.30 + 0.013 * i, 4, 0.17, 0.65)
    if i % 2:
        glass(climb[(i * 3 % 5) + min(3, i // 6)][:-1] + "6", 77.8 + i * 0.48, 0.22 + 0.014 * i)
choir(["B4", "D5"], 83.0, 5.6, 0.014)
swell(84.6, 88.0, 0.040)

# IX. Under the stars: everything returns, in D major
boom(88.0, 0.40, 44, 6)
final = [(87.9, ["D3", "A3", "D4", "F#4"], "D2"), (90.4, ["A2", "E3", "C#4", "A4"], "C#2"), (92.8, ["B2", "F#3", "D4", "F#4"], "B1"),
         (95.2, ["G2", "D3", "B3", "D4", "G4"], "G1"), (97.6, ["A2", "E3", "A3", "D4", "E4"], "A1"), (100.0, ["D3", "A3", "D4", "F#4", "A4"], "D2")]
for i, (t0, notes, root) in enumerate(final):
    d = 9.6 if i == 5 else 3.4
    strings(notes, t0 - 0.2, d, 0.056 if i < 5 else 0.050, 1.1, 1.5 if i < 5 else 6.0, 1.4)
    sub(root, t0, d - 0.2, 0.21)
choir(["D4", "A4", "D5", "F#5"], 88.0, 5.2, 0.021)
choir(["D4", "B4", "D5", "G5"], 93.0, 5.0, 0.021)
choir(["D4", "A4", "D5", "F#5"], 99.6, 9.4, 0.018)
cello([("F#4", 88.4, 89.6), ("A4", 89.6, 90.8), ("D5", 90.8, 92.8), ("C#5", 92.8, 93.8), ("B4", 93.8, 95.4), ("A4", 95.4, 96.6), ("E4", 96.6, 98.4), ("F#4", 98.4, 100.0), ("D4", 100.0, 104.4)], 0.074)
for n, t0, v in [("F#5", 88.2, 0.6), ("A5", 89.4, 0.5), ("D6", 90.6, 0.6), ("C#6", 92.6, 0.5), ("B5", 93.8, 0.5), ("A5", 95.2, 0.5),
                 ("E5", 96.6, 0.45), ("F#5", 98.4, 0.45), ("D5", 100.2, 0.5), ("A4", 102.4, 0.36), ("F#5", 104.2, 0.32), ("D6", 106.0, 0.28)]:
    piano(n, t0, v, 7, 0.17, 0.75)
for i in range(16):
    glass(["D6", "F#6", "A5", "E6", "A6"][i * 3 % 5], 88.8 + i * 1.12, 0.45 * (1 - i / 22))

# the arc of the film: hush, wonder, warmth, dread, tenderness, release
ARC = [(0, 0.50), (9, 0.62), (18, 0.72), (21.6, 1.15), (27, 1.0), (32, 0.95), (43, 0.95), (53, 1.1), (57, 0.72), (64, 0.66), (67, 0.80),
       (76, 0.80), (80, 0.85), (87, 1.05), (88.5, 1.28), (98, 1.2), (104, 0.9), (110, 0.6)]
orchestra.finish(sys.argv[1] if len(sys.argv) > 1 else "public/audio/seeds-of-stars.m4a", ARC)
