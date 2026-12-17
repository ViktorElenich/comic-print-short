# Elephant feet, a coffee mug, a laugh over money, claps, running shoes, landings.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "audio"))
import numpy as np
from sfx_lib import *
C = [0, 1.8, 3.5, 5.1, 6.7, 8.4]; S = Track(10.2); r = np.random.default_rng(4)
for i in range(4): S.add(0.2 + i * 0.42, mix(thud(52), thud(80)), 0.5)
S.add(0.16, pop(560), 0.16)
S.add(C[1] + 0.12, clink(1500), 0.1); S.add(C[1] + 0.72, sparkle(5, 1800), 0.2)
for i in range(9): S.add(C[2] + 0.05 + i * 0.16, mix(snap(), tone(r.uniform(2000, 2600), 0.1, 0.02) * 0.2), 0.16)
for i in range(7): S.add(C[3] + 0.08 + i * 0.22, noise(0.06, 0.015, 0.6), 0.4)
for i in range(5): S.add(C[3] + 0.15 + i * 0.3, hop(700), 0.12)
for i in range(11): S.add(C[4] + 0.03 + i * 0.15, mix(tick(), thud(150) * 0.5), 0.35)
for i in range(6): S.add(C[4] + 0.08 + i * 0.28, thud(70), 0.4)
S.add(C[4] + 0.16, pop(640), 0.16)
for i in range(12): S.add(C[5] + 0.12 + i * 0.13, thud(r.uniform(90, 140)), 0.2)
S.add(C[5] + 0.3, clink(1250), 0.16); S.add(C[5] + 0.62, clink(1250), 0.16)
S.write(sys.argv[1])
