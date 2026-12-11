#!/usr/bin/env python3
"""Real audio spectrum for the Audio Spectrum look (FFT of the original song, one row per video frame).

Usage: python3 -I make_spectrum.py song.wav out.js [--fps 50] [--bands 96] [--fmin 32] [--fmax 12000]

Writes `window.SPECTRUM = {fps, bands, frames, data: "<base64 uint8>", bass: "<base64 uint8>"}`:
- data: frames x bands, 0..255, log-frequency bands (bass on the left), dB scaled per song,
  fast attack / slower release per band and a light smoothing across bands so the bars read as a
  smooth wave (like the reference), still driven only by the music.
- bass: frames, 0..255, the 35-140 Hz energy (kick pulse), attack 1 frame, release ~0.12 s.
A script file (not JSON) so the composition loads it with a plain <script> tag before the timeline.
"""
import argparse, base64, json
import numpy as np
import soundfile as sf

ap = argparse.ArgumentParser()
ap.add_argument("wav")
ap.add_argument("out")
ap.add_argument("--fps", type=float, default=50)
ap.add_argument("--bands", type=int, default=96)
ap.add_argument("--fmin", type=float, default=32)
ap.add_argument("--fmax", type=float, default=12000)
a = ap.parse_args()

y, sr = sf.read(a.wav, dtype="float32")
if y.ndim > 1:
    y = y.mean(1)
hop = sr / a.fps
nfft = 4096
win = np.hanning(nfft).astype(np.float32)
frames = int(np.floor(len(y) / hop)) + 1
pad = np.concatenate([np.zeros(nfft // 2, np.float32), y, np.zeros(nfft, np.float32)])
freqs = np.fft.rfftfreq(nfft, 1 / sr)
edges = np.geomspace(a.fmin, a.fmax, a.bands + 1)
# each band = mean power of its FFT bins (at least the nearest bin for narrow low bands)
idx = [np.where((freqs >= lo) & (freqs < hi))[0] for lo, hi in zip(edges[:-1], edges[1:])]
idx = [ix if len(ix) else np.array([int(np.argmin(np.abs(freqs - (lo * hi) ** 0.5)))]) for ix, (lo, hi) in zip(idx, zip(edges[:-1], edges[1:]))]
bass_ix = np.where((freqs >= 35) & (freqs < 140))[0]

spec = np.zeros((frames, a.bands), np.float32)
bass = np.zeros(frames, np.float32)
for f in range(frames):
    c = int(round(f * hop))
    seg = pad[c: c + nfft]
    if len(seg) < nfft:
        seg = np.pad(seg, (0, nfft - len(seg)))
    p = np.abs(np.fft.rfft(seg * win)) ** 2
    spec[f] = [p[ix].mean() for ix in idx]
    bass[f] = p[bass_ix].mean()

db = 10 * np.log10(spec + 1e-12)
# tilt: music has far more energy low; lift highs ~3 dB/octave so the right side still moves
oct_ = np.log2(np.sqrt(edges[:-1] * edges[1:]) / a.fmin)
db += 3.0 * oct_
hi, lo = np.percentile(db, 99.5), np.percentile(db, 40)
v = np.clip((db - lo) / (hi - lo), 0, 1) ** 1.35

# temporal: attack fast, release ~0.18 s
rel = np.exp(-1 / (0.18 * a.fps))
out = np.zeros_like(v)
cur = np.zeros(a.bands, np.float32)
for f in range(frames):
    cur = np.maximum(v[f], cur * rel + v[f] * (1 - rel))
    out[f] = cur
# spatial smoothing across bands (gaussian, sigma 1.6 bands) → smooth wave silhouette
k = np.exp(-0.5 * (np.arange(-5, 6) / 1.6) ** 2)
k /= k.sum()
out = np.apply_along_axis(lambda r: np.convolve(np.pad(r, 5, mode="edge"), k, mode="valid"), 1, out)

bdb = 10 * np.log10(bass + 1e-12)
bhi, blo = np.percentile(bdb, 99.5), np.percentile(bdb, 30)
bv = np.clip((bdb - blo) / (bhi - blo), 0, 1) ** 1.6
brel = np.exp(-1 / (0.12 * a.fps))
bo = np.zeros_like(bv)
c = 0.0
for f in range(frames):
    c = max(bv[f], c * brel)
    bo[f] = c

q = np.clip(out * 255 + 0.5, 0, 255).astype(np.uint8)
qb = np.clip(bo * 255 + 0.5, 0, 255).astype(np.uint8)
meta = {"fps": a.fps, "bands": a.bands, "frames": frames,
        "data": base64.b64encode(q.tobytes()).decode(), "bass": base64.b64encode(qb.tobytes()).decode()}
with open(a.out, "w") as fh:
    fh.write("window.SPECTRUM=" + json.dumps(meta, separators=(",", ":")) + ";\n")
print(f"{frames} frames x {a.bands} bands @ {a.fps} fps, mean {out.mean():.2f}, bass mean {bo.mean():.2f}")
