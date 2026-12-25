#!/usr/bin/env python3
"""Finds stutter in a rendered film.

    python3 scripts/check_motion.py out/film.mp4 [more.mp4 ...]

Measures how much the picture changes from each frame to the next. Smooth
motion changes slowly; a jerk is one frame that changes far more (or less)
than the frames on both sides of it. Reports those frames.
"""
import statistics
import subprocess
import sys


def changes(path):
    out = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-an", "-vf",
         "scale=360:-2:flags=area,format=gray,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-",
         "-f", "null", "-"], check=True, capture_output=True, text=True).stdout
    return [float(l.split("=")[1]) for l in out.splitlines() if "YAVG=" in l]


for path in sys.argv[1:]:
    num, den = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", path],
        check=True, capture_output=True, text=True).stdout.strip().split("/")
    fps = int(num) / int(den)
    d = changes(path)
    jerks = []
    for i in range(3, len(d) - 3):
        around = statistics.median(d[i - 3 : i] + d[i + 1 : i + 4])
        if abs(d[i] - around) > max(0.25, 0.45 * around):
            jerks.append((i, d[i], around))
    rough = statistics.mean(abs(d[i] - (d[i - 1] + d[i + 1]) / 2) for i in range(1, len(d) - 1)) / statistics.mean(d)
    print(f"{path}: {len(d)} frames at {fps:g} fps, {len(jerks)} jerks ({100 * len(jerks) / len(d):.2f}%), roughness {100 * rough:.1f}%")
    for i, v, m in jerks[:12]:
        print(f"  {i / fps:7.2f}s  change {v:.2f}, neighbours {m:.2f}")
