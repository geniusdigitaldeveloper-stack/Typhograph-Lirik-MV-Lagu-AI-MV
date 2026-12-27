"""Simpanan kerja + giliran. Satu kerja dijalankan pada satu masa (render menggunakan semua CPU)."""
import re
import secrets
import shutil
import threading
import time
import traceback
import unicodedata

from . import gaya as G, saluran as S
from .tetapan import KERJA, baca_json, tulis_json

STATUS = ("beratur", "jalan", "tunggu_semakan", "siap", "gagal", "batal")
_id_sah = re.compile(r"[a-z0-9-]{3,60}-[0-9a-f]{6}")


class TiadaKerja(Exception):
    pass


class Tidakboleh(Exception):
    pass


def slug(t):
    s = unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:40] or "lagu"


def kemas_tajuk(t):
    return re.sub(r"\s+", " ", re.sub(r"[<>\"`\\{}$\x00-\x1f]", "", t or "")).strip()[:70]


class Gudang:
    def __init__(self):
        self.kunci = threading.RLock()
        self.ada = threading.Condition(self.kunci)
        self.semua = {}
        self.tutup = False
        self.pelari = {}  # id → Pelari yang sedang berjalan
        KERJA.mkdir(parents=True, exist_ok=True)
        for f in KERJA.glob("*/job.json"):
            j = baca_json(f)
            if j["status"] == "jalan":  # studio dimulakan semula semasa kerja berjalan: sambung langkah itu
                j["status"] = "beratur"
            self.semua[j["id"]] = j
        threading.Thread(target=self._pekerja, daemon=True, name="pekerja-mv").start()

    def henti(self):
        """Studio ditutup: hentikan subproses; kerja disambung semula bila studio dibuka."""
        self.tutup = True
        for lari in list(self.pelari.values()):
            lari.batal()

    # ---------- asas ----------
    def simpan(self, j):
        j["dikemas"] = time.time()
        tulis_json(KERJA / j["id"] / "job.json", j)

    def dapat(self, jid):
        if not _id_sah.fullmatch(jid or "") or jid not in self.semua:
            raise TiadaKerja(jid)
        return self.semua[jid]

    def baharu(self, tajuk, gaya, format_, kualiti, auto, pilihan, lirik=None, drive=None, bahasa="ms", sumber="web"):
        sl = slug(tajuk)
        jid = f"{sl if len(sl) >= 3 else 'lagu-' + sl}-{secrets.token_hex(3)}"
        j = {"id": jid, "tajuk": tajuk, "slug": sl, "gaya": gaya, "format": format_, "kualiti": kualiti, "auto": auto,
             "bahasa": bahasa, "pilihan": pilihan, "lirik": lirik, "drive": drive, "status": "sedia", "selesai": [],
             "langkah": None, "kemajuan": None, "ralat": None, "catatan": {}, "sumber": sumber, "dibuat": time.time(), "tempoh": {}}
        (KERJA / jid).mkdir(parents=True)
        with self.kunci:
            self.semua[jid] = j
            self.simpan(j)
        return j

    def beratur(self, j):
        with self.ada:
            j.update(status="beratur", ralat=None, langkah=None, kemajuan=None, masuk_giliran=time.time())
            self.simpan(j)
            self.ada.notify_all()

    # ---------- perubahan ----------
    def pastikan_rehat(self, j):
        if j["status"] in ("jalan", "beratur"):
            raise Tidakboleh("Kerja sedang berjalan. Batalkan dahulu, atau tunggu hingga selesai.")

    def undur(self, j, dari):
        """Buang hasil langkah `dari` dan seterusnya supaya dibuat semula."""
        i = S.URUTAN.index(dari)
        j["selesai"] = [k for k in j["selesai"] if S.URUTAN.index(k) < i]
        j["catatan"] = {k: v for k, v in j["catatan"].items() if S.URUTAN.index(k) < i}
        j.pop("lulus", None)
        j.pop("video", None)
        if i <= S.URUTAN.index("preview"):
            j.pop("preview", None)

    def ubah(self, jid, u):
        """Edit kerja; pulangkan langkah paling awal yang perlu dibuat semula (None = tiada)."""
        with self.kunci:
            j = self.dapat(jid)
            self.pastikan_rehat(j)
            dari = []
            if "tajuk" in u and u["tajuk"] != j["tajuk"]:
                j["tajuk"] = u["tajuk"]
                dari.append("bina")
            if "lirik" in u and u["lirik"] != j["lirik"]:
                j["lirik"] = u["lirik"]
                j.pop("ubah_timing", None)
                j.pop("ubah_reka", None)
                dari.append("selaras" if "dengar" in j["selesai"] else "bahan")
            if u.get("gaya", j["gaya"]) != j["gaya"] or u.get("format", j["format"]) != j["format"]:
                j["gaya"], j["format"] = u.get("gaya", j["gaya"]), u.get("format", j["format"])
                j.pop("ubah_reka", None)
                dari.append("rancang")
            if "pilihan" in u:
                lama = dict(j["pilihan"])
                j["pilihan"] = {**j["pilihan"], **u["pilihan"]}
                if any(j["pilihan"].get(k) != lama.get(k) for k in ("sumber_imej", "arahan")):
                    dari.append("rancang")
                elif j["pilihan"] != lama:
                    dari.append("bina")
            if "timing" in u:
                f = KERJA / jid / "lyrics/timing.asal.json"
                if "selaras" not in j["selesai"] or not f.exists():
                    raise Tidakboleh("Timing belum siap diselaraskan.")
                ada = {ln["id"] for ln in baca_json(f)["lines"]}
                salah = set(u["timing"]) - ada
                if salah:
                    raise Tidakboleh(f"Baris tidak wujud: {', '.join(sorted(salah))}")
                sblm = j.get("ubah_timing") or {}
                j["ubah_timing"] = {**sblm, **{k: {**sblm.get(k, {}), **v} for k, v in u["timing"].items()}}
                try:
                    S.guna_ubah_timing(j, KERJA / jid)
                except S.RalatLangkah as e:
                    j["ubah_timing"] = sblm
                    S.guna_ubah_timing(j, KERJA / jid)
                    raise Tidakboleh(str(e)) from e
                dari.append("bina")
            if "reka" in u:
                j["ubah_reka"] = {**(j.get("ubah_reka") or {}), **u["reka"]}
                dari.append("bina")
            if u.get("kualiti", j["kualiti"]) != j["kualiti"]:
                j["kualiti"] = u["kualiti"]
                lulus = j.get("lulus")
                self.undur(j, "render")
                if lulus:
                    j["lulus"] = lulus
                dari.append("render")
            if "auto" in u:
                j["auto"] = u["auto"]
            dari = min(dari, key=S.URUTAN.index) if dari else None
            if dari and dari != "render":
                self.undur(j, dari)
            if dari == "render" and j["status"] == "tunggu_semakan":
                dari = None  # belum dirender: kualiti baharu dipakai selepas diluluskan
            if dari:
                j.update(status="sedia" if j["status"] in ("siap", "tunggu_semakan") else j["status"])
            self.simpan(j)
            return dari

    def salin(self, jid, gaya, format_, kualiti, pilihan, sumber):
        """Lagu yang sama dengan gaya lain: guna semula vokal, timing dan beat."""
        with self.kunci:
            a = self.dapat(jid)
            if "selaras" not in a["selesai"]:
                raise Tidakboleh("Tunggu hingga timing kerja asal siap sebelum menukar gaya.")
            b = self.baharu(a["tajuk"], gaya, format_, kualiti, a["auto"], pilihan, a["lirik"], a["drive"], a["bahasa"], sumber)
            for k in ("audio", "durasi", "ubah_timing"):
                if k in a:
                    b[k] = a[k]
            A, B = KERJA / jid, KERJA / b["id"]
            for d in ("assets", "compositions", "renders", "kerja"):
                (B / d).mkdir()
            shutil.copytree(A / "lyrics", B / "lyrics")
            shutil.copytree(A / "kerja", B / "kerja", dirs_exist_ok=True)
            shutil.copyfile(A / a["audio"], B / a["audio"])
            for f in A.glob("lagu-asal.*"):
                shutil.copyfile(f, B / f.name)
            if (A / "imej").is_dir():
                shutil.copytree(A / "imej", B / "imej")
            b["selesai"] = [k for k in a["selesai"] if S.URUTAN.index(k) <= S.URUTAN.index("selaras")]
            b["catatan"] = {k: v for k, v in a["catatan"].items() if k in b["selesai"]}
            self.simpan(b)
            return b

    def lulus(self, jid):
        with self.kunci:
            j = self.dapat(jid)
            if j["status"] != "tunggu_semakan":
                raise Tidakboleh("Preview belum siap atau kerja tidak menunggu kelulusan.")
            j["lulus"] = True
        self.beratur(j)
        return j

    def semula(self, jid, dari=None):
        with self.kunci:
            j = self.dapat(jid)
            self.pastikan_rehat(j)
            if dari:
                self.undur(j, dari)
            elif j["status"] in ("siap", "tunggu_semakan"):
                raise Tidakboleh("Tiada apa-apa untuk disambung. Beri `dari` untuk membuat semula satu langkah.")
        self.beratur(j)
        return j

    def batal(self, jid):
        with self.kunci:
            j = self.dapat(jid)
            if j["status"] == "beratur":
                j["status"] = "batal"
                self.simpan(j)
            elif j["status"] == "jalan" and jid in self.pelari:
                self.pelari[jid].batal()
            else:
                raise Tidakboleh("Kerja ini tidak sedang berjalan.")
        return j

    def padam(self, jid):
        with self.kunci:
            j = self.dapat(jid)
            if j["status"] == "jalan":
                raise Tidakboleh("Batalkan kerja dahulu.")
            del self.semua[jid]
            shutil.rmtree(KERJA / j["id"], ignore_errors=True)

    # ---------- pekerja ----------
    def _pekerja(self):
        while True:
            with self.ada:
                while True:
                    g = sorted((j for j in self.semua.values() if j["status"] == "beratur"), key=lambda j: j.get("masuk_giliran", 0))
                    if g:
                        break
                    self.ada.wait()
                j = g[0]
                j["status"] = "jalan"
                P = KERJA / j["id"]

                def lapor(p, j=j):
                    j["kemajuan"] = None if p is None else round(float(p))
                self.pelari[j["id"]] = lari = S.Pelari(P, lapor)
                self.simpan(j)
            try:
                self._jalan(j, P, lari)
            except Exception as e:
                if self.tutup:
                    return  # job.json kekal "jalan" dan akan disambung
                self._gagal(j, P, lari, e)
            with self.kunci:
                self.pelari.pop(j["id"], None)
                j["kemajuan"] = None
                if j["status"] in ("siap", "tunggu_semakan"):
                    j["langkah"] = None
                if j["id"] in self.semua:
                    self.simpan(j)

    def _gagal(self, j, P, lari, e):
        if lari.henti or isinstance(e, S.Dibatalkan):
            j.update(status="batal", ralat=None)
        elif isinstance(e, S.RALAT_JELAS):
            j.update(status="gagal", ralat=str(e))
        else:  # pepijat: simpan jejak dalam log, jangan matikan pekerja
            with open(P / "log.txt", "a", encoding="utf-8") as f:
                f.write("".join(traceback.format_exception(e)))
            j.update(status="gagal", ralat=f"Ralat dalaman ({type(e).__name__}). Lihat log kerja.")

    def _jalan(self, j, P, lari):
        for k in S.URUTAN:
            if k in j["selesai"]:
                continue
            if k == "render" and not (j["auto"] or j.get("lulus")):
                j["status"] = "tunggu_semakan"
                return
            j.update(langkah=k, kemajuan=None)
            j["catatan"].pop(k, None)
            self.simpan(j)
            t = time.time()
            S.FUNGSI[k](j, P, lari, lambda s, k=k: j["catatan"].setdefault(k, []).append(s))
            if lari.henti:
                raise S.Dibatalkan()
            j["selesai"].append(k)
            j["tempoh"][k] = round(time.time() - t)
            self.simpan(j)
        j["status"] = "siap"


def papar(j, penuh=False):
    """Paparan kerja untuk UI / agent (tiada laluan dalaman)."""
    langkah = [{"id": k, "nama": n, "siap": k in j["selesai"], "tempoh": j["tempoh"].get(k)} for k, n in S.LANGKAH
               if k != "ilustrasi" or j["gaya"] in G.PUSTAKA]
    r = {k: j.get(k) for k in ("id", "tajuk", "gaya", "format", "kualiti", "auto", "bahasa", "status", "langkah", "kemajuan",
                               "ralat", "durasi", "preview", "video", "dibuat", "dikemas", "sumber", "pilihan")}
    r["gaya_nama"] = G.GAYA[j["gaya"]]["nama"]
    r["langkah_senarai"] = langkah
    r["catatan"] = [s for k in S.URUTAN for s in j["catatan"].get(k, [])]
    if penuh:
        P = KERJA / j["id"]
        r["lirik"] = j.get("lirik")
        t = baca_json(P / "lyrics/timing.json") if "selaras" in j["selesai"] else None
        r["timing"] = [{"id": x["id"], "bahagian": x["section"], "jenis": x["kind"], "mula": x["start"], "tamat": x["end"],
                        "teks": x["text"], "status": x["confidence"], "catatan": "; ".join(x["flags"])} for x in t["lines"]] if t else None
        d = baca_json(P / "reka.json") if "rancang" in j["selesai"] else None
        u = j.get("ubah_reka") or {}
        r["reka"] = {"keyword_chorus": u.get("keyword_chorus", d["keyword_chorus"]), "sintaks": {**d["sintaks"], **u.get("sintaks", {})},
                     "look": u.get("look", {}), "lampu": u.get("lampu"), "bingkai": u.get("bingkai")} if d else None
        f = P / "deskripsi-youtube.txt"
        r["deskripsi_youtube"] = f.read_text(encoding="utf-8") if "bina" in j["selesai"] and f.exists() else None
    return r
