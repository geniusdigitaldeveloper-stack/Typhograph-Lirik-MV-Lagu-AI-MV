# Builds every bitmap the v2 animation needs (poster with the 5 vs 5 line-up).
#   python -I scripts/assets.py assets/src/poster.jpg .
# Taken from the poster (kept out of the repo): the MLBB mark (light key), the two team emblems
# (segmented, the blue shield filled), the nine hero avatars (plain circles) and the full poster for
# the final lock-up, with the empty 5th blue slot cleared so the new "Who's" slot can sit on it.
# Everything else (fire, flames, grunge, glows, fog, rings, stars) is generated.
import sys, os, json
import numpy as np, cv2
from PIL import Image, ImageFilter

SRC, P = sys.argv[1], sys.argv[2]
L, FX = f"{P}/assets/layers", f"{P}/assets/fx"
os.makedirs(L, exist_ok=True)
os.makedirs(FX, exist_ok=True)
rng = np.random.default_rng(11)
UP = 3            # crops are stored at 3x: the camera zooms in up to ~2.2x

orig = Image.open(SRC).convert("RGB")
assert orig.size == (1024, 1280), orig.size


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def save_rgba(path, rgb, a):
    rgba = np.dstack([np.clip(rgb, 0, 1), np.clip(a, 0, 1)])
    Image.fromarray((rgba * 255 + .5).astype(np.uint8), "RGBA").save(path, optimize=True)


def crop_up(box):
    c = orig.crop(box)
    return c.resize((c.width * UP, c.height * UP), Image.LANCZOS)


man = {}

# ---- full poster for the final lock-up; the empty 5th blue slot ("?" circle and "-") cleared
cv_img = cv2.cvtColor(np.asarray(orig), cv2.COLOR_RGB2BGR)
mask = np.zeros(cv_img.shape[:2], np.uint8)
cv2.circle(mask, (167, 1036), 40, 255, -1)
cv2.rectangle(mask, (214, 1028), (240, 1046), 255, -1)
clean = cv2.inpaint(cv_img, mask, 6, cv2.INPAINT_TELEA)
poster = Image.fromarray(cv2.cvtColor(clean, cv2.COLOR_BGR2RGB))
poster.resize((2048, 2560), Image.LANCZOS).save(f"{L}/poster.jpg", quality=92)

# ---- MLBB mark: bright gold/white on dark sky -> light key, small specks dropped
box = (374, 26, 650, 128)
crop = np.asarray(crop_up(box)).astype(np.float32) / 255
V = crop.max(axis=2)
a = smooth(V, 0.32, 0.6)
m = (a > 0.3).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
keep = np.zeros_like(m)
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] >= 300:
        keep[lab == i] = 1
keep = cv2.GaussianBlur(cv2.dilate(keep, np.ones((9, 9), np.uint8)).astype(np.float32), (7, 7), 0)
save_rgba(f"{L}/logo_mlbb.png", crop, a * keep)
man["logo_mlbb"] = dict(x=box[0], y=box[1], w=box[2] - box[0], h=box[3] - box[1])

# ---- team emblems: segmented; the blue shield's dark inside kept (it is part of the badge)
from rembg import remove, new_session  # noqa: E402
sess = new_session("birefnet-general-lite", providers=["CPUExecutionProvider"])
for side, box, shield in (
        ("blue", (190, 350, 372, 460), [(281, 368), (347, 399), (344, 456), (281, 492), (216, 453), (212, 398)]),
        ("red", (648, 346, 846, 466), None)):
    c = crop_up(box)
    seg = np.asarray(remove(c, session=sess)).astype(np.float32)[..., 3] / 255
    if shield:
        sm = np.zeros(seg.shape, np.uint8)
        pts = np.array([[(x - box[0]) * UP, (y - box[1]) * UP] for x, y in shield], np.int32)
        cv2.fillPoly(sm, [pts], 255)
        sm = cv2.GaussianBlur(sm.astype(np.float32) / 255, (0, 0), 1.2)
        seg = np.maximum(seg, sm)
    hh = seg.shape[0]
    fade = smooth(np.arange(hh)[:, None], hh - 1, hh - 12 * UP)   # soft bottom (text sits there)
    rgb = np.asarray(c).astype(np.float32) / 255
    save_rgba(f"{L}/emblem_{side}.png", rgb, seg * fade)
    man["emblem_" + side] = dict(x=box[0], y=box[1], w=box[2] - box[0], h=box[3] - box[1])

# ---- hero avatars: plain circles (inside the poster's rim), 3x
AV = {"b": [(167.5, 654), (167.5, 750.5), (166.5, 846), (167.5, 940)],
      "r": [(652.5, 656), (652.5, 751), (652.5, 845), (653.5, 942), (652.5, 1035)]}
man["avatars"] = {}
for side, cs in AV.items():
    for k, (cx, cy) in enumerate(cs):
        r = 31
        c = crop_up((int(round(cx - r)), int(round(cy - r)), int(round(cx + r)), int(round(cy + r))))
        c = c.filter(ImageFilter.UnsharpMask(radius=2, percent=60, threshold=2))
        c.save(f"{L}/avatar_{side}{k + 1}.jpg", quality=93)
        man["avatars"][f"{side}{k + 1}"] = [cx, cy]

# ---- glow sprites, rings, fog (generated)
def glow_sprite(name, size, col, core=0.25, power=2.2):
    y, x = np.mgrid[-1:1:size * 1j, -1:1:size * 1j]
    r = np.sqrt(x * x + y * y)
    a = np.clip(1 - r, 0, 1) ** power
    c = np.clip(1 - r / core, 0, 1)
    save_rgba(f"{FX}/{name}.png", np.array(col)[None, None] * (1 - c[..., None]) + c[..., None], a)


glow_sprite("ember-o", 48, (1.0, .55, .12))
glow_sprite("ember-b", 48, (.35, .75, 1.0))
glow_sprite("glow-w", 256, (1, 1, 1), .12, 2.6)
glow_sprite("glow-o", 512, (1, .45, .1), .05, 2.0)
glow_sprite("glow-b", 512, (.2, .6, 1), .05, 2.0)


def ring(name, size, col):
    y, x = np.mgrid[-1:1:size * 1j, -1:1:size * 1j]
    r = np.sqrt(x * x + y * y)
    a = (np.exp(-((r - .82) / .05) ** 2) + .5 * np.exp(-((r - .78) / .16) ** 2)) * (r < 1)
    core = np.exp(-((r - .82) / .015) ** 2)
    save_rgba(f"{FX}/{name}.png", np.array(col)[None, None] * (1 - core[..., None]) + core[..., None], a)


ring("ring-w", 512, (.75, .85, 1))
ring("ring-o", 512, (1, .55, .15))
ring("ring-b", 512, (.3, .7, 1))

def noise2(Hh, Ww, scales, seed, wrap_y=False):
    g = np.random.default_rng(seed)
    acc = np.zeros((Hh, Ww), np.float32)
    for s, wgt in scales:
        hh, ww = Hh // s + 2, Ww // s + 2
        n = g.random((hh, ww)).astype(np.float32)
        if wrap_y:
            n[-2:] = n[:2]
        n = cv2.resize(n, (Ww + 2 * s, Hh + 2 * s), interpolation=cv2.INTER_CUBIC)[s:s + Hh, s:s + Ww]
        acc += wgt * cv2.GaussianBlur(n, (0, 0), s * .6)
    return (acc - acc.min()) / (acc.max() - acc.min() + 1e-9)


def fog(name, col, seed):
    n = noise2(700, 1400, ((40, .45), (90, .35), (180, .2)), seed)
    a = np.clip((n - .35) / .65, 0, 1) ** 1.6
    edge = np.minimum(np.linspace(0, 1, 1400) * 6, 1) * np.minimum(np.linspace(1, 0, 1400) * 6, 1)
    vedge = np.minimum(np.linspace(0, 1, 700) * 4, 1) * np.minimum(np.linspace(1, 0, 700) * 4, 1)
    save_rgba(f"{FX}/{name}.png", np.ones((700, 1400, 3)) * np.array(col), a * edge[None] * vedge[:, None] * .9)


fog("fog-b", (.35, .6, 1), 3)
fog("fog-r", (1, .4, .2), 5)
fog("smoke", (.75, .78, .85), 9)

# ---- fire texture (vertically tileable) for letters filled with moving fire
Ht, Wt = 1024, 512
n = noise2(Ht, Wt, ((12, .35), (28, .35), (64, .3)), 21)
n = 0.5 * n + 0.5 * np.roll(n[::-1], Ht // 2, axis=0)            # make it tile on y
t = np.clip(n * 1.15, 0, 1)
pal = np.array([[.45, .04, .01], [.85, .18, .03], [1, .45, .06], [1, .72, .16], [1, .93, .55], [1, 1, .9]])
idx = t * (len(pal) - 1)
i0 = np.floor(idx).astype(int).clip(0, len(pal) - 2)
f = (idx - i0)[..., None]
rgb = pal[i0] * (1 - f) + pal[i0 + 1] * f
Image.fromarray((rgb * 255).astype(np.uint8)).save(f"{FX}/fire-tex.jpg", quality=92)

# ---- grunge mask (alpha holes + scratches) for rough brush/cracked letter edges
Hg, Wg = 512, 1024
n = noise2(Hg, Wg, ((3, .5), (8, .3), (20, .2)), 41)
holes = smooth(n, .12, .22)
img = np.ones((Hg, Wg), np.float32) * holes
for k in range(70):
    x0, y0 = rng.uniform(0, Wg), rng.uniform(0, Hg)
    ang, ln = rng.uniform(-.5, .5) + (np.pi / 2 if k % 5 == 0 else 0), rng.uniform(20, 120)
    x1, y1 = x0 + np.cos(ang) * ln, y0 + np.sin(ang) * ln
    cv2.line(img, (int(x0), int(y0)), (int(x1), int(y1)), 0.0, int(rng.integers(1, 3)), cv2.LINE_AA)
save_rgba(f"{FX}/grunge.png", np.ones((Hg, Wg, 3)), img)

# ---- flame sprites: wide base, licking tongues, mostly orange/red (tip at top, base at bottom edge)
for k in range(3):
    Hf, Wf = 360, 180
    yy, xx = np.mgrid[0:1:Hf * 1j, -1:1:Wf * 1j]
    nz = noise2(Hf, Wf, ((5, .45), (12, .35), (26, .2)), 50 + k)
    nz2 = noise2(Hf, Wf, ((8, .6), (20, .4)), 90 + k)
    width = 0.08 + 0.85 * yy ** 0.9
    wob = (nz - .5) * 0.9 * (1 - yy) ** 1.2
    d = np.abs(xx + wob) / (width + 1e-3)
    body = smooth(1 - d, 0, .7) * smooth(yy, 0.0, 0.5)
    body *= smooth(nz2 + yy * 0.9, .55, .95)
    body *= smooth(1 - yy, 0.0, 0.08) * 0.2 + 0.8
    heat = np.clip(body * (0.18 + yy * 0.5), 0, 1)
    idx = heat * (len(pal) - 1)
    i0 = np.floor(idx).astype(int).clip(0, len(pal) - 2)
    f = (idx - i0)[..., None]
    rgb = pal[i0] * (1 - f) + pal[i0 + 1] * f
    save_rgba(f"{FX}/flame{k}.png", rgb, np.clip(body * 1.1, 0, .9))

# ---- stars
Hs, Ws = 700, 1080
st = np.zeros((Hs, Ws), np.float32)
for k in range(260):
    x, y = rng.integers(0, Ws), rng.integers(0, Hs)
    st[y, x] = rng.uniform(.3, 1) * (1 - y / Hs) ** .5
st = cv2.GaussianBlur(st, (0, 0), .8) * 6
save_rgba(f"{FX}/stars.png", np.ones((Hs, Ws, 3)), np.clip(st, 0, 1))

json.dump(man, open(f"{L}/layers.json", "w"), indent=1)
print(json.dumps(man))
