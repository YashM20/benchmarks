# Bedside table 450 w x 400 d x 500 h, one drawer and an open shelf (front = -Y).
from lib import *


def build():
    box0 = mat(bevel(box(0.45, 0.4, 0.36, z0=0.14), "vertical", 0.01), "oak")
    shelf = box(0.41, 0.4, 0.12, z0=0.19, at=(0, -0.04, 0))
    drawer = box(0.41, 0.01, 0.004, z0=0.37, at=(0, -0.2, 0))
    knob = mat(cyl(0.012, 0.03, segs=16, axis="y", at=(0, -0.21, 0.43)), "brushedSteel", (0.7, 0.7, 0.72), metallic=0.9, roughness=0.3)
    legs = mat(cyl(0.015, 0.142, segs=12, z0=0, at=[(-0.19, -0.16, 0), (0.19, -0.16, 0), (-0.19, 0.16, 0), (0.19, 0.16, 0)]), "blackMetal", (0.05, 0.05, 0.05), metallic=0.8, roughness=0.4)
    return add(cut(box0, shelf, drawer), knob, legs)
