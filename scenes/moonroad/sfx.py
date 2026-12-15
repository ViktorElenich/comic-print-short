# Engine, wind, space hush, calendar paper, an empty can.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "audio"))
import numpy as np
from sfx_lib import *
from timing import load
T = load(__file__); C = T.cuts; S = Track(T.duration); r = np.random.default_rng(3)
def engine(dur, f0, f1, a=0.0, b=0.15):
    n = int(dur * SR); x = np.linspace(0, 1, n); ph = np.cumsum(f0 + (f1 - f0) * x ** 0.7) / SR * 2 * np.pi
    s = sum(np.sin(ph * k + k) * w for k, w in [(0.5, .5), (1, 1), (2, .6), (3, .4), (4, .22)]) * (0.75 + 0.25 * np.sin(ph * 0.5)) + noise(dur, 99, 0.12)[:n] * 0.25
    e = np.ones(n); e[:int(0.03 * SR)] = np.linspace(a, 1, int(0.03 * SR)); e[-int(b * SR):] *= np.linspace(1, 0, int(b * SR)); return s * e * 0.4
S.add(0, engine(C[1] + 0.1, 62, 150), 0.3); S.add(0.62, whip(0.5), 0.22); S.add(C[1], engine(C[2] - C[1], 118, 150), 0.22)
n = int((C[2] - C[1]) * SR); S.add(C[1], noise(C[2] - C[1], 99, 0.22)[:n] * np.linspace(0.5, 1, n), 0.1)
S.add(C[2], mix(*[tone(f, 1.5, 0.6, 0.01, f * 0.55) for f in (55, 82, 110)]), 0.35); S.add(C[2], engine(1.5, 44, 40, 0, 0.9), 0.07); S.add(C[2] + 0.55, pop(600), 0.1)
for i in range(6): S.add(C[3] + 0.46 + i * 0.2, flap(0.3, 26), 0.16); S.add(C[3] + 0.42 + i * 0.2, snap(), 0.12)
S.add(C[3] + 0.55, stretch(1.0, 180), 0.08); S.add(T.at('five') - 0.03, pop(520), 0.1)
for t in (0.16, 0.28, 0.4, 0.52): S.add(C[4] + t, mix(clink(620), thud(160) * 0.4), 0.13)
S.add(C[4] + 1.02, mix(tone(1250, 0.12, 0.03, 0.001, 2100), clink(2600) * 0.2), 0.2)
S.add(C[5] + 0.1, creak(0.7), 0.1); S.add(T.at('way', 'end') + 0.5, puff(0.5), 0.12)
S.write(sys.argv[1])
