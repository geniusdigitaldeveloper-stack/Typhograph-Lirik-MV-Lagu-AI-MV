#!/usr/bin/env python3
"""Measure how hard the music hits on every beat, for music-reactive chorus effects.

The beat grid from `hyperframes audio --only beats,downbeats` is regular; this script finds
(1) the grid's lag against the real drum onsets (the grid is usually a few tens of ms late) and
(2) a 0..1 strength for every eighth note (beats and the off-beats between them, since kicks
often land on the "and"): low band (kick, 35-150 Hz), high band (snare/hats,
3-10 kHz) and loudness. build_mv.mjs uses it to size camera shake, flashes and light pulses, so
loud kicks shake more and quiet beats barely move.

Usage: python3 -I detect_hits.py <audio.wav> <beats.json> <out hits.json>
       (instrumental stem from separate_vocals.py works best; the full mix also works)
"""
import json
import sys

import numpy as np
import soundfile as sf
import librosa

AUDIO, BEATS, OUT = sys.argv[1:4]
SR, HOP = 22050, 128

y, sr = sf.read(AUDIO, dtype="float32")
if y.ndim > 1:
    y = y.mean(1)
y = librosa.resample(y, orig_sr=sr, target_sr=SR)
S = np.abs(librosa.stft(y, n_fft=2048, hop_length=HOP))
f = librosa.fft_frequencies(sr=SR, n_fft=2048)
rms = librosa.feature.rms(y=y, frame_length=2048, hop_length=HOP)[0]


def flux(lo, hi):
    x = np.log1p(S[(f > lo) & (f < hi)].sum(0) * 50)
    return np.maximum(0, np.diff(x, prepend=x[0]))


low, high, full = flux(35, 150), flux(3000, 10000), flux(35, 10000)
B = json.load(open(BEATS))
beats = np.array(B["beats"], dtype=float)
down = set(np.round(B.get("downbeats", []), 3))


def at(env, ts, win=2):
    idx = np.clip(np.round(ts * SR / HOP).astype(int), 0, len(env) - 1)
    return np.maximum.reduce([env[np.clip(idx + k, 0, len(env) - 1)] for k in range(-win, win + 1)])


# 1) grid lag: the shift that puts the beats on the strongest onsets
lags = np.arange(-0.15, 0.1501, 0.005)
score = [at(full, beats + l, 1).mean() for l in lags]
lag = float(lags[int(np.argmax(score))])

# 2) eighth-note grid (beat, off-beat, beat, ...) with strengths normalised by the song's 98th percentile
ibi = np.diff(beats, append=beats[-1] + np.median(np.diff(beats)))
grid = np.ravel(np.column_stack([beats, beats + ibi / 2]))
kind = np.ravel(np.column_stack([[2 if round(float(b), 3) in down else 1 for b in beats], np.zeros(len(beats))]))
t = grid + lag
def norm(v):
    return np.clip(v / (np.percentile(v, 98) + 1e-9), 0, 1)

k = norm(at(low, t))
h = norm(at(high, t))
idx = np.clip(np.round(t * SR / HOP).astype(int), 0, len(rms) - 1)
span = int(0.2 * SR / HOP)
loud = np.array([rms[i:i + span].mean() for i in idx])
loud = norm(loud)

hits = [[round(float(tt), 3), round(float(a), 3), round(float(b), 3), round(float(c), 3), int(kk)]
        for tt, a, b, c, kk in zip(t, k, h, loud, kind)]
json.dump({"lag": round(lag, 3), "fields": ["t", "kick", "snare", "loud", "type: 2 downbeat, 1 beat, 0 off-beat"],
           "hits": hits},
          open(OUT, "w"), separators=(",", ":"))
print(f"lag {lag:+.3f} s, {len(hits)} eighth notes -> {OUT}")
