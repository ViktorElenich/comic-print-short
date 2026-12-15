#!/usr/bin/env python3
"""How alive the picture is: holds longer than 2 s, cuts, motion; next to a reference video if one is given.
usage: python3 scripts/frozen.py video.mp4 [--ref reference.mp4]"""
import os, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'audio'))
from tools import FF


def measure(v):
    raw = subprocess.run([FF, '-loglevel', 'error', '-i', v, '-vf', 'fps=10,scale=108:192,format=gray', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout
    fr = np.frombuffer(raw, np.uint8).reshape(-1, 192, 108).astype(float)
    d = np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2)); holds, run = [], 0
    # a cut: the histogram jumps together with the picture
    h = np.array([np.histogram(f, 24, (0, 255))[0] for f in fr]) / fr[0].size; hd = np.abs(np.diff(h, axis=0)).sum(1) / 2
    cut = [i for i in range(len(d)) if d[i] > 12 and d[i] > 2.5 * np.median(d[max(0, i - 8):i + 9]) and hd[i] > 0.08]
    for i, s in enumerate(list(d < 0.6) + [False]):
        if s: run += 1
        else:
            if run >= 20: holds.append((round((i - run) / 10, 1), round(i / 10, 1)))
            run = 0
    dark = [round(i / 10, 1) for i, f in enumerate(fr) if f.mean() < 6]
    inner = np.delete(d, cut) if cut else d; sec = len(fr) / 10
    win = [inner[i:i + 10].mean() for i in range(0, len(inner) - 9, 10)]
    return dict(sec=sec, holds=holds, cuts=len(cut), cpm=len(cut) / sec * 60, motion=float(inner.mean()), calm=100 * float(np.mean(np.array(win) < 1.5)) if win else 0, dark=dark)


def main():
    a = [x for x in sys.argv[1:] if x != '--ref']
    if not a: sys.exit(__doc__)
    m = measure(a[0]); bad = 0
    if m['holds']: bad = 1; print('✗ the picture stands still at: ' + ', '.join(f'{x}-{y} s' for x, y in m['holds']))
    else: print('✓ no hold longer than 2 s')
    if len(m['dark']) > 2: bad = 1; print(f"✗ black frames from {m['dark'][0]} s")
    row = lambda n, q: print(f"  {n:10} {q['sec']:5.1f} s  {q['cuts']:3d} cuts ({q['cpm']:.0f} a minute)  motion {q['motion']:.1f}  calm seconds {q['calm']:.0f} %")
    row('ours', m)
    if len(a) > 1:
        r = measure(a[1]); row('reference', r)
        if m['motion'] < 0.6 * r['motion']: bad = 1; print('✗ clearly less motion than the reference: faster camera, more acting, something crossing the frame')
        if m['cpm'] < 0.6 * r['cpm']: bad = 1; print('✗ far fewer cuts than the reference: split the long shots')
    sys.exit(bad)


if __name__ == '__main__': main()
