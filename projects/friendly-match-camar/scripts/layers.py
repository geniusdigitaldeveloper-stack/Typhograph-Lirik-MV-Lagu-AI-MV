# Extract animation layers from the poster (1080x1350 working space) + clean plate.
import sys, json, os
import numpy as np, cv2
from PIL import Image, ImageFilter
from rembg import remove, new_session

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
S = 1.25
big = Image.open(SRC).convert('RGB').resize((1080, 1350), Image.LANCZOS)
A = np.asarray(big).astype(np.float32) / 255.0
H, W = A.shape[:2]
sess = new_session('birefnet-general-lite')
man = {}

def box(a, b, c, d):
    return tuple(int(round(v * S)) for v in (a, b, c, d))

def seg_full(bx):
    x0, y0, x1, y1 = bx
    out = np.asarray(remove(big.crop(bx), session=sess)).astype(np.float32) / 255.0
    full = np.zeros((H, W), np.float32)
    full[y0:y1, x0:x1] = out[..., 3]
    return full

def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def keep_big(alpha, min_area, thr=0.3):
    m = (alpha > thr).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
    keep = np.zeros_like(m)
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] >= min_area:
            keep[lab == i] = 1
    keep = cv2.dilate(keep, np.ones((5, 5), np.uint8))
    keep = cv2.GaussianBlur(keep.astype(np.float32), (5, 5), 0)
    return alpha * keep

def rect_mask(bx, feather=0):
    m = np.zeros((H, W), np.float32)
    x0, y0, x1, y1 = bx
    m[y0:y1, x0:x1] = 1
    if feather:
        m = cv2.GaussianBlur(m, (0, 0), feather)
        m2 = np.zeros_like(m); m2[y0:y1, x0:x1] = 1
        m = m * m2
    return m

def poly_mask(pts, feather):
    m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [np.array([[int(x * S), int(y * S)] for x, y in pts], np.int32)], 255)
    m = m.astype(np.float32) / 255
    if feather:
        m = cv2.GaussianBlur(m, (0, 0), feather)
    return m

def save(name, alpha, z=0, pad=2):
    alpha = np.clip(alpha, 0, 1)
    ys, xs = np.where(alpha > 0.02)
    x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad + 1, W)
    y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad + 1, H)
    rgba = np.dstack([A, alpha])[y0:y1, x0:x1]
    Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), 'RGBA').save(f'{OUT}/{name}.png', optimize=True)
    man[name] = dict(x=int(x0), y=int(y0), w=int(x1 - x0), h=int(y1 - y0), z=z)
    return alpha

V = A.max(axis=2)
R, G, B = A[..., 0], A[..., 1], A[..., 2]
lum = 0.3 * R + 0.59 * G + 0.11 * B

# ---- people & logos (segmentation)
pb = seg_full(box(0, 470, 385, 835)) * rect_mask(box(0, 470, 385, 812), 3)
pr = seg_full(box(478, 470, 864, 835)) * rect_mask(box(478, 470, 864, 812), 3)
yy = np.arange(H, dtype=np.float32)[:, None]
fade_bottom = 1 - smooth(yy, 1015 - 70, 1015)
pb = pb * fade_bottom
pr = pr * fade_bottom
pb = save('players_blue', pb, 40)
pr = save('players_red', pr, 40)
lb = save('logo_blue', seg_full(box(8, 192, 188, 442)), 30)
lr = save('logo_red', seg_full(box(676, 192, 860, 442)), 30)

# ---- VS: segmentation ∪ bright key, inside emblem area
vsb = box(345, 455, 525, 655)
vs = np.maximum(seg_full(vsb), smooth(V, 0.45, 0.75)) * rect_mask(vsb, 2)
vs = keep_big(vs, 120)
vs = save('vs', vs, 50)

# ---- title words: luminance / colour keys
fr = smooth(lum, 0.36, 0.62) * (1 - smooth(B - R, 0.18, 0.35)) * poly_mask([(200, 228), (705, 175), (705, 300), (195, 300)], 1)
fr = np.maximum(fr, smooth(lum, 0.30, 0.5) * poly_mask([(215, 232), (690, 186), (690, 290), (205, 292)], 0) * (1 - smooth(B - R, 0.1, 0.3)))
fr = keep_big(fr, 250)
save('friendly', fr, 60)
warm = smooth(R - B, 0.25, 0.5) * smooth(R, 0.5, 0.8)
mt = np.maximum(warm, smooth(lum, 0.55, 0.8)) * poly_mask([(262, 290), (668, 268), (668, 410), (250, 410)], 1)
mt = keep_big(mt, 400) * (1 - smooth(fr, 0.3, 0.7) * (1 - warm))
save('match', mt, 60)

# ---- small texts / icons on dark ground: brightness key
def bright_key(name, bx, lo, hi, z, area=20, feather=1):
    k = smooth(V, lo, hi) * rect_mask(box(*bx), feather)
    k = keep_big(k, area)
    return save(name, k, z)

mlbb = bright_key('logo_mlbb', (262, 20, 604, 134), 0.32, 0.6, 70, 40)
tag = bright_key('tag_top', (200, 140, 670, 192), 0.42, 0.7, 70, 12)
jam = save('jam', rect_mask(box(258, 884, 612, 926), 1.5), 70)
tagb = bright_key('tag_bottom', (185, 932, 690, 957), 0.35, 0.6, 70, 6)
foot = bright_key('footer', (225, 1031, 645, 1056), 0.3, 0.55, 70, 6)
lane_cx = [256, 346, 431, 517, 601]
lanes = []
for i, cx in enumerate(lane_cx):
    lanes.append(bright_key(f'lane{i}', (cx - 44, 963, cx + 44, 1024), 0.36, 0.62, 70, 10))

# ---- MALAM NI banner: segmentation ∪ (saturated paint | white text), inside banner hull
bb = box(100, 772, 762, 906)
sat = V - A.min(axis=2)
ban = np.maximum(seg_full(bb), smooth(sat, 0.35, 0.6) * smooth(V, 0.35, 0.6))
ban = np.maximum(ban, smooth(lum, 0.55, 0.8))
ban = ban * poly_mask([(105, 880), (140, 800), (255, 790), (330, 778), (760, 778), (720, 860), (650, 875), (600, 900), (260, 900), (230, 880)], 2)
ban = keep_big(ban, 200)
ban = save('banner', ban, 60)

# ---- heroes (mid layer): feathered regions minus front layers
hb = poly_mask([(150, 395), (200, 360), (290, 360), (350, 420), (370, 520), (380, 640), (60, 640), (60, 520), (100, 460)], 10)
hr = poly_mask([(520, 420), (580, 375), (700, 370), (790, 395), (860, 450), (864, 640), (500, 640), (500, 520)], 10)
front = cv2.dilate(np.maximum.reduce([pb, pr, lb, lr, vs, fr, mt]), np.ones((9, 9), np.uint8))
front = cv2.GaussianBlur(front, (0, 0), 3)
hb = save('hero_blue', hb * (1 - front), 20)
hr = save('hero_red', hr * (1 - front), 20)

# ---- clean plate: inpaint everything that animates
fg = np.maximum.reduce([pb, pr, lb, lr, vs, fr, mt, mlbb, tag, jam, tagb, foot, ban, hb, hr] + lanes)
hole = cv2.dilate((fg > 0.04).astype(np.uint8), np.ones((25, 25), np.uint8))
# text and badges keep dark outlines / bevels outside their keyed alpha: clear whole regions
regions = [rect_mask(box(*b)) for b in ((262, 20, 604, 134), (200, 140, 670, 194), (8, 192, 188, 442),
           (676, 192, 860, 442), (345, 455, 525, 655), (252, 880, 618, 930), (178, 928, 694, 960),
           (210, 958, 650, 1028), (222, 1027, 648, 1060))]
regions.append(poly_mask([(192, 178), (710, 166), (710, 414), (242, 414), (192, 302)], 0))
regions.append(poly_mask([(100, 884), (136, 796), (250, 786), (326, 772), (766, 772), (726, 864), (652, 880), (602, 906), (256, 906), (226, 886)], 0))
hole = np.maximum(hole, (np.maximum.reduce(regions) > 0.5).astype(np.uint8))
sm = 4
small = cv2.resize((A * 255).astype(np.uint8), (W // sm, H // sm), interpolation=cv2.INTER_AREA)
hs = cv2.resize(hole, (W // sm, H // sm), interpolation=cv2.INTER_NEAREST)
inp = cv2.inpaint(small, hs, 9, cv2.INPAINT_TELEA)
inp = cv2.GaussianBlur(inp, (0, 0), 3)
inp = cv2.resize(inp, (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255
rng = np.random.default_rng(7)
inp += (rng.standard_normal((H, W, 1)) * 0.012).astype(np.float32)
hm = np.clip(cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 18) * 1.6, 0, 1)[..., None]
plate = A * (1 - hm) + inp * hm
Image.fromarray((np.clip(plate, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/plate.jpg', quality=92)
big.save(f'{OUT}/poster.jpg', quality=94)
json.dump(man, open(f'{OUT}/layers.json', 'w'), indent=1)
print(json.dumps(man))
