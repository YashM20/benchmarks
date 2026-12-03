# Three-seat sofa 2200 w x 900 d x 800 h, back at +Y, seat 440 high.
from lib import *


def build():
    frame = mat(bevel(box(2.2, 0.9, 0.3, z0=0.12), "vertical", 0.04, 3), "boucle")
    back = mat(bevel(box(2.2, 0.2, 0.68, z0=0.12, at=(0, 0.35, 0)), "sharp", 0.05, 3), "boucle")
    arms = mat(bevel(box(0.18, 0.9, 0.62, z0=0.12, at=[(-1.01, 0, 0), (1.01, 0, 0)]), "sharp", 0.05, 3), "boucle")
    cushions = mat(bevel(box(0.6, 0.66, 0.13, z0=0.415, at=[(-0.62, -0.1, 0), (0, -0.1, 0), (0.62, -0.1, 0)]), "all", 0.04, 3), "boucle")
    feet = mat(cyl(0.02, 0.122, segs=12, z0=0, at=[(-1.0, -0.36, 0), (1.0, -0.36, 0), (-1.0, 0.36, 0), (1.0, 0.36, 0)]), "blackMetal", (0.05, 0.05, 0.05), metallic=0.8, roughness=0.4)
    return add(frame, back, arms, cushions, feet)
