#!/usr/bin/env python3
"""Pre-render the chorus stage-light beams as transparent PNG cones.

A beam is a soft cone from an apex at the top centre of the image: hot white core near the
apex, coloured body, wide faint haze, a little smoke texture along its length. The page shows
each image at 2x (1200x1600) and rotates it around the apex, with mix-blend-mode: screen, so
sweeping beams cost one image each instead of stacks of CSS gradients and filters.

Usage: python3 -I make_lights.py <out_dir> [--palette rose]
Writes beam-blue.png, beam-pink.png, beam-purple.png, beam-cyan.png, beam-white.png
"""
import sys

import numpy as np
from PIL import Image

OUT = sys.argv[1]
W, H = 600, 800  # shown at 2x
COLS = {"blue": "#4fb8ff", "pink": "#ff5fa2", "purple": "#b78cff", "cyan": "#45e3f2", "white": "#dfeaff"}
if "--palette" in sys.argv and sys.argv[sys.argv.index("--palette") + 1] == "rose":  # same file names, rose colours
    COLS = {"blue": "#ff6fae", "pink": "#ff3d7f", "purple": "#d08cff", "cyan": "#ffb3d6", "white": "#fff0f6"}


def hex2rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32) / 255


yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
dx, dy = xx - W / 2, yy + 6  # apex slightly above the image
r = np.hypot(dx, dy)
th = np.arctan2(dx, dy)  # 0 = straight down

rng = np.random.default_rng(3)
# smoke: low-frequency noise stretched along the beam (sampled in polar coords)
grid = rng.random((12, 40)).astype(np.float32)
gi = np.clip((th + 0.6) / 1.2 * 11, 0, 11)
gr = np.clip(r / (H * 1.05) * 39, 0, 39)
i0, j0 = np.floor(gi).astype(int), np.floor(gr).astype(int)
i1, j1 = np.minimum(i0 + 1, 11), np.minimum(j0 + 1, 39)
fi, fj = gi - i0, gr - j0
fi, fj = fi * fi * (3 - 2 * fi), fj * fj * (3 - 2 * fj)  # smoothstep: no creases at cell edges
noise = (grid[i0, j0] * (1 - fi) * (1 - fj) + grid[i1, j0] * fi * (1 - fj)
         + grid[i0, j1] * (1 - fi) * fj + grid[i1, j1] * fi * fj)
smoke = 0.78 + 0.32 * noise

along = np.clip(1 - r / (H * 1.02), 0, 1) ** 1.15  # fades out towards the far end
body = 0.62 * np.exp(-(th / 0.12) ** 4) + 0.3 * np.exp(-(th / 0.05) ** 2)  # cone, soft edge (~7 deg)
haze = 0.2 * np.exp(-(th / 0.22) ** 2)  # wide glow around it
core = 0.7 * np.exp(-(th / 0.016) ** 2) * np.exp(-r / 200)  # white-hot centre near the apex
spot = np.exp(-(r / 34) ** 2)  # the lamp itself

for name, hx in COLS.items():
    c = hex2rgb(hx)
    edge = np.clip((W / 2 - np.abs(dx)) / 70, 0, 1)  # no visible image border
    a = np.clip(((body + haze) * along * smoke + core + spot) * edge, 0, 1)
    whiteness = np.clip(core * 1.4 + spot, 0, 1)[..., None]
    rgb = c * (1 - whiteness) + whiteness
    img = np.dstack([np.clip(rgb, 0, 1), a])
    Image.fromarray((img * 255).astype(np.uint8), "RGBA").save(f"{OUT}/beam-{name}.png", optimize=True)
    print("wrote", f"beam-{name}.png")
