"""Ujian penuh dengan enjin sebenar dan GitHub tiruan:  python studio/ujian/asap.py [gaya ...]

Lagu sintetik (suara espeak-ng + dram) dijadikan MV: preview, kemudian video 1080p. Perlu semua keperluan studio dan espeak-ng.
"""
import json
import math
import os
import random
import struct
import subprocess
import sys
import tempfile
import time
import wave
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parent.parent)]
from github_tiruan import REPO, Tiruan  # noqa: E402

import awan  # noqa: E402

LIRIK = """[Verse 1]
Di sebalik jutaan wajah
Allah menemukan hikmah
Langkah kita terus berjalan
Mencari cahaya di hadapan

[Chorus]
Anugerah hati bukan mimpi
Ia hadir membawa erti
Terima kasih atas kasih
Engkau tetap di sisi
"""


def lagu(ke, sr=44100, dur=46):
    buf, t = [0.0] * (sr * dur), 8.0
    for i, b in enumerate(x for x in LIRIK.split("\n") if x and not x.startswith("[")):
        f = ke.with_suffix(".b.wav")
        subprocess.run(["espeak-ng", "-v", "ms", "-s", "115", "-p", str(45 + i % 3 * 8), "-w", str(f), b], check=True)
        with wave.open(str(f)) as w:
            r, d = w.getframerate(), struct.unpack(f"<{w.getnframes()}h", w.readframes(w.getnframes()))
        f.unlink()
        n, o = int(len(d) * sr / r), int(t * sr)
        for k in range(min(n, len(buf) - o)):
            buf[o + k] += d[int(k * r / sr)] / 32768 * 0.7
        t += n / sr + (2.5 if i == 3 else 0.6)
    for q in range(int(dur / 0.6)):  # 100 BPM: kick setiap beat, snare selang satu
        o = int(q * 0.6 * sr)
        for k in range(min(int(.18 * sr), len(buf) - o)):
            s = k / sr
            buf[o + k] += .35 * math.sin(2 * math.pi * (50 + 70 * math.exp(-s * 30)) * s) * math.exp(-s * 14)
            if q % 2 and s < .08:
                buf[o + k] += .12 * random.uniform(-1, 1) * math.exp(-s * 40)
    with wave.open(str(ke), "w") as w:
        w.setparams((1, 2, sr, 0, "NONE", ""))
        w.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, x)) * 30000)) for x in buf))


def main(gaya):
    s = Tiruan()
    env = {**os.environ, "GITHUB_REPOSITORY": REPO, "GITHUB_API_URL": s.url, "GITHUB_TOKEN": "token-uji", "GITHUB_RUN_ID": "1",
           "NO_PROXY": "127.0.0.1", "no_proxy": "127.0.0.1"}
    os.environ.update(env)
    gh = awan.GitHub()
    s.ref["heads/studio-data"] = s.simpan({"tree": s.simpan({}), "parents": [], "message": "mula"})
    from app import saluran as S
    with tempfile.TemporaryDirectory() as d:
        lagu(Path(d) / "a.wav")
        bunyi = (Path(d) / "a.wav").read_bytes()

    def jalan(jid, op):
        rel = gh.keluaran(jid)
        gh.terbit(rel, {**awan.baca_badan(rel["body"]), "status": "beratur", "permintaan": op})
        with tempfile.TemporaryDirectory() as d:  # setiap larian bermula dengan cakera kosong, seperti GitHub Actions
            t = time.time()
            subprocess.run([sys.executable, "-X", "utf8", str(Path(awan.__file__)), "jalan", jid], env={**env, "STUDIO_DATA": d}, check=True)
        p = awan.baca_badan(gh.keluaran(jid)["body"])
        print(f"== {jid}: {p['status']} dalam {time.time() - t:.0f}s, ralat={p['ralat']}, tempoh={[(x['id'], x['tempoh']) for x in p['langkah_senarai'] if x['tempoh']]}", flush=True)
        return p

    for n, g in enumerate(gaya):
        jid = f"asap-{g}-{n:06x}"
        gh.minta("POST", "/releases", {"tag_name": f"mv-{jid}", "name": g, "body": awan.tulis_badan(
            {"id": jid, "tajuk": "Lagu Ujian", "gaya_nama": g, "status": "sedia", "pautan": {}, "langkah_senarai": [{"id": k, "nama": x, "siap": False} for k, x in S.LANGKAH]})})
        data = {"gaya": g, "format": "youtube", "kualiti": "1080p", "pilihan": {}}
        if n == 0:
            asal = jid
            gh.komit({f"lagu/{jid}/lagu-asal.wav": bunyi}, "lagu")
            op = {"op": "cipta", "data": {**data, "tajuk": "Lagu Ujian", "lirik": LIRIK, "auto": False, "bahasa": "ms"}}
        else:
            op = {"op": "salin", "asal": asal, "data": data}
        p = jalan(jid, [op, {"op": "semula"}])
        assert p["status"] == "tunggu_semakan" and p["pautan"]["preview"] in s.fail(), p["ralat"]
        assert [x["teks"] for x in p["timing"]] == [x for x in LIRIK.split("\n") if x and not x.startswith("[")]
        p = jalan(jid, [{"op": "lulus"}])
        assert p["status"] == "siap" and p["video"]["saiz"] == "1920x1080" and abs(p["video"]["durasi"] - 46) < 0.4, p["ralat"]
        print(json.dumps(p["video"]), flush=True)


if __name__ == "__main__":
    main(sys.argv[1:] or ["tipografi"])
