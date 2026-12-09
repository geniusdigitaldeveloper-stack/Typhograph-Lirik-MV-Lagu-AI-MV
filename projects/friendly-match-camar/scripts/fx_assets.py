# FX sprites + glow halos + FRIENDLY letter slices + refined hero layers.
import sys, json, os
import numpy as np, cv2
from PIL import Image
P = sys.argv[1]                      # project dir
L, FX = f'{P}/assets/layers', f'{P}/assets/fx'
os.makedirs(FX, exist_ok=True)
man = json.load(open(f'{L}/layers.json'))
rng = np.random.default_rng(11)

def save_rgba(path, rgb, a):
    rgba = np.dstack([np.clip(rgb, 0, 1), np.clip(a, 0, 1)])
    Image.fromarray((rgba * 255 + .5).astype(np.uint8), 'RGBA').save(path, optimize=True)

# --- ember / spark sprites (radial glow)
def glow_sprite(name, size, col, core=0.25, power=2.2):
    y, x = np.mgrid[-1:1:size * 1j, -1:1:size * 1j]
    r = np.sqrt(x * x + y * y)
    a = np.clip(1 - r, 0, 1) ** power
    c = np.clip(1 - r / core, 0, 1)
    rgb = np.array(col)[None, None, :] * (1 - c[..., None]) + c[..., None]
    save_rgba(f'{FX}/{name}.png', rgb, a)
glow_sprite('ember-o', 48, (1.0, .55, .12))
glow_sprite('ember-b', 48, (.35, .75, 1.0))
glow_sprite('glow-w', 256, (1, 1, 1), .12, 2.6)
glow_sprite('glow-o', 512, (1, .45, .1), .05, 2.0)
glow_sprite('glow-b', 512, (.2, .6, 1), .05, 2.0)

# --- shockwave ring
def ring(name, size, col):
    y, x = np.mgrid[-1:1:size * 1j, -1:1:size * 1j]
    r = np.sqrt(x * x + y * y)
    a = np.exp(-((r - .82) / .05) ** 2) + .5 * np.exp(-((r - .78) / .16) ** 2)
    a *= (r < 1)
    core = np.exp(-((r - .82) / .015) ** 2)
    rgb = np.array(col)[None, None, :] * (1 - core[..., None]) + core[..., None]
    save_rgba(f'{FX}/{name}.png', rgb, a)
ring('ring-w', 512, (.75, .85, 1))
ring('ring-o', 512, (1, .55, .15))
ring('ring-b', 512, (.3, .7, 1))

# --- anamorphic flare streak
w, h = 1400, 120
y, x = np.mgrid[-1:1:h * 1j, -1:1:w * 1j]
a = np.exp(-(y / .12) ** 2) * (1 - np.abs(x)) ** 1.5 + .6 * np.exp(-(x * x + y * y * 30) / .01)
save_rgba(f'{FX}/flare.png', np.dstack([.6 + .4 * np.exp(-(y / .05) ** 2), .8 + .2 * np.exp(-(y / .05) ** 2), np.ones_like(y)]), a)

# --- fog textures (multi-octave blurred noise)
def fog(name, W, H, col, seed):
    g = np.random.default_rng(seed)
    acc = np.zeros((H, W), np.float32)
    for s, wgt in ((40, .45), (90, .35), (180, .2)):
        n = g.random((H // s + 2, W // s + 2)).astype(np.float32)
        n = cv2.resize(n, (W, H), interpolation=cv2.INTER_CUBIC)
        acc += wgt * cv2.GaussianBlur(n, (0, 0), s * .8)
    acc = (acc - acc.min()) / (acc.max() - acc.min())
    a = np.clip((acc - .35) / .65, 0, 1) ** 1.6
    # fade edges horizontally so it tiles softly
    edge = np.minimum(np.linspace(0, 1, W) * 6, 1) * np.minimum(np.linspace(1, 0, W) * 6, 1)
    a *= edge[None, :]
    save_rgba(f'{FX}/{name}.png', np.ones((H, W, 3)) * np.array(col), a * .9)
fog('fog-b', 1400, 700, (.35, .6, 1), 3)
fog('fog-r', 1400, 700, (1, .4, .2), 5)
fog('smoke', 1400, 700, (.75, .78, .85), 9)

# --- glow halos for title layers (blurred alpha, tinted)
def halo(name, col, sigma, gain=1.6, pad=60):
    im = np.asarray(Image.open(f'{L}/{name}.png')).astype(np.float32) / 255
    a = im[..., 3]
    H0, W0 = a.shape
    big = np.zeros((H0 + 2 * pad, W0 + 2 * pad), np.float32)
    big[pad:pad + H0, pad:pad + W0] = a
    g = cv2.GaussianBlur(big, (0, 0), sigma) * gain
    save_rgba(f'{FX}/{name}-halo.png', np.ones(g.shape + (3,)) * np.array(col), np.clip(g, 0, 1))
    m = man[name]
    man[name + '-halo'] = dict(x=m['x'] - pad, y=m['y'] - pad, w=W0 + 2 * pad, h=H0 + 2 * pad)
halo('friendly', (.75, .88, 1), 14)
halo('match', (1, .5, .1), 16, 2.0)
halo('vs', (1, .8, .6), 18, 2.0)
halo('logo_blue', (.2, .7, 1), 16, 1.4)
halo('logo_red', (1, .35, .1), 16, 1.4)
halo('logo_mlbb', (1, .85, .55), 12, 1.4)
halo('banner', (1, 1, 1), 16, 1.2)
for i in range(5):
    halo(f'lane{i}', (1, .9, .7), 8, 1.6, 30)

# --- FRIENDLY letter slices: slanted cuts at alpha-profile minima
im = np.asarray(Image.open(f'{L}/friendly.png')).astype(np.float32) / 255
a = im[..., 3]
Hh, Ww = a.shape
slant = 0.27      # x shift per px of height (italic)
prof = np.zeros(Ww + int(slant * Hh) + 2)
ys = np.arange(Hh)
for yy in range(Hh):
    u = (np.arange(Ww) + (Hh - yy) * slant).astype(int)
    np.add.at(prof, u, a[yy])
prof = cv2.GaussianBlur(prof.reshape(1, -1).astype(np.float32), (0, 0), 2).ravel()
# 8 letters -> 7 cuts at deepest minima, spaced apart
cand = [i for i in range(5, len(prof) - 5) if prof[i] <= prof[i - 1] and prof[i] <= prof[i + 1]]
cand.sort(key=lambda i: prof[i])
cuts = []
for c in cand:
    if all(abs(c - k) > 38 for k in cuts) and 60 < c < len(prof) - 40:
        cuts.append(c)
    if len(cuts) == 7:
        break
cuts.sort()
print('friendly cuts (u):', cuts, 'profile at cuts', [round(float(prof[c]), 1) for c in cuts])
edges = [-200] + cuts + [len(prof) + 200]
slices = []
for i in range(8):
    u0, u1 = edges[i], edges[i + 1]
    # u = x + (H - y)*slant  ->  x = u - (H - y)*slant ; polygon in local px
    poly = [(u0 - Hh * slant, 0), (u1 - Hh * slant, 0), (u1, Hh), (u0, Hh)]
    xs = [p[0] for p in poly]
    slices.append(dict(poly=[[round(px, 1), round(py, 1)] for px, py in poly],
                       cx=round(float(np.clip((u0 + u1) / 2 - Hh * slant / 2, 0, Ww)), 1)))
man['friendly_slices'] = slices
json.dump(man, open(f'{L}/layers.json', 'w'), indent=1)
