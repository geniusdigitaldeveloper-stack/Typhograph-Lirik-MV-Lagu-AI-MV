"""Saluran penuh: lagu + lirik + gaya → MV. Setiap langkah memanggil skrip skill yang sama seperti MV terdahulu."""
import json
import os
import re
import shutil
import signal
import subprocess
import sys
from difflib import SequenceMatcher
from pathlib import Path

from . import drive, gaya as G, ilustrasi, otak
from .tetapan import HYPERFRAMES, KERJA, SKRIP, WHISPER, baca_json, claude, tetapan, tulis_json

sys.path.insert(0, str(SKRIP))
from lyrics_lib import kind_of, parse_lyrics, section_label  # noqa: E402

WIN = os.name == "nt"
LANGKAH = [
    ("bahan", "Ambil lagu dan lirik"),
    ("vokal", "Asingkan suara penyanyi"),
    ("dengar", "Dengar apa yang dinyanyi"),
    ("rentak", "Kesan beat dan hentakan dram"),
    ("selaras", "Selaraskan lirik ikut vokal"),
    ("rancang", "Pilih keyword dan warna"),
    ("ilustrasi", "Sediakan ilustrasi"),
    ("bina", "Bina MV ikut gaya"),
    ("preview", "Render preview"),
    ("render", "Render video penuh"),
]
URUTAN = [k for k, _ in LANGKAH]


class RalatLangkah(Exception):
    """Ralat yang boleh ditunjuk terus kepada pengguna."""


class Dibatalkan(Exception):
    pass


def folder(j):
    return KERJA / j["id"]


# ---------- subproses ----------
class Pelari:
    """Jalankan arahan, simpan log, lapor kemajuan, dan boleh dihentikan."""

    def __init__(self, P, lapor):
        self.P, self.lapor, self.proses, self.henti = P, lapor, None, False

    def batal(self):
        self.henti = True
        p = self.proses
        if p and p.poll() is None:
            if WIN:
                subprocess.run(["taskkill", "/F", "/T", "/PID", str(p.pid)], capture_output=True)
            else:
                try:
                    os.killpg(p.pid, signal.SIGTERM)
                except ProcessLookupError:
                    pass

    def __call__(self, cmd, stdout=None, ok=(0,), cwd=None):
        if self.henti:
            raise Dibatalkan()
        env = {**os.environ, "HYPERFRAMES_NO_TELEMETRY": "1", "DO_NOT_TRACK": "1", "PYTHONUTF8": "1"}
        for k in ("ANTHROPIC_API_KEY", "ELEVENLABS_API_KEY", "CLAUDE_CODE_OAUTH_TOKEN"):  # subproses tidak perlukan kunci
            env.pop(k, None)
        cmd = [str(c) for c in cmd]
        ekor = []
        with open(self.P / "log.txt", "a", encoding="utf-8") as log:
            log.write(f"\n$ {' '.join(cmd)}\n")
            log.flush()
            out = open(stdout, "wb") if stdout else subprocess.PIPE
            try:
                self.proses = subprocess.Popen(
                    cmd, cwd=cwd or self.P, env=env, stdin=subprocess.DEVNULL, stdout=out,
                    stderr=subprocess.PIPE if stdout else subprocess.STDOUT,
                    **({"creationflags": subprocess.CREATE_NEW_PROCESS_GROUP} if WIN else {"start_new_session": True}))
                for raw in (self.proses.stderr if stdout else self.proses.stdout):
                    b = raw.decode("utf-8", "replace").rstrip()
                    m = re.search(r'@hf-progress (\{.*\})', b)
                    if m:
                        try:
                            self.lapor(json.loads(m.group(1)).get("pct"))
                        except ValueError:
                            pass
                        continue
                    if not b or "█" in b or "░" in b:
                        continue
                    log.write(b + "\n")
                    log.flush()
                    ekor = (ekor + [b])[-12:]
                kod = self.proses.wait()
            except FileNotFoundError as e:
                raise RalatLangkah(f"Program tidak dijumpai: {cmd[0]}. Semak pemasangan dalam README studio.") from e
            finally:
                if stdout:
                    out.close()
        if self.henti:
            raise Dibatalkan()
        if kod not in ok:
            raise RalatLangkah("Langkah gagal: " + (" | ".join(ekor[-4:])[-600:] or f"kod {kod}"))
        return kod


def py(skrip, *arg):
    # as_posix: skrip skill mencari foldernya melalui "/", juga pada Windows
    return [sys.executable, "-I", "-X", "utf8", (SKRIP / skrip).as_posix(), *arg]


def hf(*arg):
    return [shutil.which("npx") or "npx", "--yes", HYPERFRAMES, *arg]


def ffmpeg(*arg):
    return [shutil.which("ffmpeg") or "ffmpeg", "-y", "-v", "error", *arg]


def probe(f):
    try:
        r = subprocess.run([shutil.which("ffprobe") or "ffprobe", "-v", "error", "-show_entries",
                            "format=duration:stream=codec_type,codec_name,width,height,avg_frame_rate", "-of", "json", str(f)],
                           capture_output=True, text=True, timeout=60)
    except FileNotFoundError as e:
        raise RalatLangkah("FFmpeg tidak dijumpai. Pasang FFmpeg dahulu.") from e
    d = json.loads(r.stdout or "{}")
    return float(d.get("format", {}).get("duration") or 0), d.get("streams", [])


# ---------- lirik ----------
def kemas_lirik(teks, tajuk=""):
    """Bersihkan ruang dan baris tajuk sahaja; ejaan dan tanda baca kekal tepat."""
    s = teks.replace("\r\n", "\n").replace("\r", "\n").replace("\u00a0", " ").replace("\u200b", "").replace("\ufeff", "")
    b = [x.strip() for x in s.split("\n")]
    while b and not b[0]:
        b.pop(0)
    while b and not b[-1]:
        b.pop()
    rata = lambda x: re.sub(r"\W+", "", re.sub(r"^(tajuk|title|lagu|lirik)\s*[:\-]?", "", x, flags=re.I)).lower()  # noqa: E731
    if tajuk and b and rata(b[0]) == rata(tajuk) and rata(tajuk) and len(b) > 1 and (not b[1] or section_label(b[1])):
        b = b[1:]
        while b and not b[0]:
            b.pop(0)
    # Dokumen Word / Google Doc selalu melangkau satu baris kosong antara setiap baris: rapatkan
    isi = [i for i, x in enumerate(b) if x]
    if len(isi) > 6 and all(q - p >= 2 for p, q in zip(isi, isi[1:])):
        rapat = [b[isi[0]]]
        for p, q in zip(isi, isi[1:]):
            rapat += ([""] if q - p > 2 else []) + [b[q]]
        b = rapat
    return "\n".join(b) + "\n"


def semak_lirik(teks):
    """Pulangkan senarai masalah (kosong = baik)."""
    tmp = _urai(teks)
    if len(tmp) < 2:
        return ["Lirik terlalu pendek. Tampal lirik penuh, satu baris satu ayat."]
    masalah = []
    for i, ln in enumerate(tmp, 1):
        if not any(_fa(w) for w in ln["text"].split()):
            masalah.append(f'Baris {i} "{ln["text"][:40]}" tiada huruf rumi. Tulis lirik Arab dalam ejaan rumi supaya boleh diselaraskan dengan vokal.')
        if len(ln["text"]) > 160:
            masalah.append(f"Baris {i} terlalu panjang ({len(ln['text'])} aksara). Pecahkan kepada beberapa baris.")
    if re.search(r"[<>]", teks):
        masalah.append("Lirik tidak boleh mengandungi simbol < atau >.")
    if len(tmp) > 200:
        masalah.append("Lirik melebihi 200 baris.")
    return masalah


def _urai(teks):
    import tempfile
    with tempfile.TemporaryDirectory() as d:
        f = Path(d) / "l.txt"
        f.write_text(teks, encoding="utf-8")
        return parse_lyrics(f)


def _fa(w):
    """Sama seperti norm() dalam force_align.py: huruf yang boleh diselaraskan."""
    import unicodedata
    w = unicodedata.normalize("NFKD", w.lower())
    return "".join(c for c in w if "a" <= c <= "z" or c == "'")


def info_baris(teks):
    """[{n, teks, bahagian, berlabel}]: berlabel = rangkap itu ada label sendiri dalam teks."""
    baris = _urai(teks)
    label, i, out = False, 0, []
    for raw in teks.split("\n"):
        t = raw.strip()
        if not t:
            label = False
        elif section_label(t):
            label = True
        else:
            out.append({"n": i + 1, "teks": t, "bahagian": baris[i]["section"], "berlabel": label})
            i += 1
    return out


# ---------- anggaran tetingkap (tanpa Claude) ----------
HALUSINASI = re.compile(r"terima kasih (kerana|karena) menonton|sari ?kata oleh|subtitle|jangan lupa (like|subscribe)|thanks? for watching", re.I)


def kawasan_vokal(wav):
    """[(mula, tamat)] bahagian stem vokal yang benar-benar bersuara."""
    import numpy as np
    import soundfile as sf
    y, sr = sf.read(wav, dtype="float32")
    h = sr // 20
    n = len(y) // h
    db = 20 * np.log10(np.sqrt((y[: n * h].reshape(n, h) ** 2).mean(1)) + 1e-9)
    had = max(float(np.percentile(db, 95)) - 26, -50)
    on = np.convolve(db > had, np.ones(5) / 5, mode="same") > 0.5
    out = []
    for i, v in enumerate(on):
        if v:
            if out and i / 20 - out[-1][1] < 0.8:
                out[-1][1] = (i + 1) / 20
            else:
                out.append([i / 20, (i + 1) / 20])
    return [(a, b) for a, b in out if b - a > 0.4]


def anggar(baris, dengar, durasi, vokal):
    """Padankan perkataan lirik dengan Whisper (DP), kemudian kumpulkan rangkap menjadi tetingkap ≤ ~80 s."""
    lw = [(i, _fa(w)) for i, ln in enumerate(baris) for w in ln["teks"].split() if _fa(w)]
    hw = [(_fa(w["w"]), w["s"], w["e"]) for s in dengar if not HALUSINASI.search(s["text"]) for w in s["words"] if _fa(w["w"])]
    n, m = len(lw), len(hw)
    cache = {}

    def sama(a, b):
        if a == b:
            return 1.0
        k = (a, b)
        if k not in cache:
            cache[k] = SequenceMatcher(None, a, b).ratio() if abs(len(a) - len(b)) <= 4 else 0.0
        return cache[k]

    D = [[0.0] * (m + 1) for _ in range(n + 1)]
    for i in range(n - 1, -1, -1):
        for k in range(m - 1, -1, -1):
            r = sama(lw[i][1], hw[k][0])
            D[i][k] = max(D[i + 1][k], D[i][k + 1], D[i + 1][k + 1] + (r if r >= 0.7 else -1))
    masa = {}
    i = k = 0
    while i < n and k < m:
        r = sama(lw[i][1], hw[k][0])
        if r >= 0.7 and abs(D[i][k] - (D[i + 1][k + 1] + r)) < 1e-9:
            masa.setdefault(lw[i][0], []).append((hw[k][1], hw[k][2]))
            i, k = i + 1, k + 1
        elif D[i + 1][k] >= D[i][k + 1]:
            i += 1
        else:
            k += 1
    kira = {}
    for a, _ in lw:
        kira[a] = kira.get(a, 0) + 1
    N = len(baris)
    st = [None] * N
    for li, v in masa.items():
        if len(v) >= max(1, 0.4 * kira[li]):
            st[li] = (v[0][0], v[-1][1])
    padan = sum(1 for x in st if x) / N
    v0 = vokal[0][0] if vokal else 0.0
    v1 = vokal[-1][1] if vokal else durasi
    # baris tanpa padanan: agih sama rata antara jiran yang diketahui, dalam julat vokal
    i = 0
    while i < N:
        if st[i]:
            i += 1
            continue
        q = i
        while q < N and not st[q]:
            q += 1
        a = st[i - 1][1] if i else min(v0, st[q][0] if q < N else v0)
        b = st[q][0] if q < N else max(v1, a + 3 * (q - i))
        b = min(max(b, a + 0.5), durasi)
        for r in range(i, q):
            st[r] = (a + (b - a) * (r - i) / (q - i), a + (b - a) * (r - i + 1) / (q - i))
        i = q
    kumpul = []
    for i, ln in enumerate(baris):
        baharu = not kumpul
        if i:
            tukar = ln["bahagian"] != baris[i - 1]["bahagian"] or st[i][0] - st[i - 1][1] > 4
            pjg = st[i][1] - st[kumpul[-1][0]][0]
            baharu = (tukar and pjg > 45) or pjg > 80 or st[i][0] - st[i - 1][1] > 10
        if baharu:
            kumpul.append([i, i])
        else:
            kumpul[-1][1] = i
    tet = []
    for g, (a, b) in enumerate(kumpul):
        dari = st[a][0] - 2.0
        if g:
            sblm = st[kumpul[g - 1][1]][1]
            dari = max(dari, min(sblm - 0.5, st[a][0] - 0.5))
        hingga = st[b][1] + 2.5
        if g + 1 < len(kumpul):
            hingga = min(hingga, max(st[b][1] + 0.6, st[kumpul[g + 1][0]][0] + 0.3))
        dari, hingga = max(0.0, dari), min(durasi, hingga)
        if tet:
            dari = max(dari, tet[-1]["dari"])
            hingga = max(hingga, tet[-1]["hingga"] + 0.1)
        tet.append({"dari": round(dari, 2), "hingga": round(min(durasi, hingga), 2), "baris_mula": a + 1, "baris_akhir": b + 1})
    return tet, padan


# ---------- langkah ----------
def bahan(j, P, lari, nota):
    for d in ("assets", "lyrics", "compositions", "renders", "kerja"):
        (P / d).mkdir(exist_ok=True)
    asal = next(iter(sorted(P.glob("lagu-asal.*"))), None)
    if asal is None:
        samb = Path(j["drive"]["lagu"]["laluan"]).suffix.lower()
        asal = P / f"lagu-asal{samb}"
        tmp = P / "muat-turun.tmp"
        try:
            drive.muat_lagu(j["drive"]["lagu"], tmp)
            tmp.replace(asal)
        finally:
            tmp.unlink(missing_ok=True)
    if not j.get("lirik"):
        if not (j.get("drive") or {}).get("lirik"):
            raise RalatLangkah("Tiada lirik. Tampal lirik, kemudian cuba semula.")
        j["lirik"] = kemas_lirik(drive.muat_lirik(j["drive"]["lirik"]), j["tajuk"])
    masalah = semak_lirik(j["lirik"])
    if masalah:
        raise RalatLangkah("Semak lirik: " + " ".join(masalah[:3]))
    dur, aliran = probe(asal)
    if not any(s.get("codec_type") == "audio" for s in aliran):
        raise RalatLangkah("Fail lagu tidak dapat dibaca sebagai audio.")
    if not 20 <= dur <= 900:
        raise RalatLangkah(f"Panjang lagu {dur:.0f} saat. Studio menerima lagu 20 saat hingga 15 minit.")
    for f in (P / "assets").glob("song.*"):
        f.unlink()
    if asal.suffix.lower() in (".mp3", ".wav", ".m4a"):
        audio = P / f"assets/song{asal.suffix.lower()}"
        shutil.copyfile(asal, audio)  # lagu asal, tanpa encode semula
    else:
        audio = P / "assets/song.wav"
        lari(ffmpeg("-i", asal, "-vn", audio))
    j["audio"] = f"assets/{audio.name}"
    j["durasi"] = round(probe(audio)[0], 3)
    lari(ffmpeg("-i", audio, "-vn", "-ac", "2", "-ar", "44100", P / "kerja/song44.wav"))


def vokal(j, P, lari, nota):
    k = P / "kerja"
    lari(py("separate_vocals.py", k / "song44.wav", k / "vocals.wav", k / "inst.wav"))
    lari(ffmpeg("-i", k / "vocals.wav", "-ac", "1", "-ar", "16000", k / "vocals16k.wav"))


def dengar(j, P, lari, nota):
    k = P / "kerja"
    lari(py("transcribe.py", k / "vocals16k.wav", k / "whisper.json", "--model", WHISPER, "--lang", j.get("bahasa", "ms")))


def rentak(j, P, lari, nota):
    k = P / "kerja"
    lari(hf("audio", P / j["audio"], "--only", "bpm,beats,downbeats,sections", "--json"), stdout=k / "audio.json")
    d = json.loads((k / "audio.json").read_text(encoding="utf-8"))["items"][0]
    beats = (d.get("beats") or {}).get("times") or []
    down = (d.get("downbeats") or {}).get("times") or []
    bpm = (d.get("bpm") or {}).get("value")
    if len(beats) < 8:
        nota("Beat tidak dapat dikesan (lagu tanpa rentak jelas). Grid 90 BPM digunakan untuk pergerakan sahaja.")
        bpm, beats = 90, [round(0.005 + i * 60 / 90, 3) for i in range(int(j["durasi"] * 1.5))]
        down = beats[::4]
    down = down or beats[::4]
    tulis_json(P / "lyrics/beats.json", {
        "source": "npx hyperframes audio --only bpm,beats,downbeats,sections (signal)", "bpm": bpm, "beats": beats,
        "downbeats": down, "sections": (d.get("sections") or {}).get("spans") or [], "duration": j["durasi"]})
    lari(py("detect_hits.py", k / "inst.wav", P / "lyrics/beats.json", P / "lyrics/hits.json"))


def _lengkap_fa(P, baris):
    """Token tanpa huruf ("-", "2x") tidak diselaraskan: beri masa antara jirannya."""
    f = P / "lyrics/fa_words.json"
    fa = {x["line"]: x["words"] for x in baca_json(f)}
    for ln in baris:
        ws, k, out = fa[ln["n"]], 0, []
        for t in ln["teks"].split():
            if _fa(t):
                out.append(ws[k])
                k += 1
            else:
                out.append({"w": t, "s": None, "e": None, "score": 1.0})
        for i, w in enumerate(out):
            if w["s"] is None:
                a = out[i - 1]["e"] if i else None
                b = next((x["s"] for x in out[i + 1:] if x["s"] is not None), None)
                w["s"] = round(a if a is not None else max(0, b - 0.15), 3)
                w["e"] = round(max(w["s"], min(b, w["s"] + 0.15) if b is not None else w["s"] + 0.15), 3)
        fa[ln["n"]] = out
    tulis_json(f, [{"line": n, "words": fa[n]} for n in sorted(fa)])


def selaras(j, P, lari, nota):
    k = P / "kerja"
    teks = j["lirik"]
    (P / "lyrics/lirik.txt").write_text(teks, encoding="utf-8")
    baris, wh = info_baris(teks), baca_json(k / "whisper.json")
    tet, padan = anggar(baris, wh, j["durasi"], kawasan_vokal(k / "vocals16k.wav"))
    lebih, kunci = [], claude()
    if kunci:
        p = otak.pelan_timing(kunci, baris, wh, tet, j["durasi"])
        tet_c = [t.model_dump() for t in p.tetingkap]
        for c in p.catatan:
            nota(c)
        for b in p.bahagian:
            r = baris[max(0, b.baris_mula - 1):b.baris_akhir]
            if r and 1 <= b.baris_mula <= b.baris_akhir <= len(baris) and not any(x["berlabel"] for x in r):
                nama = re.sub(r"[^\w \-]", "", b.nama)[:30].strip()
                if nama and nama != r[0]["bahagian"]:
                    lebih.append(f"S{b.baris_mula}-{b.baris_akhir}={nama}")
                    nota(f"L{b.baris_mula:02d}-L{b.baris_akhir:02d} tiada label dalam lirik; dianggap {nama}.")
        calon = [tet_c, tet]
    else:
        calon = [tet]
        if padan < 0.5:
            nota("Banyak baris tidak dikenali semasa mendengar lagu. Semak jadual timing dengan teliti.")
    for c, t in enumerate(calon):
        tulis_json(P / "lyrics/chunks.json", [{"from": max(0, x["dari"]), "to": min(j["durasi"], x["hingga"]),
                                              "lines": [x["baris_mula"], x["baris_akhir"]]} for x in t])
        try:
            lari(py("force_align.py", k / "vocals16k.wav", P / "lyrics/lirik.txt", P / "lyrics/chunks.json", P / "lyrics/fa_words.json"))
            break
        except RalatLangkah:
            if c == len(calon) - 1:
                raise RalatLangkah("Lirik tidak dapat diselaraskan dengan vokal. Pastikan lirik sama dengan yang dinyanyi "
                                   "dalam lagu ini, termasuk susunan rangkap.") from None
    _lengkap_fa(P, baris)
    lari(py("build_timing.py", P / "lyrics/lirik.txt", P / "lyrics/fa_words.json", k / "vocals16k.wav", P / "lyrics", *lebih))
    shutil.move(P / "lyrics/timing.json", P / "lyrics/timing.asal.json")
    guna_ubah_timing(j, P)


def guna_ubah_timing(j, P):
    """timing.json = hasil selaras + pembetulan pengguna (j['ubah_timing'])."""
    d = baca_json(P / "lyrics/timing.asal.json")
    for ln in d["lines"]:
        u = (j.get("ubah_timing") or {}).get(ln["id"])
        if not u:
            continue
        if u.get("bahagian"):
            ln["section"], ln["kind"] = u["bahagian"], kind_of(u["bahagian"])
        a, b = ln["start"], ln["end"]
        na = u.get("mula", a)
        nb = u.get("tamat", b + (na - a))
        s = (nb - na) / max(0.05, b - a)
        for w in ln["words"]:
            w["start"], w["end"] = round(na + (w["start"] - a) * s, 3), round(na + (w["end"] - a) * s, 3)
        ln.update(start=round(na, 3), end=round(nb, 3), confidence="OK", flags=["dibetulkan oleh pengguna"])
    L = d["lines"]
    for i in range(1, len(L)):
        if L[i]["start"] <= L[i - 1]["start"]:
            raise RalatLangkah(f"{L[i]['id']} mula sebelum {L[i - 1]['id']}. Betulkan jadual timing.")
    if L[0]["start"] < 0 or L[-1]["end"] > j["durasi"] + 0.5:
        raise RalatLangkah("Masa lirik berada di luar lagu. Betulkan jadual timing.")
    tulis_json(P / "lyrics/timing.json", d)
    return d


def _perkataan(teks):
    """Bentuk perkataan yang sama dengan splitWord() dalam build_mv.mjs."""
    return re.sub(r"[,.;:!?]*$", "", teks).lower()


def rancang(j, P, lari, nota):
    T = guna_ubah_timing(j, P)["lines"]
    semua = {_perkataan(w["text"]) for ln in T for w in ln["words"]} - {""}
    korus = [_perkataan(w["text"]) for ln in T if ln["kind"] == "chorus" for w in ln["words"]]
    if not korus:
        nota("Tiada bahagian Chorus dalam lirik, jadi tiada lampu konsert atau keyword besar. Tambah label [Chorus] kalau perlu.")
    sumber = j["pilihan"].get("sumber_imej", "pustaka")
    kunci = claude()
    if kunci:
        r = otak.reka(kunci, j["gaya"], j["tajuk"], j["lirik"], [{"nama": s["nama"], "mula": s["mula"]} for s in bahagian(T)],
                      sumber, j["pilihan"].get("arahan", "")).model_dump()
    else:
        nota("Tanpa Claude: keyword dan warna dipilih daripada senarai MV terdahulu, dan deskripsi YouTube ringkas sahaja.")
        warna, kw = G.leksikon()
        r = {"keyword_chorus": [w for w in dict.fromkeys(korus) if w in kw and len(w) > 3][:18],
             "sintaks": {c: [w for w in sorted(semua) if warna.get(w) == c] for c in ("pink", "purple", "blue", "green", "orange")},
             "babak": [], "deskripsi": None}
        if sumber == "elevenlabs":
            raise RalatLangkah("Ilustrasi ElevenLabs perlukan Claude untuk menulis prompt. Sambungkan Claude dalam Tetapan atau pilih ilustrasi sedia ada.")
    ada = set(korus)
    r["keyword_chorus"] = [w for w in dict.fromkeys(_perkataan(x) for x in r["keyword_chorus"]) if w in ada][:22]
    guna = set()
    for c, ws in r["sintaks"].items():
        ws = [w for w in dict.fromkeys(_perkataan(x) for x in ws) if w in semua and w not in guna]
        guna |= set(ws)
        r["sintaks"][c] = ws
    tulis_json(P / "reka.json", r)


def bahagian(T):
    """Kemunculan bahagian mengikut urutan nyanyian."""
    out = []
    for ln in T:
        if not out or out[-1]["nama"] != ln["section"]:
            out.append({"nama": ln["section"], "kind": ln["kind"], "mula": ln["start"], "tamat": ln["end"], "dari": ln["id"]})
        out[-1]["tamat"] = ln["end"]
    return out


def ilustrasi_(j, P, lari, nota):
    if j["gaya"] not in G.PUSTAKA:
        return
    reka = baca_json(P / "reka.json")
    sumber = j["pilihan"].get("sumber_imej", "pustaka")
    lib = G.PUSTAKA[j["gaya"]]
    shutil.rmtree(P / "assets/scenes", ignore_errors=True)
    babak = {b["peranan"]: b for b in reka["babak"] if b["peranan"] in G.PERANAN}
    if sumber == "pustaka":
        imej = ilustrasi.pustaka(j["gaya"], P)
        peta = {p: (babak.get(p) or {}).get("imej") for p in G.PERANAN}
        peta = {p: (v if v in imej else lib["peta"][p]) for p, v in peta.items()}
        imej = {k: v for k, v in imej.items() if k in peta.values()}
    else:
        (P / "assets/scenes").mkdir(parents=True)
        simpan, imej, peta = P / "imej", {}, {}
        simpan.mkdir(exist_ok=True)
        if sumber == "elevenlabs":
            t = tetapan()
            if not t["elevenlabs_key"]:
                raise RalatLangkah("API key ElevenLabs belum dimasukkan dalam Tetapan.")
            pre = baca_json(G.SKRIP.parent / "presets" / f"{G.rupa(j['gaya'])['preset']}.json")["imagePrompt"]["suffix"]
            ada = [p for p in G.PERANAN if (babak.get(p) or {}).get("prompt", "").strip()]
            for n, p in enumerate(ada):
                dst = simpan / f"ai-{p}.jpg"
                tanda = simpan / f"ai-{p}.txt"
                prompt = f"{babak[p]['prompt'].strip()} {pre}"
                if not (dst.exists() and tanda.exists() and tanda.read_text(encoding="utf-8") == prompt):  # jangan bayar dua kali
                    ilustrasi.jana(prompt, t["elevenlabs_key"], t["elevenlabs_model"], dst, lambda: lari.henti)
                    tanda.write_text(prompt, encoding="utf-8")
                lari.lapor(100 * (n + 1) / len(ada))
                peta[p] = f"bg-{p}"
        for p in G.PERANAN:
            f = simpan / f"{'ai' if sumber == 'elevenlabs' else 'naik'}-{p}.jpg"
            if f.exists():
                shutil.copyfile(f, P / f"assets/scenes/{p}.jpg")
                imej[f"bg-{p}"], peta[p] = f"assets/scenes/{p}.jpg", f"bg-{p}"
        if not peta:
            raise RalatLangkah("Tiada ilustrasi dimuat naik.")
        peta = ilustrasi.lengkapkan(peta)
    if (P / "imej/logo.png").exists():
        (P / "assets/brand").mkdir(exist_ok=True)
        shutil.copyfile(P / "imej/logo.png", P / "assets/brand/logo.png")
    tulis_json(P / "babak.json", {"imej": imej, "peta": peta})


def konfigurasi(j, P):
    """mv.config.json: rupa daripada projek contoh + isi lagu ini."""
    T = baca_json(P / "lyrics/timing.json")["lines"]
    r = baca_json(P / "reka.json")
    u = j.get("ubah_reka") or {}
    g, fmt = G.GAYA[j["gaya"]], j["format"]
    cfg = {"title": j["tajuk"].upper(), "slug": j["slug"], "audio": j["audio"], "duration": j["durasi"],
           "timing": "lyrics/timing.json", "beats": "lyrics/beats.json", "hits": "lyrics/hits.json", **G.rupa(j["gaya"], fmt)}
    cfg["chorusKeywords"] = u.get("keyword_chorus", r["keyword_chorus"])
    if g["enjin"] == "typo":
        cfg["header"] = {"file": f"{j['slug']}.ts"}
        cfg["syntax"] = {**r["sintaks"], **u.get("sintaks", {})}
        cfg["look"] = {**cfg.get("look", {}), **u.get("look", {})}
        if u.get("lampu") is False:
            cfg["lights"] = False
        if u.get("bingkai") is False:
            cfg["rim"] = False
    if j["gaya"] in G.PUSTAKA:
        b, L, pil, dur = baca_json(P / "babak.json"), cfg["look"], j["pilihan"], j["durasi"]
        seks = bahagian(T)
        mula, tamat = T[0]["start"], T[-1]["end"]
        sc = [{"img": b["peta"]["intro"], "from": 0}] if mula > 4 else []
        for i, s in enumerate(seks):
            if i and s["mula"] - seks[i - 1]["tamat"] > 12:  # instrumental panjang
                sc.append({"img": b["peta"]["intro"], "from": round(seks[i - 1]["tamat"] + 1.5, 2)})
            sc.append({"img": b["peta"][G.peranan_bahagian(s["nama"], s["kind"])], "from": round(max(0, s["mula"] - 0.6), 2)})
        if dur - tamat > 5:
            sc.append({"img": b["peta"]["intro"], "from": round(tamat + 1.5, 2)})
        L["scenes"] = [s for i, s in enumerate(sc) if not i or s["img"] != sc[i - 1]["img"]]
        cfg["images"] = [{"id": k, "src": v} for k, v in b["imej"].items()]
        if pil.get("sumber_imej", "pustaka") == "pustaka":
            L["fx"]["glints"] = {k: v for k, v in G.GLINTS_ASAL.items() if k in b["imej"]}
        if j["gaya"] == "lukisan":
            ayat = pil.get("ayat") or {}
            muat_ayat = ayat.get("ar") and mula > 13
            if mula > 5:
                kad = {"from": 0.8, "to": round(min(mula - 0.9, 7.0 if muat_ayat else 9.0), 2), "y": 190}
                if pil.get("tajuk_arab"):
                    kad["ar"] = pil["tajuk_arab"]
                L["title"] = [kad]
            if muat_ayat:
                L["captions"] = [{"from": 7.3, "to": round(min(mula - 0.8, 14.5), 2), "ar": ayat["ar"], "ms": ayat.get("ms", ""),
                                  "ref": ayat.get("ref", ""), "y": 140}]
        else:
            kad = {"title": [j["tajuk"].upper(), pil.get("subtajuk", "")], "y": 250}
            br = []
            if mula > 6:
                br.append({"from": 0.4, "to": round(min(mula - 0.6, 18.9), 2), **kad})
            if dur - tamat > 6:
                br.append({"from": round(tamat + 1.4, 2), "to": round(dur - 0.06, 2), **kad})
            L["brand"] = br
            if (P / "assets/brand/logo.png").exists():
                cfg["images"].append({"id": "img-logo", "src": "assets/brand/logo.png"})
                L["logo"], L["cornerLogo"] = "img-logo", True
    return cfg


def bina(j, P, lari, nota):
    guna_ubah_timing(j, P)
    shutil.rmtree(P / "compositions", ignore_errors=True)
    (P / "compositions").mkdir()
    G.salin_aset(j["gaya"], j["format"], P, j["pilihan"].get("fon_arab", "amiri"))
    cfg = konfigurasi(j, P)
    tulis_json(P / "mv.config.json", cfg)
    if j["gaya"] == "spectrum":
        lari(py("make_spectrum.py", P / "kerja/song44.wav", P / "assets/spectrum.js", "--fps", "50"))
    elif j["gaya"] in G.PUSTAKA:
        lari(py("make_spectrum.py", P / "kerja/song44.wav", P / "assets/spectrum.js", "--fps", "30", "--bands", "48"))
    lari([shutil.which("node") or "node", G.skrip_bina(j["gaya"]), P])
    tulis_deskripsi(j, P)
    lari.lapor(30)
    f = P / "kerja/check.json"
    lari(hf("check", "--json"), stdout=f, ok=(0, 1))
    try:
        c = json.loads(f.read_text(encoding="utf-8"))
    except ValueError:
        c = {}
    if not c.get("ok"):
        ralat = _ralat_semak(c)
        raise RalatLangkah("Semakan HyperFrames gagal: " + ("; ".join(ralat[:3]) or "lihat log"))


def _ralat_semak(c):
    out = []

    def cari(x):
        if isinstance(x, dict):
            if x.get("severity") == "error" and x.get("message"):
                out.append(str(x["message"])[:200])
            for v in x.values():
                cari(v)
        elif isinstance(x, list):
            for v in x:
                cari(v)
    cari(c)
    return list(dict.fromkeys(out))


def tetingkap_preview(j, T):
    k = next((ln for ln in T if ln["kind"] == "chorus"), None)
    a = max(0.0, (k["start"] - 8) if k else T[0]["start"] - 2)
    b = min(j["durasi"], a + 20)
    return round(max(0.0, b - 20), 2), round(b, 2)


def tetingkap_tiktok(j, T):
    """Klip menegak: pre-chorus hingga habis chorus pertama (atau 60 s pertama yang ada lirik)."""
    s = bahagian(T)
    i = next((i for i, x in enumerate(s) if x["kind"] == "chorus"), None)
    if i is None:
        return round(max(0, T[0]["start"] - 1), 2), round(min(j["durasi"], T[0]["start"] + 60), 2)
    a = s[i - 1]["mula"] if i and s[i - 1]["kind"] == "pre" else s[i]["mula"] - 4
    lepas = s[i + 1]["mula"] if i + 1 < len(s) else j["durasi"]
    return round(max(0, a - 1), 2), round(min(lepas - 0.3, s[i]["tamat"] + 2.5), 2)


def _render(lari, P, out, *arg):
    tmp = P / "renders" / f"_{out}"
    tmp.unlink(missing_ok=True)
    pekerja = os.environ.get("STUDIO_WORKERS")
    lari(hf("render", *arg, *(["--workers", pekerja] if pekerja else []), "-o", tmp))
    if not tmp.exists():
        raise RalatLangkah("Render tamat tetapi fail video tiada. Lihat log.")
    return tmp


def _sah(tmp, jangka, W, H):
    d, s = probe(tmp)
    v = next((x for x in s if x["codec_type"] == "video"), None)
    if not v or not any(x["codec_type"] == "audio" for x in s):
        raise RalatLangkah("Video tiada gambar atau tiada audio.")
    if abs(d - jangka) > 0.35:
        raise RalatLangkah(f"Durasi video {d:.2f}s tidak sama dengan yang dijangka {jangka:.2f}s.")
    if v["width"] * H != v["height"] * W:
        raise RalatLangkah("Nisbah saiz video salah.")
    return {"durasi": round(d, 2), "saiz": f"{v['width']}x{v['height']}", "fps": v["avg_frame_rate"].split("/")[0] if v["avg_frame_rate"].endswith("/1") else v["avg_frame_rate"],
            "mb": round(tmp.stat().st_size / 1e6, 1)}


def preview(j, P, lari, nota):
    T = baca_json(P / "lyrics/timing.json")["lines"]
    a, b = tetingkap_tiktok(j, T) if j["format"] == "tiktok" else tetingkap_preview(j, T)
    if j["format"] == "tiktok":
        b = min(b, a + 20)
    cfg = baca_json(P / "mv.config.json")
    tmp = _render(lari, P, "preview.mp4", "--start", a, "--end", b, "--quality", "looks")
    j["preview"] = {"dari": a, "hingga": b, **_sah(tmp, b - a, cfg["width"], cfg["height"])}
    tmp.replace(P / "renders/preview.mp4")
    lari(ffmpeg("-ss", min(9.5, (b - a) / 2), "-i", P / "renders/preview.mp4", "-frames:v", "1", "-vf", "scale=960:-2", "-q:v", "4", P / "renders/bingkai.jpg"))


def argumen_render(j, durasi):
    """Kualiti + bitrate supaya fail kekal di bawah ~400 MB."""
    mbps = min(12.0, 380 * 8 / durasi - 0.35)
    arg = ["--quality", "delivery"] if j["format"] == "tiktok" else list(G.KUALITI[j["kualiti"]]["arg"])
    arg += ["--video-bitrate", f"{int(mbps * 1000)}k", "--max-bitrate", f"{int(mbps * 1150)}k"]
    return arg


def render(j, P, lari, nota):
    cfg = baca_json(P / "mv.config.json")
    a, b = 0, j["durasi"]
    arg = []
    if j["format"] == "tiktok":
        a, b = tetingkap_tiktok(j, baca_json(P / "lyrics/timing.json")["lines"])
        arg = ["--start", a, "--end", b]
    tmp = _render(lari, P, "video.mp4", *arg, *argumen_render(j, b - a))
    j["video"] = _sah(tmp, b - a, cfg["width"], cfg["height"])
    tmp.replace(P / "renders/video.mp4")


def tulis_deskripsi(j, P):
    T = baca_json(P / "lyrics/timing.json")["lines"]
    d = (baca_json(P / "reka.json") or {}).get("deskripsi")
    ms = lambda t: f"{int(t // 60)}:{int(t % 60):02d}"  # noqa: E731
    tajuk = j["tajuk"].upper()
    # bab YouTube: mula 0:00, jarak sekurang-kurangnya 10 saat
    bab = [(0, "Intro")] if T[0]["start"] >= 10 else []
    for s in bahagian(T):
        t = 0 if not bab else s["mula"]
        if not bab or t - bab[-1][0] >= 10:
            bab.append((t, s["nama"]))
    L = [f"{tajuk} | Lyric Video (Lirik Penuh)", ""]
    if d:
        L += [d["ringkasan"], "", d["sesuai_untuk"], ""]
    L += ["⏱ Bahagian lagu", *[f"{ms(t)} {n}" for t, n in bab], "", "📝 Lirik", j["lirik"].strip(), ""]
    if d:
        L += [d["ajakan"], "", " ".join("#" + re.sub(r"\W", "", h.lstrip("#")) for h in d["hashtag"]), "", "Tag: " + ", ".join(d["tag"])]
    (P / "deskripsi-youtube.txt").write_text("\n".join(L).strip() + "\n", encoding="utf-8")


FUNGSI = {"bahan": bahan, "vokal": vokal, "dengar": dengar, "rentak": rentak, "selaras": selaras, "rancang": rancang,
          "ilustrasi": ilustrasi_, "bina": bina, "preview": preview, "render": render}
RALAT_JELAS = (RalatLangkah, drive.RalatDrive, otak.RalatClaude, ilustrasi.RalatIlustrasi)
