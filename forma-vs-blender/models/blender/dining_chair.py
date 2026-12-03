# Dining chair, seat 450 high, 450 x 500, back at +Y (front = -Y).
from lib import *


def build():
    seat = mat(bevel(box(0.45, 0.46, 0.04, z0=0.41), "vertical", 0.03, 3), "oak")
    legs = mat(box(0.035, 0.035, 0.412, z0=0, at=[(-0.19, -0.2, 0), (0.19, -0.2, 0), (-0.19, 0.2, 0), (0.19, 0.2, 0)]), "oak")
    posts = mat(box(0.035, 0.035, 0.45, z0=0.44, at=[(-0.19, 0.2, 0), (0.19, 0.2, 0)]), "oak")
    rail = mat(box(0.415, 0.03, 0.12, z0=0.74, at=(0, 0.2, 0)), "oak")
    pad = mat(bevel(box(0.42, 0.42, 0.05, z0=0.445), "all", 0.015, 2), "boucle")
    return add(seat, legs, posts, rail, pad)
