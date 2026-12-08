#!/usr/bin/env python3
"""Split a song into vocal / instrumental stems with Demucs htdemucs (CPU).

Usage: python3 -I separate_vocals.py song44.wav vocals.wav inst.wav   (input: 44.1 kHz WAV)
"""
import sys
import numpy as np
import soundfile as sf
import torch
from demucs.pretrained import get_model
from demucs.apply import apply_model
src, out_voc, out_inst = sys.argv[1], sys.argv[2], sys.argv[3]
wav, sr = sf.read(src, dtype='float32', always_2d=True)  # (n, ch)
model = get_model('htdemucs'); model.eval()
assert sr == model.samplerate, (sr, model.samplerate)
x = torch.from_numpy(wav.T.copy())
ref = x.mean(0); x = (x - ref.mean()) / ref.std()
torch.set_num_threads(4)
with torch.no_grad():
    srcs = apply_model(model, x[None], device='cpu', split=True, overlap=0.25, progress=False)[0]
srcs = srcs * ref.std() + ref.mean()
names = model.sources
voc = srcs[names.index('vocals')].numpy().T
inst = sum(srcs[i] for i,n in enumerate(names) if n != 'vocals').numpy().T
sf.write(out_voc, voc, sr); sf.write(out_inst, inst, sr)
print('done', names)
