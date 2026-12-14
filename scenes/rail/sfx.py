import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'audio'))
from sfx_lib import *
import json as _j, os as _o
_w = _j.load(open(_o.path.join(_o.path.dirname(_o.path.abspath(__file__)), 'warp.json')))
def W(t):  # old 58.2 s cut -> voice cut (warp.json from audio/voice.py --warp-old): piecewise-linear between matching shot boundaries
    o, n = _w['old'], _w['new']
    for i in range(len(o) - 1):
        if t <= o[i + 1] or i == len(o) - 2: return n[i] + (t - o[i]) / (o[i + 1] - o[i]) * (n[i + 1] - n[i])
T = Track(_j.load(open(_o.path.join(_o.path.dirname(_o.path.abspath(__file__)), 'timing.json')))['duration'])
_add = T.add
def _wadd(t, *a, **k): _add(W(t), *a, **k); return T
T.add = _wadd
for t in (3.0, 3.6): T.add(t, tick(), 0.3, 0.2)            # spanner turns
T.add(4.4, clink(1500), 0.35, -0.1).add(4.42, thud(140), 0.4)   # scoop bolted home
def chuffs(t0, t1, rate, g, p=0.0):
    t = t0
    while t < t1: T.add(t, puff(0.16), g * (1.0 if int((t - t0) * rate) % 4 == 0 else 0.7), p); t += 1 / rate
chuffs(5.6, 11.2, 5.7, 0.32, 0.1)                           # the mail train at 9 m/s, 4 beats per wheel turn
chuffs(11.2, 15.7, 0.7, 0.12, -0.2)                         # MAJESTIC idles at the platform
T.add(14.2, pop(520), 0.35)
chuffs(15.7, 20.0, 12.0, 0.3, 0.1)                          # MAJESTIC flat out at 19 m/s
T.add(15.7, whip(1.2), 0.18, 0.3)
# ---------- storm ----------
import numpy as np
SR_ = 48000
def bed(dur, lpf, g):
    n = int(dur * SR_); x = noise(dur, dur, lpf); return x * g
T.add(22.0, bed(W(42.4) - W(22.0), 0.5, 0.18), 1.0)        # rain until the boat
T.add(46.0, bed(W(58.2) - W(46.0), 0.5, 0.18), 1.0)        # rain again after it
for f in (26.15, 33.7, 46.1, 52.3): T.add(f + 0.25, thud(45), 0.6).add(f + 0.3, noise(2.2, 1.6, 0.06), 0.5)   # thunder
chuffs(24.5, 26.1, 2.5, 0.25)
chuffs(26.1, 36.0, 12.0, 0.26, -0.1)          # MAJESTIC flat out
T.add(35.2, squeak(1.4, 1100), 0.3)            # brakes
T.add(36.5, creak(0.9), 0.3)                   # tower arm swings over
chuffs(37.6, 42.4, 11.0, 0.3, 0.1)            # KESTREL comes
T.add(42.4, noise(W(46.0) - W(42.4), W(46.0) - W(42.4), 0.2), 0.25)       # water rushing past the boat
chuffs(46.0, 55.4, 13.0, 0.28, 0.1)
T.add(46.8, noise(W(55.3) - W(46.8), W(55.3) - W(46.8), 0.35), 0.45)      # the scoop roaring through the trough
T.add(53.6, whip(1.4), 0.35, -0.3)            # past the tower
T.add(29.0, pop(560), 0.32)
T.write(sys.argv[1])
