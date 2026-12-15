# Heart, blood, breath, sparks, kitchen.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "audio"))
import numpy as np
from sfx_lib import *
from timing import load
T = load(__file__); C = T.cuts; S = Track(T.duration); r = np.random.default_rng(8)
def air(dur, peak, lp): n = int(dur * SR); return noise(dur, 9, lp)[:n] * np.interp(np.linspace(0, 1, n), [0, peak, 1], [0, 1, 0]) ** 1.4
S.add(0.0, sparkle(7, 1500), 0.14); S.add(0.1, whip(0.7), 0.2)
t = C[1] + 0.1
while t < C[3] - 0.05: S.add(t + 0.03, mix(thud(62), tone(48, 0.3, 0.1)), 0.6); S.add(t + 0.17, thud(74), 0.36); t += 0.52
S.add(C[2] - 0.12, whip(0.5), 0.3); S.add(C[2], air(C[3] - C[2] + 0.1, 0.4, 0.05), 0.7)
for i in range(16): S.add(C[2] + 0.05 + r.uniform(0, 1.1), hop(r.uniform(180, 340)), 0.12)
S.add(C[3] + 0.05, air(0.95, 0.6, 0.3), 0.34); S.add(C[3] + 1.0, air(0.9, 0.3, 0.2), 0.28)
for i in range(22): S.add(C[4] + 0.05 + r.uniform(0, 2.0), mix(tick(), tone(r.uniform(1800, 4200), 0.06, 0.012) * 0.5), r.uniform(0.08, 0.2))
S.add(C[4], mix(*[tone(f, 2.1, 1.4, 0.3, f * 1.5) for f in (110, 165, 221)]), 0.1); S.add(T.at('fifth') - 0.05, pop(560), 0.1)
S.add(C[5] + 0.2, boing(380, 0.35), 0.16)
for i in range(4): S.add(C[5] + 0.1 + i * 0.5, tick(), 0.12)
S.add(C[5] + 1.42, hop(420), 0.2)
S.write(sys.argv[1])
