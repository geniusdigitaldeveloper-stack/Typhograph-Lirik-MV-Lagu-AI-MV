#!/usr/bin/env python3
"""CTC forced alignment of the exact lyrics against the vocal stem (torchaudio MMS_FA).

Whisper is good at telling *what* is sung but drifts on *when* in sung vowels; MMS forced
alignment pins every given word to the audio. Long songs are aligned in chunks: each chunk is
an audio window plus the lyric line range sung inside it (find them from a Whisper pass).

Usage:
  python3 -I force_align.py vocals16k.wav lirik.txt chunks.json out_words.json
chunks.json: [{"from": 22.0, "to": 104.0, "lines": [1, 12]}, ...]   (1-based, inclusive)
out_words.json: [{"line": 1, "words": [{"w": "Pertama", "s": 24.81, "e": 25.40, "score": 0.83}, ...]}, ...]
"""
import json, re, sys, unicodedata
import numpy as np
import soundfile as sf
import torch
import torchaudio

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from lyrics_lib import parse_lyrics  # noqa: E402


def norm(w):
    w = unicodedata.normalize("NFKD", w.lower())
    return "".join(c for c in w if "a" <= c <= "z" or c == "'")


def main(wav_path, lyr_path, chunks_path, out_path):
    lines = parse_lyrics(lyr_path)
    chunks = json.load(open(chunks_path))
    y, sr = sf.read(wav_path, dtype="float32")
    assert sr == 16000 and y.ndim == 1
    bundle = torchaudio.pipelines.MMS_FA
    model = bundle.get_model(with_star=False)
    tok = bundle.get_tokenizer()
    aligner = bundle.get_aligner()
    torch.set_num_threads(4)
    out = []
    for ch in chunks:
        a, b = int(ch["from"] * sr), int(ch["to"] * sr)
        lo, hi = ch["lines"]
        seg = torch.from_numpy(y[a:b].copy())[None]
        with torch.inference_mode():
            em, _ = model(seg)
            em = torch.log_softmax(em, dim=-1)
        words, owner = [], []
        for li in range(lo - 1, hi):
            for w in lines[li]["text"].split():
                n = norm(w)
                if n:
                    words.append(n)
                    owner.append((li, w))
        spans = aligner(em[0], tok(words))
        fps = seg.size(1) / em.size(1) / sr
        cur = None
        for (li, w), sp in zip(owner, spans):
            if cur is None or cur["line"] != li + 1:
                cur = {"line": li + 1, "words": []}
                out.append(cur)
            s = ch["from"] + sp[0].start * fps
            e = ch["from"] + sp[-1].end * fps
            score = float(np.mean([t.score for t in sp]))
            cur["words"].append({"w": w, "s": round(s, 3), "e": round(e, 3), "score": round(score, 3)})
        print(f"chunk {ch['from']}-{ch['to']}: lines {lo}-{hi} aligned", flush=True)
    json.dump(out, open(out_path, "w"), ensure_ascii=False, indent=1)
    for ln in out:
        ws = ln["words"]
        print(f"L{ln['line']:02d} {ws[0]['s']:7.2f}-{ws[-1]['e']:7.2f} "
              + " ".join(f"{w['w']}@{w['s']:.2f}({w['score']:.2f})" for w in ws))


if __name__ == "__main__":
    main(*sys.argv[1:5])
