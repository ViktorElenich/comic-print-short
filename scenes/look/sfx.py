import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'audio'))
from sfx_lib import *
T = Track(10)
T.add(0.0, whip(2.4), 0.25, 0.2)            # tyres hiss past on the wet road
T.add(2.4, whip(0.9), 0.4, -0.3)            # the car swings past the lens
T.add(4.3, squeak(0.35, 900), 0.3)          # brakes
T.add(4.68, thud(90), 0.4)                  # settles on the springs
T.add(5.2, clink(1700), 0.25, 0.3)          # nozzle off the hook
T.add(5.9, pop(520), 0.4).add(7.4, pop(600), 0.4)
T.add(6.75, whip(0.6), 0.3)
T.write(sys.argv[1])
