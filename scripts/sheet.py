#!/usr/bin/env python3
"""Contact sheet of a video: python3 scripts/sheet.py video.mp4 out.jpg [--fps 2] [--cols 10]"""
import argparse, math, os, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'audio'))
from tools import FF, FP
ap = argparse.ArgumentParser(description=__doc__); ap.add_argument('video'); ap.add_argument('out'); ap.add_argument('--fps', type=float, default=2); ap.add_argument('--cols', type=int, default=10)
A = ap.parse_args()
d = float(subprocess.run([FP, '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', A.video], capture_output=True, text=True, check=True).stdout)
subprocess.run([FF, '-loglevel', 'error', '-y', '-i', A.video, '-vf', f'fps={A.fps},scale=180:320,tile={A.cols}x{max(1, math.ceil(d * A.fps / A.cols))}', '-frames:v', '1', A.out], check=True); print('->', A.out)
