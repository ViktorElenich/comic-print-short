# Sounds of the film's own objects, every one on the frame where the thing happens.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'audio'))
import numpy as np
from sfx_lib import *
from timing import load
T = load(__file__); C = T.cuts; S = Track(T.duration); r = np.random.default_rng(5)
def swell(dur, peak=0.5, lp_=0.05):                       # water: noise that rises and falls
    n = int(dur * SR); x = np.linspace(0, 1, n); return noise(dur, 9, lp_)[:n] * np.interp(x, [0, peak, 1], [0, 1, 0]) ** 1.5
def splash(k=1.0): return mix(noise(0.9 * k, 0.22 * k, 0.16), thud(80) * 0.6)
def brick(f=None): f = f or r.uniform(1500, 3200); return mix(tone(f, 0.05, 0.012), tone(f * 1.63, 0.04, 0.008) * 0.5, noise(0.02, 0.004, 0.8) * 0.4)
# the storm: wind and rain under shots 1-3, the wave coming, thunder, the hull groaning
n = int((C[3] + 0.2) * SR); e = np.ones(n); e[-int(0.5 * SR):] = np.linspace(1, 0, int(0.5 * SR)); S.add(0, noise(C[3] + 0.2, 99, 0.5)[:n] * e * (0.8 + 0.2 * np.sin(np.arange(n) / SR * 2.3)), 0.05)
S.add(0.0, swell(3.0, 0.55, 0.035), 0.9); S.add(1.18, mix(*[tone(f, 1.6, 0.5, 0.01, f * 0.6) for f in (48, 63, 81)]), 0.3); S.add(1.5, splash(1.6), 0.5); S.add(1.7, creak(1.2), 0.22)
for i in range(16): S.add(C[1] + 0.25 + i * 0.095 + r.uniform(0, 0.05), mix(thud(r.uniform(70, 130)), clink(r.uniform(500, 900)) * 0.18), r.uniform(0.16, 0.3))
for t in (0.75, 1.0, 1.2, 1.45, 1.65): S.add(C[1] + t, splash(1.2), 0.3)
S.add(C[2] + 0.3, mix(thud(150), creak(0.3) * 0.5), 0.35)
for i in range(70): S.add(C[2] + 0.4 + 1.3 * r.random() ** 0.8, brick(), r.uniform(0.04, 0.12))
# quiet sea under the day shots
S.add(C[3], swell(C[6] - C[3] + 0.4, 0.3, 0.04), 0.22)
for i in range(16): S.add(C[3] + r.uniform(0, 1.6), brick(), 0.05)
for w in ('tiny octopuses', 'flippers', 'even little'): S.add(T.at(w) - 0.08, splash(0.5), 0.22); S.add(T.at(w) - 0.02, pop(420), 0.12)
for k in range(3): S.add(C[6] + 0.15 + k * 0.5, whip(0.35), 0.16)
# the tide
S.add(C[7], swell(1.9, 0.6, 0.06), 0.4); S.add(C[7] + 1.4, swell(1.9, 0.5, 0.06), 0.36)
for i in range(22): S.add(C[7] + 0.7 + r.uniform(0, 2.1), brick(), 0.07)
for i in range(6): S.add(C[8] + 0.15 + i * 0.33, puff(0.12), 0.12)
S.add(C[9] + 0.05, sparkle(6, 1800), 0.12)
for i in range(16): S.add(C[10] + 0.1 + i * 0.095, brick(), 0.09)
S.add(C[11] + 0.42, boing(420, 0.3), 0.14); S.add(C[11] + 0.55, sparkle(7, 2100), 0.14)
for i, t in enumerate(np.arange(C[13], C[14] - 0.1, 0.21)): S.add(t, tick(), 0.16); S.add(t + 0.1, tick(), 0.09)
step = T.at('step on one', 'end') - 0.22
for t in np.arange(C[14] + 0.2, step - 0.25, 0.4): S.add(t, puff(0.1), 0.12)
S.add(step, mix(brick(1700), thud(140)), 0.3); S.add(step + 0.05, squeak(0.25, 900), 0.16); S.add(step + 0.08, boing(300, 0.5), 0.2); S.add(step + 0.68, thud(120), 0.25)
for i in (1, 3, 9, 10, 14): S.add(C[i] + 0.12, pop(600), 0.07)
S.write(sys.argv[1])
