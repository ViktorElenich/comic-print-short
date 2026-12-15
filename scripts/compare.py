#!/usr/bin/env python3
"""Reference (top) against ours (bottom), the same number of frames each.
usage: python3 scripts/compare.py ref.mp4 "1 5 9" ours.mp4 "1 5 9" out.jpg"""
import os, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'audio'))
from tools import FF
if len(sys.argv) < 6: sys.exit(__doc__)
ref, ta, ours, tb, out = sys.argv[1:6]; inp, n = [], 0
for v, ts in ((ref, ta.split()), (ours, tb.split())):
    for t in ts: inp += ['-ss', t, '-i', v]; n += 1
k = len(ta.split()); L = ';'.join(f'[{i}:v]scale=360:640,setsar=1,trim=end_frame=1[f{i}]' for i in range(n))
rows = f"{''.join(f'[f{i}]' for i in range(k))}hstack={k}[a];{''.join(f'[f{i}]' for i in range(k, n))}hstack={n - k}[b];[a][b]vstack"
subprocess.run([FF, '-loglevel', 'error', '-y', *inp, '-filter_complex', L + ';' + rows, '-frames:v', '1', out], check=True); print('->', out)
