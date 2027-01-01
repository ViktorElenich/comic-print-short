# Sounds of the London film, on the same anchors.json as the picture. No music here: it comes from the library of Instagram (Edits).
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', '..', 'audio'))
from clockwork_sfx import *
from sfx_lib import _env
import beats
C = Clock(32.0, beats.load(__file__)); C.bed([2.8, 9.8, 16.6, 22.6, 28.2])
B, EY, PA, BR, ME = 0, 8.3, 14.4, 20.6, 27.3; P = [-.4, .4, .2, -.2]
# Big Ben
C.push(1.0, 2.25, 80, .5)
for i in range(4): C.add(2.2 + i * .07, slam(74 + 5 * i), .5, P[i])
C.push(2.0, 2.95, 110); C.push(2.5, 3.45, 130); C.push(3.0, 3.95, 150)
C.add(3.85, ratchet(.95, 40, 14, 3000), .2, .1)
for i in range(4): C.add(4.82 + i * .06, metal(520 + 60 * i, .2), .18, P[i]); C.add(5.2 + i * .05, slam(120), .26, P[i]); C.add(5.66 + i * .04, metal(900 + 70 * i, .15), .14, P[i])
C.add(4.55, grind(.7, 180), .3); C.add(5.95, bell(), .8); C.add(5.95, slam(60), .45)
C.fly(7.2, 1.5)
# the Eye: legs, hub, the fan, 32 cabins
C.push(EY, EY + 1, 85, .45); C.push(EY + .35, EY + 1.15, 160, .3)
C.add(EY + 1.35, ratchet(1.4, 12, 46, 2100), .3, .2); C.add(EY + 1.35, grind(1.4, 130), .35); C.add(EY + 2.72, slam(66), .6)
for i in range(32): C.add(EY + 2.9 + i * .026, metal(640 * 2 ** (i / 24), .06, .3), .085, np.sin(i / 32 * 6.28) * .6)
C.add(EY + 3.7, tone(220, .9, .5, .2, 660) * .4, .16); C.add(EY + 3.7, metal(880, .5, 1.6), .16)
C.fly(13.0, 1.6)
# St Paul's: four arms, columns, drum, dome
for i in range(4): C.push(PA + .05 + i * .09, PA + 1.35 + i * .09, 74 + 7 * i, .28, P[i])
for i in range(12): C.add(PA + 1.55 + (i // 6) * .45 + (i % 6) * .045, metal(420 + 40 * i, .05, .3), .12, (i % 6 - 2.5) * .15)
C.push(PA + 1.35, PA + 2.45, 95, .4); C.add(PA + 1.9, slam(110), .25, -.4); C.add(PA + 2.0, slam(115), .25, .4)
for i in range(16): C.add(PA + 3.42 + i * .026, slam(150 + 6 * i), .1, P[i % 4])
C.add(PA + 2.7, grind(1.1, 170), .35); C.add(PA + 3.95, metal(700, .3, 1), .15); C.add(PA + 4.8, bell() * .8, .5); C.add(PA + 4.35, slam(64), .3)
C.fly(19.6, 1.6)
# the bridge: piers out of the water, storeys that screw in, bascules
C.add(BR, bp(r.standard_normal(int(1.2 * SR)), 200, 2600) * _env(int(1.2 * SR), .25, .4), .4); C.push(BR, BR + .85, 70, .4)
for a, f in [(.55, 85), (1.05, 105), (1.5, 125)]: C.push(BR + a, BR + a + .8, f, .32, -.3); C.add(BR + a + .88, slam(f * .7), .28, .3)
C.add(BR + 2.15, grind(.8, 180), .25); C.push(BR + 2.35, BR + 3.15, 140, .3); C.push(BR + 2.5, BR + 3.4, 160, .22, .3)
C.add(BR + 3.2, ratchet(.95, 24, 10, 1200), .34); C.add(BR + 3.2, grind(.95, 65), .5); C.add(BR + 4.12, slam(48), .95); C.add(BR + 4.14, metal(196, .5, 1.6), .25)
C.add(BR + 4.9, metal(392, .5, 1.6), .2); C.add(BR + 4.9, slam(60), .35)
C.fly(26.6, 1.8)
# the medallion shuts
C.add(ME, grind(1.05, 60), .6); C.add(ME + .1, ratchet(.95, 16, 40, 1700), .34)
for i in range(3): C.add(ME + .93 + i * .08, slam(52 + 7 * i), .7, P[i])
C.push(ME + .85, ME + 1.6, 110, .35); C.push(ME + 1.35, ME + 2.05, 150, .3); C.add(ME + 2.05, bell(), .95); C.add(ME + 2.05, slam(50), .7)
C.write(os.path.join(HERE, 'sfx.wav'))
