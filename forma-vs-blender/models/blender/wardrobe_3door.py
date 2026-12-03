# Three-door wardrobe 1800 w x 600 d x 2100 h on a 75 plinth; doors on the front (-Y).
from lib import *


def build():
    carcass = mat(box(1.8, 0.6, 2.025, z0=0.075), "oak")
    plinth = mat(box(1.76, 0.55, 0.076, z0=0, at=(0, 0.02, 0)), "plinth", (0.08, 0.08, 0.08), roughness=0.8)
    gaps = box(0.004, 0.02, 2.0, z0=0.088, at=[(-0.3, -0.3, 0), (0.3, -0.3, 0)])
    handles = mat(box(0.02, 0.03, 0.45, z0=0.9, at=[(-0.33, -0.31, 0), (0.27, -0.31, 0), (0.33, -0.31, 0)]), "brushedSteel", (0.7, 0.7, 0.72), metallic=0.9, roughness=0.3)
    return add(cut(carcass, gaps), plinth, handles)
