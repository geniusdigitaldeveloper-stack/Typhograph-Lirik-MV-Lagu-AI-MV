#!/usr/bin/env python3
"""Which stanzas share a melody? Helps label stanzas the lyric sheet leaves open.

A lyric sheet often heads only the first stanza of a part, e.g. "(Chorus)" followed by three more
untitled stanzas; lyrics_lib then calls all of them Chorus, and every one would get concert
lighting. This compares the sung pitch contour of each stanza with every other one (librosa pyin on
the vocal stem, 60 points per line, median semitone gap line by line) and prints the matrix: a
small gap (about 2.5 semitones or less) means the same melody. Then set the section with
build_timing.py "a-b=Verse 3".

Usage: python3 -I compare_stanzas.py lirik.txt fa_words.json vocals.wav [inst.wav]
"""
import json
import sys

import librosa
import numpy as np
import soundfile as sf

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from lyrics_lib import parse_lyrics  # noqa: E402

lyr, fa_path, voc = sys.argv[1:4]
inst_path = sys.argv[4] if len(sys.argv) > 4 else None

# stanzas = runs of lines separated by blank lines in lirik.txt (section headers count as breaks)
stanzas, cur, n = [], [], 0
for raw in open(lyr, encoding="utf-8").read().split("\n"):
    t = raw.strip()
    if not t or (t.startswith("(") and t.endswith(")")):
        if cur:
            stanzas.append(cur)
        cur = []
        continue
    n += 1
    cur.append(n)
if cur:
    stanzas.append(cur)
lines = parse_lyrics(lyr)

y, sr = sf.read(voc, dtype="float32")
y = y.mean(1) if y.ndim > 1 else y
y = librosa.resample(y, orig_sr=sr, target_sr=16000)
sr = 16000
span = {d["line"]: (d["words"][0]["s"], d["words"][-1]["e"]) for d in json.load(open(fa_path))}
cont = {}
for i, (a, b) in span.items():
    f0, _, _ = librosa.pyin(y[int(a * sr):int((b + 0.6) * sr)], fmin=80, fmax=700, sr=sr, frame_length=1024, hop_length=160)
    m = librosa.hz_to_midi(f0)
    ok = ~np.isnan(m)
    t = np.linspace(0, 1, len(m))
    cont[i] = np.interp(np.linspace(0, 1, 60), t[ok], m[ok]) if ok.sum() > 5 else np.full(60, np.nan)


def gap(sa, sb):
    return float(np.mean([np.nanmedian(np.abs(cont[x] - cont[z])) for x, z in zip(sa, sb)]))


names = [f"L{s[0]}" for s in stanzas]
print("median semitone gap between stanzas (line by line); small = same melody")
print("        " + " ".join(f"{nm:>6}" for nm in names))
for nm, sa in zip(names, stanzas):
    print(f"{nm:>6}  " + " ".join(f"{gap(sa, sb):6.1f}" for sb in stanzas))
print()
for nm, sa in zip(names, stanzas):
    pitch = np.nanmean([np.nanmean(cont[i]) for i in sa])
    extra = ""
    if inst_path:
        w, isr = sf.read(inst_path, dtype="float32")
        w = w.mean(1) if w.ndim > 1 else w
        seg = w[int(span[sa[0]][0] * isr):int(span[sa[-1]][1] * isr)]
        extra = f"  band {20 * np.log10(np.sqrt((seg ** 2).mean()) + 1e-9):6.1f} dB"
    print(f"{nm:>6} {lines[sa[0] - 1]['section']:<14} mean pitch {pitch:5.1f}{extra}  {lines[sa[0] - 1]['text']}")
