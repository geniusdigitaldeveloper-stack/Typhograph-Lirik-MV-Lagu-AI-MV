#!/usr/bin/env python3
"""Merge forced-alignment words with the exact lyrics into timing.json + a review table.

Usage: python3 build_timing.py lirik.txt fa_words.json vocals16k.wav out_dir [L28=246.0 ...] [21-24="Verse 3" ...]

- Text comes only from lirik.txt (never from ASR), so the lyrics stay exactly as given.
- Times come from force_align.py (MMS CTC on the Demucs vocal stem). In checks on this song the
  forced times sat on the vocal-energy onsets, while Whisper's word times drifted up to 2-3 s
  inside held notes, so Whisper is only used to find *what* is sung (repeats, ad-libs).
- A word is flagged SEMAK when its CTC score is low AND no vocal onset sits near its start, or
  when a line's first word has no onset nearby (the line start itself is uncertain).
- Lnn=t keeps a line's sung end at t (a held last note the CTC end cuts short; check by ear).
- a-b=Name sets the section of lines a..b (1-based) when the lyric sheet leaves it open, e.g. an
  untitled stanza after (Chorus) that is sung on the verse melody: 21-24="Verse 3". Only the
  section label / kind change; the lyric text stays exactly as given.
"""
import json, re, sys
import numpy as np
import soundfile as sf
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from lyrics_lib import parse_lyrics  # noqa: E402

LOW_SCORE = 0.45


def ts(t):
    return f"{int(t // 60)}:{t % 60:05.2f}"


def envelope(path):
    y, sr = sf.read(path, dtype="float32")
    h = sr // 100
    n = len(y) // h
    db = 20 * np.log10(np.sqrt((y[: n * h].reshape(n, h) ** 2).mean(1)) + 1e-9)
    return np.convolve(db, np.ones(3) / 3, mode="same")


def has_onset(db, t, before=0.25, after=0.12, rise=5.0):
    i0, i1 = max(0, int((t - before) * 100)), int((t + after) * 100)
    if i1 <= i0:
        return False
    k = i0 + int(np.argmin(db[i0:i1]))
    return db[k: k + 25].max() - db[k] >= rise


def main(argv):
    lyr, fa_path, wav, out_dir = argv[:4]
    holds = {int(a[1:].split("=")[0]): float(a.split("=")[1]) for a in argv[4:] if a.startswith("L")}
    lines = parse_lyrics(lyr)
    for a in argv[4:]:
        m = re.fullmatch(r"(\d+)-(\d+)=(.+)", a)
        if not m:
            continue
        name = m.group(3).strip()
        low = name.lower()
        kind = "chorus" if re.match(r"^(final )?chorus", low) else ("pre" if "pre" in low else "verse")
        for i in range(int(m.group(1)) - 1, int(m.group(2))):
            lines[i]["section"], lines[i]["kind"] = name, kind
    fa = {ln["line"]: ln["words"] for ln in json.load(open(fa_path))}
    db = envelope(wav)
    out = []
    for i, ln in enumerate(lines, 1):
        words = [{"text": t} for t in ln["text"].split()]
        faw = fa.get(i)
        if not faw or len(faw) != len(words):
            raise SystemExit(f"line {i}: forced alignment missing or word count differs")
        flags = []
        for j, (w, f) in enumerate(zip(words, faw)):
            w["start"], w["end"], w["score"] = f["s"], f["e"], f["score"]
            onset = has_onset(db, f["s"])
            if j == 0 and not onset:
                flags.append(f"mula baris tiada onset vokal jelas ({ts(f['s'])})")
            elif f["score"] < LOW_SCORE and not onset:
                flags.append(f"'{w['text']}' skor {f['score']:.2f}, tiada onset jelas")
            elif f["score"] < LOW_SCORE:
                flags.append(f"'{w['text']}' skor rendah {f['score']:.2f} (ada onset, dengar sekali)")
        start, end = words[0]["start"], words[-1]["end"]
        if i in holds:
            end = holds[i]
            flags.append(f"nota akhir dipegang hingga {ts(end)} (anggaran dari tenaga vokal)")
        conf = "OK" if not flags else ("SEMAK" if any("onset" in f for f in flags) else "INFO")
        out.append({"id": f"L{i:02d}", "section": ln["section"], "kind": ln["kind"], "text": ln["text"],
                    "start": round(start, 3), "end": round(end, 3), "words": words,
                    "confidence": conf, "flags": flags})
    json.dump({"source": "MMS forced alignment (torchaudio MMS_FA) on Demucs htdemucs vocal stem",
               "lines": out}, open(f"{out_dir}/timing.json", "w"), ensure_ascii=False, indent=1)
    md = ["| # | Bahagian | Mula | Tamat nyanyi | Lirik | Status | Catatan |", "|---|---|---|---|---|---|---|"]
    for ln in out:
        st = "OK" if ln["confidence"] == "OK" else f"**{ln['confidence']}**"
        md.append(f"| {ln['id']} | {ln['section']} | {ts(ln['start'])} | {ts(ln['end'])} | {ln['text']} | {st} | {'; '.join(ln['flags'])} |")
    open(f"{out_dir}/SEMAK-TIMING.md", "w").write("\n".join(md) + "\n")
    print("\n".join(md))


if __name__ == "__main__":
    main(sys.argv[1:])
