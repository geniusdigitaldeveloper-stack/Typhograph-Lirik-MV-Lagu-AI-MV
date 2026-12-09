#!/usr/bin/env python3
"""Pre-render the "cerah" (light-mode) theme background: out-of-focus code in depth.

The light theme replaces the dark bokeh room with a bright studio where blurred lines of code
float behind the editor at three depths. Like make_bokeh.py, the text is baked into tiling PNGs
(far / mid / near, A and B variants that cross-fade), so the page stays light: the layers
drift and follow the camera with parallax exactly like the bokeh layers of the dark theme.
The code is decoration only (never lyric lines).

Usage: python3 -I make_codebg.py <font.woff2|ttf> <out_dir> [seed]
Writes code-{far,mid,near}-{a,b}.png (2300x1400, tile in x and y).
"""
import io
import sys

import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFilter, ImageFont

FONT, OUT = sys.argv[1], sys.argv[2]
SEED = int(sys.argv[3]) if len(sys.argv) > 3 else 5
rng = np.random.default_rng(SEED)
W, H = 2300, 1400

ft = TTFont(FONT)  # PIL cannot read woff2: convert to an in-memory TTF
ft.flavor = None
buf = io.BytesIO()
ft.save(buf)
FONT_BYTES = buf.getvalue()

SNIPPETS = [
    "const rindu = await hati.load();", "if (cinta !== kasih) return;", "for (const hari of waktu) {",
    "kenangan.push(senyuman);", "export default diAmbangRindu;", "let langkah = 0;",
    "while (menunggu) { langkah++; }", "function kembali(kau) {", "}", "// TODO: lupakan",
    'import { takdir } from "./hidup";', "await janji.tepati();", "const jarak = Infinity;",
    "return hati.length > 0;", "doa.forEach((d) => kirim(d));", "const musim = [...waktu];",
    "try { lupa(); } catch (e) {}", "setTimeout(rindu, 1000);", "// v1.0.0 — di ambang rindu",
    "class Kenangan extends Masa {", "this.nama = nama;", "export const sunyi = null;",
]
KEYWORDS = {"const", "let", "if", "return", "for", "while", "function", "import", "from", "export",
            "default", "await", "try", "catch", "class", "extends", "new", "of", "this.nama"}
COLS = {  # muted light-theme syntax colours (shown at low alpha on a near-white background)
    "kw": (52, 100, 210), "str": (214, 120, 40), "cm": (120, 150, 130), "id": (70, 86, 112),
    "num": (20, 150, 150),
}


def colour(tok):
    if tok.startswith("//"):
        return COLS["cm"]
    if tok.strip("{}();,") in KEYWORDS:
        return COLS["kw"]
    if tok.startswith(('"', "'")):
        return COLS["str"]
    if any(c.isdigit() for c in tok) or tok in ("Infinity", "null"):
        return COLS["num"]
    return COLS["id"]


def render_line(text, size, alpha):
    font = ImageFont.truetype(io.BytesIO(FONT_BYTES), size)
    adv = font.getlength("M")
    img = Image.new("RGBA", (int(adv * (len(text) + 2)), int(size * 1.6)), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    x = 0
    toks = [text] if text.startswith("//") else text.split(" ")
    for i, tk in enumerate(toks):
        d.text((x, size * 0.2), tk, font=font, fill=colour(tk) + (int(255 * alpha),))
        x += adv * (len(tk) + 1)
    return img


def soft_blur(img, r):
    a = np.asarray(img, dtype=np.float32) / 255
    pre = np.dstack([a[..., :3] * a[..., 3:], a[..., 3:]])
    ch = [np.asarray(Image.fromarray((pre[..., i] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)),
                     dtype=np.float32) / 255 for i in range(4)]
    al = ch[3]
    rgb = np.stack(ch[:3], -1) / np.maximum(al[..., None], 1e-4)
    return Image.fromarray((np.dstack([np.clip(rgb, 0, 1), al]) * 255).astype(np.uint8), "RGBA")


def place(n, gap):
    """Block origins spread out over the (wrapping) tile: no two closer than gap."""
    pts = []
    for _ in range(4000):
        if len(pts) == n:
            break
        x, y = rng.uniform(0, W), rng.uniform(0, H)
        ok = all(min(abs(x - a), W - abs(x - a)) ** 2 + (min(abs(y - b), H - abs(y - b)) * 1.8) ** 2 > gap ** 2
                 for a, b in pts)
        if ok:
            pts.append((x, y))
    return pts


def layer(blocks, size, blur, alpha):
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for x, y in place(blocks, size * 17):  # a block = a few consecutive lines, indented like code
        start = int(rng.integers(len(SNIPPETS)))
        for k in range(int(rng.integers(2, 6))):
            line = SNIPPETS[(start + k) % len(SNIPPETS)]
            ind = (k % 3) * 2 if not line.startswith("}") else 0
            spr = render_line(" " * ind + line, size, alpha * rng.uniform(0.6, 1))
            ly = y + k * size * 1.55
            for ox in (-W, 0, W):
                for oy in (-H, 0, H):
                    px, py = int(x + ox), int(ly + oy)
                    if px > W or py > H or px + spr.width < 0 or py + spr.height < 0:
                        continue
                    canvas.alpha_composite(spr, (max(px, 0), max(py, 0)), (max(-px, 0), max(-py, 0)))
    return soft_blur(canvas, blur) if blur else canvas


LAYERS = {  # name: (blocks, font px, blur px, alpha)
    "far": (16, 24, 2.2, 0.42),
    "mid": (7, 40, 4.0, 0.32),
    "near": (3, 96, 12.0, 0.2),
}
for name, spec in LAYERS.items():
    for var in "ab":
        layer(*spec).save(f"{OUT}/code-{name}-{var}.png", optimize=True)
        print("wrote", f"code-{name}-{var}.png")
