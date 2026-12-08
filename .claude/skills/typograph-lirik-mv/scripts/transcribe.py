#!/usr/bin/env python3
"""Word-level transcription of a vocal stem with faster-whisper.

Usage: python3 -I transcribe.py vocals16k.wav out.json [--model large-v3] [--lang ms] [--prompt "..."] [--vad]
The audio must be mono 16 kHz WAV (ffmpeg -i vocals.wav -ac 1 -ar 16000 vocals16k.wav).
"""
import argparse, json, time
import soundfile as sf
from faster_whisper import WhisperModel

ap = argparse.ArgumentParser()
ap.add_argument("audio")
ap.add_argument("out")
ap.add_argument("--model", default="large-v3")
ap.add_argument("--lang", default="ms")
ap.add_argument("--prompt", default=None)
ap.add_argument("--vad", action="store_true")
a = ap.parse_args()

t0 = time.time()
wav, sr = sf.read(a.audio, dtype="float32")
assert sr == 16000 and wav.ndim == 1, "need mono 16 kHz"
m = WhisperModel(a.model, device="cpu", compute_type="int8", cpu_threads=4)
segs, _ = m.transcribe(wav, language=a.lang, word_timestamps=True, vad_filter=a.vad, beam_size=5,
                       initial_prompt=a.prompt, condition_on_previous_text=False)
res = []
for s in segs:
    res.append({"start": s.start, "end": s.end, "text": s.text,
                "words": [{"w": w.word, "s": w.start, "e": w.end, "p": w.probability} for w in (s.words or [])]})
    print(f"[{s.start:7.2f} -> {s.end:7.2f}] {s.text}", flush=True)
json.dump(res, open(a.out, "w"), ensure_ascii=False, indent=1)
print(f"done in {time.time() - t0:.0f}s")
