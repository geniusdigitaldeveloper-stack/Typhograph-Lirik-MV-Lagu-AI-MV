#!/usr/bin/env python3
"""Rose petal sprites for the "petals" look (flying rose petals).

Usage: python3 -I make_petals.py <out-dir>
Writes petal-0..5.png (sharp, 220 px, different shapes / shades of rose pink) and
petal-blur-0..2.png (soft, out-of-focus petals for the layer in front of the camera).
Petals are baked to PNG so the page needs no CSS filters (keeps the overlay count low).
"""
import math, os, sys
import numpy as np
from PIL import Image, ImageFilter

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
N = 220  # sprite size

# (base colour at the petal heel, edge colour, highlight) — rose red, hot pink, pink, blush, magenta, pale
SHADES = [
    ((176, 18, 62), (232, 58, 110), (255, 170, 196)),
    ((214, 34, 112), (255, 92, 160), (255, 196, 222)),
    ((232, 86, 146), (255, 148, 190), (255, 222, 236)),
    ((240, 128, 168), (255, 190, 214), (255, 236, 244)),
    ((168, 20, 110), (226, 62, 160), (255, 170, 220)),
    ((246, 170, 196), (255, 214, 228), (255, 246, 250)),
]


def petal(seed, shade, size=N):
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    u = (x - size / 2) / (size / 2)          # -1..1 across
    v = (y - size * 0.06) / (size * 0.9)     # 0 at the top lobe, 1 at the heel
    # rose petal outline: wide rounded top with a soft notch, tapering to a narrow heel
    notch = 0.025 + 0.03 * rng.random()
    vv = np.clip(v, 0, 1)
    wave = 1 + 0.035 * np.sin(u * 9 + rng.random() * 6)  # ruffled rim
    W0 = 0.8 - 0.07 * rng.random()
    lobe = np.sqrt(np.clip(1 - ((vv - 0.46) / 0.46) ** 2, 0, 1))          # round top half
    taper = np.clip(1 - np.abs((vv - 0.46) / 0.54) ** 1.6, 0, 1) ** 0.75 * (0.8 + 0.2 * (1 - vv) / 0.54)  # narrow heel (=1 where it meets the lobe)
    width = W0 * np.where(vv < 0.46, lobe, taper) * wave
    skew = (rng.random() - 0.5) * 0.25 * v
    top = 0.0 + notch * np.exp(-(u * 5) ** 2)  # notch dips the top edge in the middle
    inside = (np.abs(u - skew) < width) & (v > top) & (v < 1.0)
    d_edge = np.clip((width - np.abs(u - skew)) / 0.08, 0, 1) * np.clip((v - top) / 0.05, 0, 1) * np.clip((1 - v) / 0.05, 0, 1)
    alpha = np.where(inside, d_edge, 0) ** 0.8
    base, edge, hi = (np.array(c, np.float32) for c in shade)
    t = np.clip(1 - v, 0, 1) ** 0.9                       # heel -> rim
    col = base[None, None] * (1 - t[..., None]) + edge[None, None] * t[..., None]
    # cupped petal: lit on one side, a soft highlight band along the curl
    curl = np.exp(-((u - skew + 0.25) / 0.32) ** 2) * np.clip(1 - v * 0.9, 0, 1)
    col = col * (1 - 0.55 * curl[..., None]) + hi[None, None] * (0.55 * curl[..., None])
    shade_side = np.clip((u - skew) * 0.5 + 0.5, 0, 1) ** 2 * 0.22
    col = col * (1 - shade_side[..., None])
    # fine veins fanning from the heel
    ang = np.arctan2(u - skew, 1.02 - v)
    veins = (0.5 + 0.5 * np.cos(ang * 30 + rng.random() * 6)) ** 10 * np.clip(1 - v, 0, 1) * 0.03
    col = col * (1 - veins[..., None])
    # darker rim line
    rim = (1 - d_edge) * inside * 0.18
    col = col * (1 - rim[..., None])
    img = np.dstack([np.clip(col, 0, 255), np.clip(alpha * 255, 0, 255)]).astype(np.uint8)
    return Image.fromarray(img, "RGBA")


for i, sh in enumerate(SHADES):
    petal(100 + i, sh).save(os.path.join(out, f"petal-{i}.png"), optimize=True)
for i, si in enumerate([1, 2, 0]):  # soft, out-of-focus petals (front layer)
    im = petal(300 + i, SHADES[si], 200)
    big = Image.new("RGBA", (260, 260), (0, 0, 0, 0))
    big.alpha_composite(im, (30, 30))
    big = big.filter(ImageFilter.GaussianBlur(9))
    big.save(os.path.join(out, f"petal-blur-{i}.png"), optimize=True)
print("petals ->", out)
