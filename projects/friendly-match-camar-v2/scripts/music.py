# Epic battle trailer music + SFX, synthesised and locked to cues.json.
# Usage: python music.py cues.json out.wav
import sys, json
import numpy as np
from scipy import signal

SR = 48000
cues = json.load(open(sys.argv[1]))
OUT = sys.argv[2]
DUR = float(cues["duration"])
N = int(SR * DUR)
rng = np.random.default_rng(20261209)
BEAT = 60.0 / cues["bpm"]
STEP = BEAT / 4  # 16th note

BUS = {k: np.zeros((2, N)) for k in
       ("drums", "impact", "fx", "strings", "brass", "choir", "bass", "swell", "tick")}


# ---------------------------------------------------------------- helpers
def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def tt(sec):
    return np.arange(int(sec * SR)) / SR


def noise(n):
    return rng.standard_normal(n)


def _f(kind, x, f, order=2):
    f = np.atleast_1d(f) / (SR / 2)
    f = np.clip(f, 1e-4, 0.999)
    b, a = signal.butter(order, f if len(f) > 1 else f[0], kind)
    return signal.lfilter(b, a, x)


def lp(x, f, o=2): return _f("low", x, f, o)
def hp(x, f, o=2): return _f("high", x, f, o)
def bp(x, lo, hi, o=2): return _f("band", x, [lo, hi], o)


def blep_saw(freq, n=None, phase0=0.0):
    freq = np.broadcast_to(np.asarray(freq, float), (n,)) if n else np.asarray(freq, float)
    dt = freq / SR
    ph = (phase0 + np.cumsum(dt)) % 1.0
    y = 2 * ph - 1
    m1 = ph < dt
    x = ph[m1] / dt[m1]
    y[m1] -= x + x - x * x - 1
    m2 = ph > 1 - dt
    x = (ph[m2] - 1) / dt[m2]
    y[m2] -= x * x + x + x + 1
    return y


def sine_f(freq):
    return np.sin(2 * np.pi * np.cumsum(freq) / SR)


def env_ar(n, att, rel_start, rel):
    t = np.arange(n) / SR
    e = np.minimum(t / max(att, 1e-4), 1.0)
    e *= np.where(t > rel_start, np.exp(-(t - rel_start) / rel), 1.0)
    return e


def stft_sweep(x, centre, width_oct=0.9):
    """Band-pass noise whose centre frequency follows `centre` (Hz per sample)."""
    nper = 1024
    f, ts, Z = signal.stft(x, SR, nperseg=nper, noverlap=nper * 3 // 4)
    idx = np.clip((ts * SR).astype(int), 0, len(centre) - 1)
    c = centre[idx]
    lf = np.log2(np.maximum(f, 20))[:, None]
    mask = np.exp(-((lf - np.log2(c)[None, :]) / width_oct) ** 2)
    _, y = signal.istft(Z * mask, SR, nperseg=nper, noverlap=nper * 3 // 4)
    y = y[: len(x)]
    return np.pad(y, (0, len(x) - len(y)))


def add(bus, t0, sig, pan=0.0, gain=1.0):
    if sig.ndim == 1:
        a = (pan + 1) * np.pi / 4
        sig = np.vstack([sig * np.cos(a), sig * np.sin(a)]) * np.sqrt(2)
    i = int(round(t0 * SR))
    if i >= N:
        return
    j0 = max(0, -i)
    n = min(sig.shape[1] - j0, N - max(i, 0))
    if n > 0:
        BUS[bus][:, max(i, 0): max(i, 0) + n] += gain * sig[:, j0: j0 + n]


def norm(x):
    return x / (np.max(np.abs(x)) + 1e-9)


# ---------------------------------------------------------------- instruments
def taiko(f0=62, dec=0.42, length=1.4, bright=1.0):
    t = tt(length)
    n = len(t)
    f = f0 * (1 + 1.9 * np.exp(-t / 0.016))
    body = sine_f(f) * np.exp(-t / dec)
    body += 0.35 * sine_f(f * 1.59) * np.exp(-t / (dec * 0.4))
    nz = noise(n)
    skin = bp(nz, 140, 1400) * np.exp(-t / 0.045) * 0.9 * bright
    click = hp(nz, 2500) * np.exp(-t / 0.005) * 0.35 * bright
    s = body + skin + click
    return np.tanh(1.6 * s) / np.tanh(1.6)


def snare(length=0.7, bright=1.0):
    t = tt(length)
    n = len(t)
    tone = np.sin(2 * np.pi * 182 * t) * np.exp(-t / 0.05) + 0.5 * np.sin(2 * np.pi * 329 * t) * np.exp(-t / 0.035)
    nz = bp(noise(n), 900, 7500) * np.exp(-t / 0.16) * bright
    return np.tanh(1.4 * (0.55 * tone + 1.0 * nz))


def hat(length=0.12, dec=0.022):
    t = tt(length)
    return hp(noise(len(t)), 7000) * np.exp(-t / dec)


def tick(freq=2600, length=0.08):
    t = tt(length)
    s = np.sin(2 * np.pi * freq * t) + 0.5 * np.sin(2 * np.pi * freq * 1.62 * t)
    s *= np.exp(-t / 0.007)
    s += 0.4 * hp(noise(len(t)), 4000) * np.exp(-t / 0.002)
    return s


def impact(size=1.0, length=3.2):
    t = tt(length)
    n = len(t)
    f = 46 * (1 + 1.4 * np.exp(-t / 0.045)) * (1 - 0.32 * (1 - np.exp(-t / 0.7)))
    boom = sine_f(f) * np.exp(-t / (0.85 * size))
    boom += 0.4 * sine_f(f * 2.01) * np.exp(-t / (0.35 * size))
    nz = noise(n)
    crack = lp(nz, 7000) * np.exp(-t / 0.035)
    mid = bp(nz, 180, 2400) * np.exp(-t / (0.22 * size))
    metal = sum(a * np.sin(2 * np.pi * fr * t) * np.exp(-t / d)
                for fr, a, d in ((147, .12, 1.2), (233, .09, .9), (371, .07, .8), (523, .05, .6), (811, .04, .5)))
    s = 1.15 * boom + 0.55 * crack + 0.45 * mid + metal * size
    return np.tanh(1.7 * s) / np.tanh(1.7)


def braam(root=26, length=3.4, bright=1.0, rel_start=0.7):
    t = tt(length)
    n = len(t)
    x = np.zeros(n)
    for k, (iv, amp) in enumerate(((0, 1.0), (12, .9), (19, .6), (24, .45))):
        for c in (-9, 0, 9):
            x += amp * blep_saw(np.full(n, mtof(root + iv) * 2 ** (c / 1200)), phase0=rng.random())
    e = env_ar(n, 0.035, rel_start, 0.9)
    b = np.clip(bright * (0.25 + 0.75 * np.exp(-t / 0.4)), 0, 1)
    y = lp(x, 380) * (1 - b) + lp(x, 1900) * b
    y *= 1 + 0.18 * np.sin(2 * np.pi * 6.5 * t)
    y = np.tanh(2.2 * norm(y)) * e
    return y


def ostinato_note(midi, length=0.16, dec=0.085, cutoff=3200):
    t = tt(length)
    n = len(t)
    out = np.zeros((2, n))
    for ch, cents in ((0, (-11, 3)), (1, (-3, 10))):
        x = sum(blep_saw(np.full(n, mtof(midi) * 2 ** (c / 1200)), phase0=rng.random()) for c in cents)
        out[ch] = lp(x, cutoff) * (1 - np.exp(-t / 0.003)) * np.exp(-t / dec)
    return out


def brass_chord(midis, length, att=0.05, rel=0.35, blat=1.0):
    t = tt(length)
    n = len(t)
    out = np.zeros((2, n))
    vib = 1 + 0.003 * np.sin(2 * np.pi * 5.3 * t) * np.clip((t - 0.3) / 0.4, 0, 1)
    for ch, cents in ((0, (-6, 4)), (1, (-4, 7))):
        x = np.zeros(n)
        for m in midis:
            for c in cents:
                x += blep_saw(mtof(m) * 2 ** (c / 1200) * vib, phase0=rng.random())
        b = np.clip(0.3 + 0.7 * blat * np.exp(-t / 0.22), 0, 1)
        y = lp(x, 650) * (1 - b) + lp(x, 3000) * b
        e = np.minimum(t / att, 1) * np.where(t > length - rel, np.clip((length - t) / rel, 0, 1), 1)
        out[ch] = y * e
    return out / (len(midis) * 2)


def choir_chord(midis, length, att=0.35, rel=0.7):
    t = tt(length)
    n = len(t)
    out = np.zeros((2, n))
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.1 * t + 1.3)
    for ch in (0, 1):
        src = np.zeros(n)
        for m in midis:
            for c in (-12, -4, 5, 13):
                src += blep_saw(mtof(m) * 2 ** ((c + ch * 2) / 1200) * vib, phase0=rng.random())
        src += 0.4 * noise(n)
        y = (1.0 * bp(src, 700, 900) + 0.6 * bp(src, 1050, 1250) + 0.28 * bp(src, 2650, 3100) + 0.2 * bp(src, 300, 450))
        e = np.minimum(t / att, 1) * np.where(t > length - rel, np.clip((length - t) / rel, 0, 1), 1)
        out[ch] = y * e
    return out / len(midis)


def sub_note(midi, length=0.3, dec=0.2):
    t = tt(length)
    f = mtof(midi)
    s = np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2 * t)
    e = (1 - np.exp(-t / 0.004)) * np.exp(-t / dec)
    return np.tanh(1.8 * s * e)


def whoosh(length=0.7, peak=0.7, f_lo=350, f_hi=3200, pan_from=-0.8, pan_to=0.8):
    t = tt(length)
    n = len(t)
    p = t / length
    centre = f_lo * (f_hi / f_lo) ** np.where(p < peak, p / peak, 1 - (p - peak) / (1 - peak) * 0.7)
    x = stft_sweep(noise(n), centre, 0.7)
    e = np.where(p < peak, (p / peak) ** 2.2, np.exp(-(p - peak) / (1 - peak) * 4))
    x = norm(x) * e
    pan = pan_from + (pan_to - pan_from) * p
    a = (pan + 1) * np.pi / 4
    return np.vstack([x * np.cos(a), x * np.sin(a)]) * np.sqrt(2)


def riser(length=1.5, f0=300, f1=7000, saw_from=50, saw_to=74):
    t = tt(length)
    n = len(t)
    p = t / length
    x = norm(stft_sweep(noise(n), f0 * (f1 / f0) ** p, 0.6))
    sw = sum(blep_saw(mtof(saw_from + (saw_to - saw_from) * p ** 1.3) * 2 ** (c / 1200), phase0=rng.random())
             for c in (-12, 0, 12))
    sw = lp(sw, 4000) / 3
    return (0.8 * x + 0.35 * sw) * p ** 2.4


def zap(length=0.4):
    t = tt(length)
    n = len(t)
    steps = rng.uniform(70, 190, int(length / 0.012) + 2)
    f = np.repeat(steps, int(0.012 * SR))[:n]
    f = np.pad(f, (0, n - len(f)), mode="edge")
    buzz = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.5 + blep_saw(f * 2.01) * 0.5
    gate = (rng.random(int(length / 0.008) + 2) > 0.35).astype(float)
    gate = np.repeat(gate, int(0.008 * SR))[:n]
    gate = np.pad(gate, (0, n - len(gate)))
    crackle = hp(noise(n), 1800) * lp(gate, 200)
    s = (0.6 * bp(buzz, 120, 5000) + 0.8 * crackle) * np.exp(-t / 0.14)
    return np.tanh(2 * s)


def thunder(length=3.5):
    t = tt(length)
    n = len(t)
    brown = np.cumsum(noise(n))
    brown = hp(brown, 25)
    rum = lp(norm(brown), 380, 4)
    am = lp(np.abs(noise(n)), 6) * 6
    rum = norm(rum * (0.6 + am)) * np.exp(-t / 1.1) * (1 - np.exp(-t / 0.06))
    crack = hp(noise(n), 1200) * np.exp(-t / 0.05) * 0.8
    return np.tanh(1.5 * (rum + crack))


def fire(length=1.1):
    t = tt(length)
    n = len(t)
    p = t / length
    flutter = 0.55 + 0.45 * norm(lp(noise(n), 22))
    x = lp(noise(n), 1100) * flutter
    x += 0.5 * bp(noise(n), 1500, 5000) * (lp(np.abs(noise(n)), 40) > 0.9)
    e = np.minimum(p / 0.15, 1) * np.exp(-np.maximum(p - 0.15, 0) * 3.2)
    return norm(x) * e


def bell(midi, length=2.6):
    t = tt(length)
    f = mtof(midi)
    idx = 3.2 * np.exp(-t / 0.5)
    s = np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * 1.4 * t)) * np.exp(-t / 0.9)
    s += 0.3 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.35)
    return s


def ping(midi, length=1.2):
    t = tt(length)
    f = mtof(midi)
    s = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / d) for r, a, d in ((1, 1, .45), (2.0, .4, .25), (3.01, .2, .15)))
    s += 0.25 * hp(noise(len(t)), 6000) * np.exp(-t / 0.05)
    return s


def shimmer(length=0.9, base=86):
    out = np.zeros(int(length * SR))
    for k, iv in enumerate((0, 3, 7, 10, 12, 15)):
        p = ping(base + iv, length - k * 0.06)
        i = int(k * 0.06 * SR)
        out[i: i + len(p)] += p * (0.6 + 0.08 * k)
    return out


def reverse_swell(length=0.8):
    t = tt(length)
    n = len(t)
    x = norm(lp(noise(n), 5000)) * (t / length) ** 3
    x += 0.4 * norm(bp(noise(n), 200, 900)) * (t / length) ** 4
    return x


# ---------------------------------------------------------------- new SFX for the line-up
def sword(length=1.3, f0=2400, bright=1.0):
    """Blade unsheathed / clash: scrape + inharmonic metallic ring."""
    t = tt(length)
    n = len(t)
    ring = np.zeros(n)
    for r, a, d in ((1, 1, .55), (1.47, .6, .38), (2.09, .5, .3), (2.83, .35, .22), (3.71, .25, .16), (4.6, .15, .1)):
        ring += a * np.sin(2 * np.pi * f0 * r * t + rng.random() * 6.28) * np.exp(-t / d)
    ring *= 1 + 0.18 * np.sin(2 * np.pi * 7.5 * t)
    nz = noise(n)
    scrape = bp(nz, 2500, 9500) * np.exp(-t / 0.07) * bright
    snap = hp(nz, 1500) * np.exp(-t / 0.004)
    body = np.sin(2 * np.pi * 340 * t) * np.exp(-t / 0.05)
    return np.tanh(1.3 * (0.42 * ring + 0.55 * scrape + 0.9 * snap + 0.35 * body))


def heartbeat(length=0.9):
    t = tt(length)
    s = np.zeros(len(t))
    for dt, a in ((0.0, 1.0), (0.2, 0.7)):
        m = t >= dt
        u = t[m] - dt
        f = 48 * (1 + 0.8 * np.exp(-u / 0.02))
        s[m] += a * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-u / 0.11)
    return np.tanh(2.0 * s)


def glitch(length=0.45):
    t = tt(length)
    n = len(t)
    seg = int(0.018 * SR)
    out = np.zeros(n)
    for i in range(0, n, seg):
        j = min(n, i + seg)
        kind = rng.random()
        u = t[: j - i]
        if kind < 0.35:
            out[i:j] = np.sign(np.sin(2 * np.pi * rng.uniform(300, 2400) * u)) * 0.5
        elif kind < 0.7:
            out[i:j] = np.round(noise(j - i) * 3) / 3 * 0.6
        elif kind < 0.85:
            out[i:j] = 0
        else:
            out[i:j] = np.sin(2 * np.pi * rng.uniform(4000, 7000) * u) * 0.6
    return bp(out, 200, 9000) * np.exp(-t / (length * 0.6))


# ---------------------------------------------------------------- arrangement
CH = {"Dm": (2, (0, 3, 7)), "Bb": (10, (0, 4, 7)), "F": (5, (0, 4, 7)), "C": (0, (0, 4, 7))}
chords = cues["chords"]


def chord_at(t):
    c = chords[0][1]
    for t0, name in chords:
        if t >= t0 - 1e-6:
            c = name
    return CH[c]


GAP0, VS = cues["gap"], cues["vs"]
FINAL = cues["final"]
DROP = cues["drop"]
T0, T1, T2 = cues["teaser"]
BL, RD = cues["blue"], cues["red"]
ROWS = cues["rows"]
SP_IN, SP_REV = ROWS[4][0], cues["special_reveal"]
DONE = cues["roster_done"]
MH = cues["match"] + 4 * cues["match_step"]  # last letter of MATCH


def ostinato(t0, t1, gain=1.0, octave=50):
    pat = (0, 0, 12, 0, 7, 0, 12, 0, 0, 0, 12, 0, 7, 12, 7, 3)
    k = int(round(t0 / STEP))
    t = k * STEP
    while t < t1 - 1e-6:
        root, tri = chord_at(t)
        base = octave + ((root - 2) % 12) - (12 if (root - 2) % 12 > 6 else 0)
        iv = pat[k % 16]
        if iv == 3:
            iv = tri[1]
        add("strings", t, ostinato_note(base + iv), gain=gain * (1.0 if k % 4 == 0 else 0.75))
        k += 1
        t = k * STEP


GROOVE_K = (0, 3, 6, 8, 11, 14)       # big taiko
GROOVE_S = (4, 12)                     # snare


def groove(t0, t1, hard=1.0):
    k = int(round(t0 / STEP))           # absolute grid: bars line up wherever the groove restarts
    t = k * STEP
    while t < t1 - 1e-6:
        s = k % 16
        bar = k // 16
        if s in GROOVE_K:
            add("drums", t, taiko(52 if s in (0, 8) else 66, 0.45, 1.3, 1.0), pan=0.15 * ((s % 3) - 1), gain=0.95 * hard)
        if s in GROOVE_S:
            add("drums", t, snare(0.7, 1.0), gain=0.6 * hard)
        if s % 2 == 0:
            add("drums", t, hat(), pan=0.4, gain=0.12 * hard)
        if bar % 2 == 1 and s >= 12:
            add("drums", t, taiko(88 + (s - 12) * 9, 0.22, 0.8, 1.2), pan=-0.4 + (s - 12) * 0.25, gain=0.55 * hard)
        if hard > 1.05 and s in (2, 10, 15):
            add("drums", t, taiko(74, 0.3, 1.0), pan=0.3, gain=0.5)
        if s % 2 == 0:
            root, _ = chord_at(t)
            add("bass", t, sub_note(26 + ((root - 2) % 12) + (12 if s % 4 == 2 else 0)), gain=0.5)
        k += 1
        t = k * STEP


def pads(t0, t1, brass_gain=0.55, choir_gain=0.5):
    for c0, name in chords:
        c1 = next((c for c, _ in chords if c > c0), FINAL)
        a, b = max(c0, t0), min(c1, t1)
        if b - a < 0.2:
            continue
        root, tri = CH[name]
        r3 = 50 + ((root - 2) % 12) - (12 if (root - 2) % 12 > 6 else 0)
        add("brass", a, brass_chord([r3 - 12, r3 - 5, r3, r3 + 7], b - a + 0.15, blat=1.0), gain=brass_gain)
        add("choir", a, choir_chord([r3 + 12 + tri[0], r3 + 12 + tri[1], r3 + 12 + tri[2]], b - a + 0.4), gain=choir_gain)


def typing(t0, step, n, gain=0.22, f=(2900, 2300), pan=0.0):
    for i in range(n):
        add("tick", t0 + i * step, tick(f[i % 2], 0.05), pan=pan + (0.12 if i % 2 else -0.12), gain=gain)


# --- ACT 1: teaser in the dark
drone = braam(26, 6.0, 0.15, 4.5)
add("brass", 0.0, drone * np.linspace(0, 1, len(drone)) ** 0.5, gain=0.3)
typing(T0["t"], T0["step"], len(T0["text"]), 0.32, (2400, 1800))
s0 = cues["strike"]
add("impact", s0, thunder(4.0), gain=0.9)
add("impact", s0, braam(26, 3.6, 1.0, 1.0), gain=0.85)
add("fx", s0 + 0.02, zap(0.5), pan=-0.2, gain=0.5)
n1 = len(T1["text"].replace(" ", ""))
for i in range(n1):
    add("drums", T1["t"] + i * T1["step"], taiko(50 + i * 5, 0.4, 1.2, 1.1), pan=-0.5 + i / n1, gain=0.85)
n2 = len(T2["text"].replace(" ", ""))
typing(T2["t"], T2["step"], n2, 0.26)
add("fx", T2["t"], fire(0.9), gain=0.3)
t = T2["t"]
while t < cues["header"] - 0.01:      # snare roll into the header
    p = (t - T2["t"]) / (cues["header"] - T2["t"])
    add("drums", t, snare(0.35, 1.0), pan=0.2 * np.sin(t * 9), gain=0.2 + 0.5 * p)
    t += STEP / 2
add("swell", T2["t"], riser(cues["header"] - T2["t"] + 0.25, 400, 7000, 50, 74), gain=0.4)
add("fx", cues["header"] - 0.2, whoosh(0.45, 0.6, 500, 4500, -0.5, 0.5), gain=0.55)

# --- MLBB mark + side blocks: the music starts
add("impact", cues["mlbb"], impact(0.9), gain=0.8)
add("impact", cues["mlbb"], braam(22, 2.6, 0.9, 0.6), gain=0.6)
add("fx", cues["mlbb"] + 0.3, shimmer(1.0, 81), gain=0.22)
typing(cues["side_l"], 0.05, 9, 0.1, (3400, 3000), -0.5)
typing(cues["side_r"], 0.05, 9, 0.1, (3400, 3000), 0.5)
add("fx", cues["side_r"] + 0.15, sword(0.7, 3100, 0.6), pan=0.55, gain=0.16)
add("fx", cues["side_r"] + 0.5, sword(0.7, 3300, 0.6), pan=0.8, gain=0.16)
ostinato(cues["mlbb"], DROP - 0.02, 0.55)
pads(cues["mlbb"], DROP, 0.28, 0.32)

# --- ACT 2: FRIENDLY MATCH (taiko per letter, climbing), MALAM NI (fire rising)
for i in range(8):
    tl = cues["friendly"] + i * cues["friendly_step"]
    add("drums", tl, taiko(58 + i * 7, 0.35, 1.2, 1.1), pan=(-0.5 + i / 7), gain=0.75)
    add("impact", tl, impact(0.35, 1.0), gain=0.22)
add("swell", cues["match"] - 0.6, riser(0.6, 500, 9000, 62, 86), gain=0.35)
for i in range(5):
    tl = cues["match"] + i * cues["match_step"]
    add("drums", tl, taiko(62 + i * 8, 0.3, 1.1, 1.2), pan=-0.4 + 0.2 * i, gain=0.7)
    add("fx", tl, fire(0.4), pan=-0.4 + 0.2 * i, gain=0.3)
add("impact", MH, impact(1.2), gain=0.9)
add("impact", MH, braam(26, 2.2, 1.0, 0.6), gain=0.5)
for i in range(7):
    tl = cues["malam"] + i * cues["malam_step"]
    add("fx", tl, fire(0.5), pan=-0.5 + i / 6, gain=0.35)
    add("drums", tl, taiko(54 + i * 6, 0.3, 1.0, 1.0), pan=-0.5 + i / 6, gain=0.55)
add("swell", cues["malam"], riser(DROP - cues["malam"], 300, 9000, 45, 81), gain=0.5)
add("swell", DROP - 0.6, reverse_swell(0.6), gain=0.5)

# --- DROP: full groove
add("impact", DROP, impact(1.5, 3.0), gain=1.05)
add("impact", DROP, braam(26, 3.0, 1.0, 0.8), gain=0.8)
add("impact", DROP, thunder(2.5), gain=0.4)
add("fx", DROP + 0.03, fire(1.4), gain=0.5)
groove(DROP, cues["faceoff"])
ostinato(DROP, GAP0, 0.75)
pads(DROP, GAP0, 0.5, 0.42)


# --- ACT 3: the two teams
def team(C, side):
    pan = -0.45 if side == "b" else 0.45
    d = (0.9, -0.9) if side == "b" else (-0.9, 0.9)
    add("fx", C["whip"] - 0.15, whoosh(0.5, 0.6, 300, 4200, *d), gain=0.7)
    add("swell", C["draw"], riser(C["emblem"] - C["draw"] + 0.05, 600, 8000, 62, 81), pan=pan, gain=0.3)
    if side == "b":
        for k in range(4):
            add("fx", C["draw"] + k * 0.11, zap(0.14), pan=pan + 0.1 * k, gain=0.18)
    else:
        add("fx", C["draw"], fire(0.6), pan=pan, gain=0.3)
    add("impact", C["emblem"], impact(1.0, 2.4), pan=pan * 0.5, gain=0.9)
    add("drums", C["emblem"], taiko(48, 0.6, 1.6, 1.2), gain=0.8)
    add("fx", C["emblem"], zap(0.5) if side == "b" else fire(1.0), pan=pan, gain=0.55)
    add("fx", C["emblem"] + 0.1, shimmer(0.9, 84 if side == "b" else 79), pan=pan, gain=0.18)
    typing(C["team"], 0.0625, 4, 0.2, (2900, 2500), pan)
    nw1 = 5 if side == "b" else 6
    for i in range(nw1):
        add("drums", C["word1"] + i * C["word1_step"], taiko(66 + i * 6, 0.25, 0.9, 1.2), pan=pan + (i - 2) * 0.12, gain=0.6)
    for i in range(5):
        add("drums", C["word2"] + i * C["word2_step"], taiko(70 + i * 7, 0.25, 0.9, 1.2), pan=pan + (i - 2) * 0.12, gain=0.6)
    add("choir", C["word2"], choir_chord([62, 69, 74] if side == "b" else [58, 65, 70], 1.4, 0.2, 0.9), gain=0.3)
    add("fx", C["plate"] - 0.12, whoosh(0.3, 0.6, 1200, 6000, -pan, pan), gain=0.35)
    add("fx", C["plate"], ping(81 if side == "b" else 77, 0.8), pan=pan, gain=0.2)


team(BL, "b")
team(RD, "r")

# --- ACT 4: face-off, tension, silence
FO = cues["faceoff"]
add("drums", FO, taiko(46, 0.8, 1.8, 1.2), gain=0.9)
for z in cues["zaps"]:
    add("fx", z, zap(0.35), pan=rng.uniform(-0.4, 0.4), gain=0.5)
    add("impact", z, impact(0.3, 0.8), gain=0.2)
roll_t, k = FO + 0.5, 0
while roll_t < GAP0 - 0.01:
    p = (roll_t - FO) / (GAP0 - FO)
    add("drums", roll_t, snare(0.4, 1.0), pan=0.2 * np.sin(k), gain=0.25 + 0.55 * p)
    if k % 4 == 0:
        add("drums", roll_t, taiko(54, 0.4, 1.2), gain=0.4 + 0.4 * p)
    roll_t += STEP * 2 if p < 0.45 else (STEP if p < 0.8 else STEP / 2)
    k += 1
add("swell", FO, riser(GAP0 - FO, 250, 9000, 45, 81), gain=0.55)
add("swell", VS - 0.8, reverse_swell(0.8), gain=0.6)

# --- ACT 5: VS
add("impact", VS, impact(1.6, 3.5), gain=1.1)
add("impact", VS, thunder(3.5), gain=0.7)
add("impact", VS, braam(26, 3.2, 1.0, 1.0), gain=0.85)
add("fx", VS - 0.2, whoosh(0.25, 0.85, 400, 6000, -0.9, 0.0), gain=0.5)
add("fx", VS - 0.2, whoosh(0.25, 0.85, 400, 6000, 0.9, 0.0), gain=0.5)
add("fx", VS, sword(1.6, 1900, 1.2), gain=0.5)
add("fx", VS + 0.01, zap(0.6), pan=-0.3, gain=0.5)
add("fx", VS + 0.05, fire(1.2), pan=0.3, gain=0.45)
# the groove carries the line-up, but holds its breath for the mystery slot
groove(VS, SP_IN + 0.02, 1.12)
groove(SP_REV, FINAL - 0.02, 1.12)
ostinato(VS, SP_IN + 0.02, 0.8)
ostinato(SP_REV, FINAL - 0.02, 0.8)
pads(VS, FINAL, 0.6, 0.5)

# --- ACT 6: one name at a time — every name is a sword stroke
for k, (tb, tr) in enumerate(ROWS):
    for side, t in (("b", tb), ("r", tr)):
        pan = -0.55 if side == "b" else 0.55
        d = (-0.95, -0.2) if side == "b" else (0.95, 0.2)
        add("fx", t - 0.27, whoosh(0.3, 0.85, 700, 7500, *d), gain=0.75)
        add("fx", t, sword(1.3, 2300 + 90 * k + (0 if side == "b" else 160)), pan=pan, gain=0.62)
        add("impact", t, impact(0.45, 1.2), pan=pan * 0.4, gain=0.42)
        add("drums", t, taiko(56 + 5 * k + (0 if side == "b" else 3), 0.35, 1.2, 1.2), pan=pan * 0.6, gain=0.75)
        if not (side == "b" and k == 4):
            typing(t + 0.1, 0.044, 7, 0.07, (3600, 3200), pan)
# the 5th blue slot: someone special
add("fx", SP_IN + 0.02, glitch(0.5), pan=-0.5, gain=0.45)
add("drums", SP_IN + 0.08, heartbeat(0.9), gain=0.9)
add("drums", SP_IN + 0.08 + 0.36, heartbeat(0.9), gain=0.75)
add("swell", SP_IN + 0.05, riser(SP_REV - SP_IN - 0.05, 800, 10000, 62, 86), gain=0.35)
add("swell", SP_REV - 0.35, reverse_swell(0.35), gain=0.5)
add("impact", SP_REV, impact(1.0, 2.2), pan=-0.3, gain=0.85)
add("fx", SP_REV, shimmer(1.2, 86), pan=-0.4, gain=0.35)
add("fx", SP_REV + 0.02, bell(86, 2.4), pan=-0.4, gain=0.3)
add("fx", SP_REV + 0.08, glitch(0.35), pan=-0.5, gain=0.3)
add("choir", SP_REV, choir_chord([62, 69, 74, 77], 1.6, 0.05, 1.0), gain=0.45)
# all ten in
add("impact", DONE, impact(1.4, 2.6), gain=1.0)
add("impact", DONE, braam(26, 2.4, 1.0, 0.7), gain=0.7)
add("fx", DONE, sword(1.6, 2000, 1.2), pan=-0.3, gain=0.4)
add("fx", DONE + 0.03, sword(1.6, 2650, 1.2), pan=0.3, gain=0.4)

# --- ACT 7: lanes, info bar, footer
for i, tl in enumerate(cues["lanes"]):
    add("fx", tl, ping((74, 77, 79, 81, 84)[i]), pan=-0.6 + 0.2 * i, gain=0.3)
    add("drums", tl, taiko(80 + i * 6, 0.25, 0.9, 1.2), pan=-0.6 + 0.2 * i, gain=0.5)
add("fx", cues["bar"] - 0.25, whoosh(0.35, 0.75, 300, 4000, -0.8, 0.8), gain=0.5)
add("impact", cues["bar"], impact(0.8, 1.8), gain=0.6)
for i, ti in enumerate(cues["items"]):
    add("fx", ti, ping((81, 84, 86)[i], 0.8), pan=-0.5 + 0.5 * i, gain=0.2)
    add("drums", ti, taiko(70 + i * 7, 0.3, 1.0, 1.1), pan=-0.5 + 0.5 * i, gain=0.45)
    typing(ti + 0.05, 0.06, 8, 0.08, (3400, 3000), -0.5 + 0.5 * i)
typing(cues["footer"], 0.04, 16, 0.07, (3600, 3200))
add("fx", cues["footer"] + 0.1, shimmer(1.0, 81), gain=0.15)
add("swell", FINAL - 1.0, riser(1.0, 400, 10000, 50, 86), gain=0.55)
add("swell", FINAL - 0.6, reverse_swell(0.6), gain=0.5)

# --- ACT 8: the full poster
add("impact", FINAL, impact(1.8, 2.0), gain=1.15)
add("impact", FINAL, braam(26, 2.0, 1.0, 1.0), gain=0.85)
add("impact", FINAL, thunder(2.0), gain=0.45)
add("fx", FINAL, sword(1.8, 2100, 1.0), gain=0.3)
add("brass", FINAL, brass_chord([38, 45, 50, 57, 62], DUR - FINAL, 0.02, 1.4), gain=0.7)
add("choir", FINAL, choir_chord([62, 65, 69, 74], DUR - FINAL, 0.05, 1.5), gain=0.55)
add("drums", FINAL, taiko(48, 0.9, 2.0, 1.2), gain=1.0)

# ---------------------------------------------------------------- mix
t_all = np.arange(N) / SR
# sidechain: beds duck under hits
hits = [s0, cues["mlbb"], DROP, BL["emblem"], RD["emblem"], VS, SP_REV, DONE, FINAL] + [t for r in ROWS for t in r]
duck = np.ones(N)
for h in hits:
    m = t_all >= h
    duck[m] *= 1 - (0.25 if h in [t for r in ROWS for t in r] else 0.45) * np.exp(-(t_all[m] - h) / 0.28)

GAINS = {"drums": 0.31, "impact": 0.51, "fx": 1.2, "strings": 0.66, "brass": 1.8,
         "choir": 1.5, "bass": 0.63, "swell": 1.3, "tick": 1.6}
SENDS = {"drums": 0.22, "impact": 0.3, "fx": 0.25, "strings": 0.18, "brass": 0.25,
         "choir": 0.45, "bass": 0.0, "swell": 0.15, "tick": 0.3}


def make_ir(rt60=2.2, length=2.6):
    t = tt(length)
    n = len(t)
    ir = np.zeros((2, n))
    for ch in (0, 1):
        x = noise(n) * np.exp(-t * 6.9 / rt60)
        x = lp(x, 5200) * 0.6 + lp(x, 1800) * 0.4 * (1 - np.exp(-t / 0.3))
        x[: int(0.018 * SR)] = 0
        ir[ch] = x
    return ir / np.sqrt((ir ** 2).sum() / 2)


IR = make_ir()
dry = np.zeros((2, N))
wet_in = np.zeros((2, N))
for k, b in BUS.items():
    g = GAINS[k]
    sig = b * g
    if k in ("strings", "brass", "choir", "bass"):
        sig = sig * duck
    dry += sig
    wet_in += sig * SENDS[k]
wet = np.vstack([signal.fftconvolve(wet_in[c], IR[c])[:N] for c in (0, 1)]) * 0.55
mix = dry + wet

# dramatic gap before VS: everything but the swell drops out
g = np.ones(N)
gm = (t_all >= GAP0) & (t_all < VS)
g[gm] = np.maximum(0.03, np.exp(-(t_all[gm] - GAP0) / 0.05))
# short breath before the final hit so the poster lands harder
gm = (t_all >= FINAL - 0.28) & (t_all < FINAL)
g[gm] = np.maximum(0.2, np.exp(-(t_all[gm] - FINAL + 0.28) / 0.06))
swell_wet = BUS["swell"] * GAINS["swell"]
mix = mix * g + swell_wet * (1 - g)

# glue: RMS compressor + soft clip
mono = np.abs(mix).max(axis=0)
envl = signal.lfilter([1 - np.exp(-1 / (0.12 * SR))], [1, -np.exp(-1 / (0.12 * SR))], mono ** 2) ** 0.5
thr = np.percentile(envl, 70)
gain = np.minimum(1.0, (thr / np.maximum(envl, 1e-9)) ** 0.4)
mix = mix * gain
mix = mix / np.max(np.abs(mix)) * 1.4
mix = np.tanh(mix) / np.tanh(1.4)
mix = hp(mix, 28)
# tail fade to silence in the last 0.35 s
fade = np.clip((DUR - t_all) / 0.35, 0, 1)
mix *= fade
mix = mix / np.max(np.abs(mix)) * 0.93

import soundfile as sf  # noqa: E402
sf.write(OUT, mix.T.astype(np.float32), SR, subtype="PCM_24")
rms = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-12)
print("wrote", OUT, f"{DUR}s", "rms dBFS", round(rms(mix), 1))
for k, b in BUS.items():
    print(f"  {k:8s} peak {np.abs(b).max():6.2f} rms {rms(b * GAINS[k]):6.1f} dB")
