# Floor planter, a 380 terracotta pot with a round bush, 900 high.
from lib import *


def build():
    pot = mat(revolve([(0.0, 0.0), (0.14, 0.0), (0.19, 0.38), (0.0, 0.38)], segs=40), "terracotta", (0.72, 0.38, 0.25), roughness=0.85)
    bush = mat(subsurf(align_z0(scale(sphere(0.3, segs=24), 1, 1, 1.15), 0.33), 1), "leaf", (0.2, 0.38, 0.18), roughness=0.9)
    return add(pot, bush)
