# Dining table for six, 1800 x 900, 750 high. Z-up metres, front = -Y, origin bottom centre.
from lib import *


def build():
    top = mat(bevel(box(1.8, 0.9, 0.035, z0=0.715), "vertical", 0.04, 4), "oak")
    apron = mat(shell(box(1.56, 0.66, 0.09, z0=0.625), 0.025, open_top=True), "oak")
    legs = mat(box(0.06, 0.06, 0.716, z0=0, at=[(-0.78, -0.33, 0), (0.78, -0.33, 0), (-0.78, 0.33, 0), (0.78, 0.33, 0)]), "oak")
    return add(top, apron, legs)
