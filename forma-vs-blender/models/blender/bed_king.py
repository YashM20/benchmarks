# King bed (1830 x 1980 mattress), upholstered headboard at +Y.
from lib import *


def build():
    base = mat(bevel(box(1.93, 2.08, 0.3, z0=0.06), "vertical", 0.02, 2), "oak")
    plinth = mat(box(1.85, 2.0, 0.07, z0=0), "plinth", (0.08, 0.08, 0.08), roughness=0.8)
    mattress = mat(bevel(box(1.83, 1.98, 0.22, z0=0.355, at=(0, -0.03, 0)), "sharp", 0.04, 3), "linen", (0.92, 0.9, 0.86), roughness=0.95)
    head = mat(bevel(box(1.93, 0.1, 1.05, z0=0.06, at=(0, 1.05, 0)), "sharp", 0.03, 3), "boucle")
    pillows = mat(bevel(box(0.7, 0.42, 0.13, z0=0.57, at=[(-0.45, 0.7, 0), (0.45, 0.7, 0)]), "all", 0.05, 3), "linen2", (0.95, 0.94, 0.92), roughness=0.95)
    return add(plinth, base, mattress, head, pillows)
