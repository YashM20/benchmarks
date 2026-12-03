# Study desk 1200 w x 600 d x 750 h with a drawer box on the right (front = -Y).
from lib import *


def build():
    top = mat(bevel(box(1.2, 0.6, 0.03, z0=0.72), "vertical", 0.02, 3), "oak")
    frame = mat(tube([(-0.57, -0.27, 0.0), (-0.57, -0.27, 0.72), (-0.57, 0.27, 0.72), (-0.57, 0.27, 0.0)], r=0.015), "blackMetal", (0.05, 0.05, 0.05), metallic=0.8, roughness=0.4)
    pedestal = mat(box(0.4, 0.56, 0.18, z0=0.54, at=(0.38, 0, 0)), "oak")
    return add(top, frame, pedestal)
