# Sounds of the Paris film: the seconds are those of scenes/eiffel/tower.js. No music, no track: V is the plain clock.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', '..', 'audio'))
from clockwork_sfx import *
C = Clock(10.5); C.bed([1.5, 3.6, 8.0]); P = [-.4, .4, .2, -.2]
C.push(.25, 1.25, 110, .4); C.add(.3, ratchet(.9, 10, 26, 2100), .22)                       # the screw lifts the floor
for i in range(4): C.push(.95 + i * .05, 2.0 + i * .05, 72 + 6 * i, .3, P[i]); C.add(2.24 + i * .05, slam(120), .24, P[i])   # legs, arches
C.push(2.15, 3.0, 95, .42)                                                                 # the second floor
for i in range(4): C.add(3.68 + i * .05, slam(105 + 6 * i), .32, P[i])                      # four walls shut
C.push(3.55, 4.25, 140, .3); C.push(3.95, 4.6, 170, .26); C.add(4.84, metal(620, .2), .3); C.add(5.1, metal(1240, .4, 1.4), .3)
for i in range(5): C.add(5.1 + i * .09, metal(440 * 2 ** (i / 5), .3, 1), .12, P[i % 4])      # lights
C.add(5.5, slam(58), .5); C.add(5.5, bell(), .6)
for i in range(60): C.add(5.75 + i * .028, metal(2200 + 1500 * r.random(), .05, .2), .03, r.uniform(-.8, .8))   # the sparkle
C.fly(6.9, 1.6); C.add(7.3, grind(1.05, 60), .55); C.add(7.4, ratchet(.95, 16, 40, 1700), .3)
for i in range(3): C.add(8.23 + i * .08, slam(52 + 7 * i), .65, P[i])
C.push(8.15, 8.9, 110, .3); C.push(8.65, 9.35, 150, .28); C.add(9.35, bell(), .85); C.add(9.35, slam(50), .6)
C.write(os.path.join(HERE, 'sfx.wav'))
