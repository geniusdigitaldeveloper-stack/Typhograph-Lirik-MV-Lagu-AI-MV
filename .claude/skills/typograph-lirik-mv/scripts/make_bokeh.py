#!/usr/bin/env python3
"""Pre-render the bokeh light field as a few transparent PNG layers.

Dozens of CSS radial-gradient dots make HyperFrames capture black frames (lint:
composition_heavy_overlay_count_high), so the dots are baked into 6 images instead:
far / mid / near depth layers, each with an A and B variant that cross-fade to twinkle.
Each image tiles seamlessly, so a layer can scroll with the camera (parallax) without running out.

Usage: python3 -I make_bokeh.py <out_dir> [seed]
"""
import sys
import numpy as np
from PIL import Image

OUT = sys.argv[1]
SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 7
W, H = 2300, 1400  # larger than the frame so layers can drift
COLS = ["#4fb8ff", "#45e3f2", "#ff5fa2", "#b78cff", "#5ff0a2", "#ffa552", "#ffd54f"]
LAYERS = {  # name: (count, radius range, edge softness 0..1, alpha range)
    "far": (46, (4, 11), 0.35, (0.55, 0.95)),
    "mid": (28, (13, 30), 0.55, (0.35, 0.7)),
    "near": (12, (45, 95), 0.85, (0.12, 0.3)),
}


def hex2rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32) / 255


def layer(rng, count, rr, soft, ar):
    acc = np.zeros((H, W, 3), np.float32)
    alpha = np.zeros((H, W), np.float32)
    yy, xx = np.mgrid[0:H, 0:W]
    for _ in range(count):
        r = rng.uniform(*rr)
        cx, cy = rng.uniform(0, W), rng.uniform(0, H)
        a = rng.uniform(*ar)
        c = hex2rgb(COLS[rng.integers(len(COLS))])
        for ox in (-W, 0, W):  # draw wrapped copies too: the image tiles seamlessly (background-repeat)
            for oy in (-H, 0, H):
                px, py = cx + ox, cy + oy
                x0, x1 = int(max(0, px - r * 1.6)), int(min(W, px + r * 1.6))
                y0, y1 = int(max(0, py - r * 1.6)), int(min(H, py + r * 1.6))
                if x1 <= x0 or y1 <= y0:
                    continue
                d = np.hypot(xx[y0:y1, x0:x1] - px, yy[y0:y1, x0:x1] - py) / r
                inner = 1 - soft
                m = np.clip((1.25 - d) / (1.25 - inner * 0.9), 0, 1) ** (1.5 + soft)
                m *= a * (0.85 + 0.15 * np.clip(1 - d, 0, 1))  # slightly brighter core
                acc[y0:y1, x0:x1] += c * m[..., None]
                alpha[y0:y1, x0:x1] = 1 - (1 - alpha[y0:y1, x0:x1]) * (1 - m)
    rgb = np.where(alpha[..., None] > 1e-4, acc / np.maximum(alpha[..., None], 1e-4), 0)
    rgba = np.dstack([np.clip(rgb, 0, 1), alpha])
    return Image.fromarray((rgba * 255).astype(np.uint8), "RGBA")


rng = np.random.default_rng(SEED)
for name, spec in LAYERS.items():
    for var in "ab":
        layer(rng, *spec).save(f"{OUT}/bokeh-{name}-{var}.png", optimize=True)
        print("wrote", f"bokeh-{name}-{var}.png")
