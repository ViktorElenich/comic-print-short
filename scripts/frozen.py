# Flags holds: spans where the picture barely changes for longer than 2 s (rule: no static > 2 s).
# usage: python3 frozen.py video.mp4
import subprocess, sys, numpy as np
import os; FF = '/opt/homebrew/bin/ffmpeg' if os.path.exists('/opt/homebrew/bin/ffmpeg') else 'ffmpeg'
raw = subprocess.run([FF, '-loglevel', 'error', '-i', sys.argv[1], '-vf', 'fps=10,scale=108:192,format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, 192, 108).astype(float)
d = np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2)); still = d < 0.6; run = 0; bad = []
for i, s in enumerate(still):
    run = run + 1 if s else 0
    if run == 20: bad.append(i / 10 - 2)
print('static >2 s at:', [round(b, 1) for b in bad] or 'none', '| mean motion', round(d.mean(), 2))
