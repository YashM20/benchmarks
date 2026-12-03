# Pendant over the dining table: a 450 dome on a 900 drop, hanging from z = 0 (ceiling) down.
from lib import *


def build():
    shade = mat(shell(revolve([(0.0, -0.9), (0.225, -0.9), (0.22, -0.84), (0.15, -0.74), (0.04, -0.69), (0.0, -0.69)], segs=48), 0.004), "brass", (0.78, 0.62, 0.32), metallic=0.95, roughness=0.3)
    cord = mat(cyl(0.003, 0.7, segs=8, z0=-0.7), "blackMetal", (0.05, 0.05, 0.05))
    canopy = mat(cyl(0.05, 0.02, segs=32, z0=-0.02), "blackMetal")
    return add(shade, cord, canopy)
