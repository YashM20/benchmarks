# Wall-hung TV unit 1800 w x 400 d x 400 h, three flap doors and an open niche (front = -Y).
from lib import *


def build():
    body = mat(bevel(box(1.8, 0.4, 0.4, z0=0.25), "vertical", 0.01), "oak")
    niche = box(0.56, 0.38, 0.32, z0=0.29, at=(0.58, -0.03, 0))
    gaps = box(0.004, 0.02, 0.37, z0=0.265, at=[(-0.3, -0.2, 0), (0.3, -0.2, 0)])
    return cut(body, niche, gaps)
