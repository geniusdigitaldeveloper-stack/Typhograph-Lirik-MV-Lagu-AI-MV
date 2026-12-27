"""Pelayan studio: laman web untuk pengguna + API berkunci untuk agent AI."""
import hashlib
import hmac
import logging
import mimetypes
import re
import shutil
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from . import drive, gaya as G, ilustrasi, otak, saluran as S, tetapan as T
from .kerja import Gudang, Tidakboleh, TiadaKerja, kemas_tajuk, papar

WEB = T.STUDIO / "web"
KUKI = "mv_studio"
gudang = Gudang()


@asynccontextmanager
async def hayat(_):
    yield
    gudang.henti()


app = FastAPI(title="Studio MV Lirik", version="1.0", lifespan=hayat,
              description="Jana MV lirik daripada lagu + lirik. Hantar kunci sebagai `Authorization: Bearer mv_agent_...`. "
                          "Panduan ringkas untuk agent: GET /api/panduan")


# ---------- pengesahan ----------
def pengguna(req: Request):
    """Semua /api memerlukan kunci, termasuk dari localhost (tunnel juga tiba dari 127.0.0.1)."""
    auth = req.headers.get("authorization", "")
    if auth.lower().startswith("bearer "):
        r = T.semak_kunci(auth[7:].strip())
    else:
        r = T.semak_kunci(req.cookies.get(KUKI, ""))
        # kuki: tindakan yang mengubah data mesti datang daripada laman studio sendiri (CSRF)
        if r and req.method not in ("GET", "HEAD") and req.headers.get("x-studio") != "1":
            raise HTTPException(403, "Permintaan tidak sah.")
    if not r:
        raise HTTPException(401, "Kunci API diperlukan atau tidak sah.", headers={"WWW-Authenticate": "Bearer"})
    return r


def pemilik(r=Depends(pengguna)):
    if r["peranan"] != "pemilik":
        raise HTTPException(403, "Hanya pemilik studio boleh membuat tindakan ini.")
    return r


Pengguna = Annotated[dict, Depends(pengguna)]
Pemilik = Annotated[dict, Depends(pemilik)]


@app.exception_handler(TiadaKerja)
def _tiada(_, e):
    return JSONResponse({"detail": "Kerja tidak dijumpai."}, 404)


@app.exception_handler(Tidakboleh)
def _konflik(_, e):
    return JSONResponse({"detail": str(e)}, 409)


def _input(_, e):
    return JSONResponse({"detail": str(e)}, 422)


for _r in S.RALAT_JELAS:
    app.add_exception_handler(_r, _input)


@app.middleware("http")
async def kepala(req, lanjut):
    if req.url.path.startswith("/api") and req.method in ("POST", "PUT", "PATCH"):
        # semak sebelum badan permintaan dibaca, supaya orang tanpa kunci tidak boleh memenuhkan cakera
        if not (T.semak_kunci(req.headers.get("authorization", "")[7:].strip()) or T.semak_kunci(req.cookies.get(KUKI, ""))):
            return JSONResponse({"detail": "Kunci API diperlukan atau tidak sah."}, 401, headers={"WWW-Authenticate": "Bearer"})
        if int(req.headers.get("content-length") or 0) > drive.MAKS_LAGU + 5_000_000:
            return JSONResponse({"detail": "Fail terlalu besar (maksimum 200 MB)."}, 413)
    r = await lanjut(req)
    r.headers["X-Content-Type-Options"] = "nosniff"
    r.headers["Referrer-Policy"] = "no-referrer"
    r.headers["X-Frame-Options"] = "DENY"
    if not req.url.path.startswith(("/docs", "/openapi")):
        r.headers["Content-Security-Policy"] = ("default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; "
                                                "base-uri 'none'; form-action 'self'; frame-ancestors 'none'")
    if req.url.path.startswith("/api"):
        r.headers["Cache-Control"] = "no-store"
    return r


def asas(req: Request):
    return T.tetapan()["url_awam"] or str(req.base_url).rstrip("/")


# ---------- pautan muat turun bertanda tangan ----------
FAIL = {"video": ("renders/video.mp4", "video/mp4", ".mp4"), "preview": ("renders/preview.mp4", "video/mp4", "-preview.mp4"),
        "bingkai": ("renders/bingkai.jpg", "image/jpeg", ".jpg"), "deskripsi": ("deskripsi-youtube.txt", "text/plain; charset=utf-8", "-deskripsi.txt")}


def _tanda(jid, nama, tamat):
    return hmac.new(T.rahsia_pautan(), f"{jid}/{nama}/{tamat}".encode(), hashlib.sha256).hexdigest()


def pautan(req, j):
    ada = {"preview": bool(j.get("preview")), "bingkai": bool(j.get("preview")), "video": bool(j.get("video")),
           "deskripsi": "bina" in j["selesai"]}
    tamat = (int(time.time()) // 3600 + 48) * 3600  # sah ~48 jam; stabil dalam jam yang sama supaya pemain video tidak dimuat semula
    # laman web: pautan relatif (sama asal dengan laman); agent: URL penuh
    dasar = asas(req) if req.headers.get("authorization") else ""
    out = {}
    for n, ok in ada.items():
        f = S.folder(j) / FAIL[n][0]
        if ok and f.exists():
            out[n] = f"{dasar}/fail/{j['id']}/{n}?tamat={tamat}&v={int(f.stat().st_mtime)}&tanda={_tanda(j['id'], n, tamat)}"
    return out


def _hantar(j, nama, muat):
    if nama not in FAIL:
        raise HTTPException(404, "Fail tidak dijumpai.")
    rel, jenis, hujung = FAIL[nama]
    f = S.folder(j) / rel
    if not f.exists() or (nama in ("video", "preview") and not j.get(nama)):
        raise HTTPException(404, "Fail belum siap.")
    return FileResponse(f, media_type=jenis, filename=f"{j['slug']}{hujung}", content_disposition_type="attachment" if muat else "inline")


@app.get("/fail/{jid}/{nama}", include_in_schema=False)
def fail_bertanda(jid: str, nama: str, tamat: int, tanda: str, muat: bool = False):
    if tamat < time.time() or not hmac.compare_digest(_tanda(jid, nama, tamat).encode(), tanda.encode()):
        raise HTTPException(403, "Pautan sudah tamat tempoh atau tidak sah.")
    return _hantar(gudang.dapat(jid), nama, muat)


def tunjuk(req, j, penuh=True):
    return {**papar(j, penuh), "pautan": pautan(req, j)}


# ---------- model input ----------
IdGaya = Literal["tipografi", "tipografi-mawar", "tipografi-cerah", "spectrum", "lukisan", "akuarel"]
Format = Literal["youtube", "tiktok"]
Kualiti = Literal["1080p", "4k30", "2k50", "2k60"]
Bahasa = Literal["ms", "id", "en", "ar"]
Perkataan = Annotated[str, Field(min_length=1, max_length=40, pattern=r"^[^<>\s]+$")]


class M(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Ayat(M):
    ar: str = Field("", max_length=400, description="Teks Arab, hanya yang diberi oleh pengguna. Studio tidak menjana ayat.")
    ms: str = Field("", max_length=400)
    ref: str = Field("", max_length=80, description="cth. Surah Al-Isra 17:37")


class Pilihan(M):
    sumber_imej: Literal["pustaka", "muatnaik", "elevenlabs"] | None = Field(None, description="Lukisan / Akuarel sahaja")
    arahan: str | None = Field(None, max_length=1000, description="Arahan kreatif untuk Claude")
    subtajuk: str | None = Field(None, max_length=80, description="Akuarel: baris kecil bawah tajuk")
    tajuk_arab: str | None = Field(None, max_length=80, description="Lukisan: tajuk Arab yang diberi oleh pengguna")
    ayat: Ayat | None = Field(None, description="Lukisan: ayat pada intro")
    fon_arab: Literal["amiri", "naskh", "kufi"] | None = None


class Sintaks(M):
    pink: list[Perkataan] | None = None
    purple: list[Perkataan] | None = None
    blue: list[Perkataan] | None = None
    green: list[Perkataan] | None = None
    orange: list[Perkataan] | None = None


class Rupa(M):
    bassFx: bool | None = None
    chorusZoom: bool | None = None
    petals: bool | None = Field(None, description="Tipografi Mawar sahaja")


class UbahReka(M):
    keyword_chorus: Annotated[list[Perkataan], Field(max_length=40)] | None = None
    sintaks: Sintaks | None = None
    look: Rupa | None = None
    lampu: bool | None = Field(None, description="Lampu konsert semasa chorus (Tipografi)")
    bingkai: bool | None = Field(None, description="Bingkai cahaya chorus (Tipografi)")


class UbahBaris(M):
    mula: float | None = Field(None, ge=0, le=900)
    tamat: float | None = Field(None, ge=0, le=900)
    bahagian: str | None = Field(None, min_length=2, max_length=30, pattern=r"^[\w \-]+$", description="cth. Chorus, Verse 2, Bridge")


class Ubah(M):
    """Hanya medan yang diberi akan berubah. Langkah yang terjejas sahaja dibuat semula."""
    tajuk: str | None = Field(None, max_length=120)
    lirik: str | None = Field(None, max_length=20000)
    gaya: IdGaya | None = None
    format: Format | None = None
    kualiti: Kualiti | None = None
    auto: bool | None = None
    pilihan: Pilihan | None = None
    timing: dict[Annotated[str, Field(pattern=r"^L\d{2,3}$")], UbahBaris] | None = None
    reka: UbahReka | None = None
    mula: bool = Field(True, description="Terus jalankan semula selepas ubah")


class SatuLagu(M):
    lagu_id: str = Field(description="id fail lagu daripada /api/drive/semak")
    gaya: IdGaya = Field(description="WAJIB: gaya untuk lagu ini")
    tajuk: str | None = Field(None, max_length=120)
    lirik: str | None = Field(None, max_length=20000, description="Kosong = guna fail lirik dalam Drive")
    format: Format = "youtube"
    kualiti: Kualiti | None = None
    pilihan: Pilihan | None = None


class DariDrive(M):
    url: str = Field(max_length=500)
    url_lirik: str | None = Field(None, max_length=500)
    lagu: Annotated[list[SatuLagu], Field(min_length=1, max_length=20)]
    auto: bool = False
    bahasa: Bahasa = "ms"
    mula: bool = True


class PautanDrive(M):
    url: str = Field(max_length=500)
    url_lirik: str | None = Field(None, max_length=500)


class Salin(M):
    gaya: IdGaya
    format: Format = "youtube"
    kualiti: Kualiti | None = None
    pilihan: Pilihan | None = None
    mula: bool = True


class Semula(M):
    dari: Literal["bahan", "vokal", "dengar", "rentak", "selaras", "rancang", "ilustrasi", "bina", "preview", "render"] | None = None


def _bersih(m):
    return m.model_dump(exclude_none=True) if m else {}


def _semak_gaya(gaya, format_, kualiti, pilihan, r):
    if format_ not in G.GAYA[gaya]["format"]:
        raise HTTPException(422, "Format TikTok hanya ada untuk gaya Tipografi Cerah.")
    if gaya in G.PUSTAKA:
        pilihan.setdefault("sumber_imej", "pustaka")
        _izin_kredit(r, pilihan["sumber_imej"])
    return kualiti or G.GAYA[gaya]["kualiti"]


def _izin_kredit(r, sumber):
    if sumber == "elevenlabs":
        t = T.tetapan()
        if r["peranan"] != "pemilik" and not t["agent_guna_elevenlabs"]:
            raise HTTPException(403, "Agent belum dibenarkan menggunakan kredit ElevenLabs. Pemilik boleh membenarkannya dalam Tetapan.")
        if not t["elevenlabs_key"]:
            raise HTTPException(422, "API key ElevenLabs belum dimasukkan dalam Tetapan.")


def _tajuk(t):
    t = kemas_tajuk(t)
    if not t:
        raise HTTPException(422, "Tajuk lagu diperlukan.")
    return t


def _lirik(teks, tajuk):
    teks = S.kemas_lirik(teks, tajuk)
    m = S.semak_lirik(teks)
    if m:
        raise HTTPException(422, " ".join(m[:3]))
    return teks


# ---------- API ----------
@app.get("/api/saya", tags=["asas"])
def saya(r: Pengguna):
    t = T.tetapan()
    return {"peranan": r["peranan"], "nama": r["nama"], "claude": bool(T.claude()), "elevenlabs": bool(t["elevenlabs_key"]),
            "agent_guna_elevenlabs": t["agent_guna_elevenlabs"]}


@app.get("/api/gaya", tags=["asas"], summary="Senarai gaya. Pilih gaya dahulu untuk setiap lagu.")
def senarai_gaya(r: Pengguna):
    return {"gaya": G.senarai(), "kualiti": {k: v["nama"] for k, v in G.KUALITI.items()}, "fon_arab": G.FON_ARAB,
            "ilustrasi": {g: {"peranan": list(G.PERANAN), "imej": {k: v[1] for k, v in p["imej"].items()}} for g, p in G.PUSTAKA.items()},
            "langkah": [{"id": k, "nama": n} for k, n in S.LANGKAH]}


@app.get("/api/panduan", tags=["asas"], response_class=PlainTextResponse, summary="Panduan ringkas untuk agent AI (Markdown)")
def panduan(req: Request, r: Pengguna):
    s = (T.STUDIO / "PANDUAN-AGENT.md").read_text(encoding="utf-8")
    return PlainTextResponse(s.replace("{{URL}}", asas(req)), media_type="text/markdown; charset=utf-8")


@app.post("/api/drive/semak", tags=["kerja"], summary="Senaraikan lagu + lirik dalam pautan Google Drive")
def semak_drive(b: PautanDrive, r: Pengguna):
    return {"lagu": [{"lagu_id": x["lagu"]["id"], "tajuk": kemas_tajuk(x["tajuk"]), "fail_lagu": x["lagu"]["laluan"],
                      "fail_lirik": (x["lirik"]["laluan"] or "Google Doc") if x["lirik"] else None} for x in drive.semak(b.url, b.url_lirik)]}


@app.post("/api/kerja/drive", tags=["kerja"], status_code=201, summary="Cipta kerja daripada pautan Google Drive (satu kerja setiap lagu)")
def cipta_drive(b: DariDrive, req: Request, r: Pengguna):
    ada = {x["lagu"]["id"]: x for x in drive.semak(b.url, b.url_lirik)}
    sedia = []
    for s in b.lagu:  # semak semuanya dahulu, baru cipta
        x = ada.get(s.lagu_id)
        if not x:
            raise HTTPException(422, f"Lagu {s.lagu_id} tiada dalam pautan Drive itu.")
        pil = _bersih(s.pilihan)
        kual = _semak_gaya(s.gaya, s.format, s.kualiti, pil, r)
        tajuk = _tajuk(s.tajuk or x["tajuk"])
        lirik = _lirik(s.lirik, tajuk) if s.lirik and s.lirik.strip() else None
        if not lirik and not x["lirik"]:
            raise HTTPException(422, f'Lirik untuk "{tajuk}" tidak dijumpai dalam Drive. Tampal lirik, atau letak fail .txt / Google Doc dalam folder yang sama.')
        sedia.append((tajuk, s.gaya, s.format, kual, b.auto, pil, lirik, {"lagu": x["lagu"], "lirik": x["lirik"]}, b.bahasa, r["nama"]))
    out = [gudang.baharu(*a) for a in sedia]
    if b.mula:
        for j in out:
            gudang.beratur(j)
    return {"kerja": [tunjuk(req, j, False) for j in out]}


def _simpan_muat_naik(f: UploadFile, ke: Path, maks):
    n = 0
    with open(ke, "wb") as h:
        while b := f.file.read(1 << 20):
            n += len(b)
            if n > maks:
                h.close()
                ke.unlink()
                raise HTTPException(413, "Fail terlalu besar.")
            h.write(b)


@app.post("/api/kerja", tags=["kerja"], status_code=201, summary="Cipta kerja daripada tajuk + lirik + fail lagu (multipart/form-data)")
def cipta(req: Request, r: Pengguna,
          tajuk: Annotated[str, Form(max_length=120)],
          lirik: Annotated[str, Form(max_length=20000)],
          gaya: Annotated[IdGaya, Form(description="WAJIB: pilih gaya dahulu")],
          lagu: Annotated[UploadFile, File(description="MP3 / WAV / M4A")],
          format: Annotated[Format, Form()] = "youtube",
          kualiti: Annotated[Kualiti | None, Form()] = None,
          auto: Annotated[bool, Form(description="true = terus render penuh tanpa menunggu kelulusan preview")] = False,
          bahasa: Annotated[Bahasa, Form()] = "ms",
          pilihan: Annotated[str, Form(max_length=5000, description="JSON, bentuk sama seperti Pilihan")] = "{}",
          mula: Annotated[bool, Form()] = True):
    samb = Path(lagu.filename or "").suffix.lower()
    if samb not in drive.AUDIO:
        raise HTTPException(422, "Fail lagu mesti MP3, WAV, M4A, AAC, FLAC atau OGG.")
    try:
        pil = _bersih(Pilihan.model_validate_json(pilihan or "{}"))
    except ValidationError as e:
        raise HTTPException(422, "Pilihan tidak sah: " + "; ".join(x["msg"] for x in e.errors()[:3])) from e
    kual = _semak_gaya(gaya, format, kualiti, pil, r)
    t = _tajuk(tajuk)
    teks = _lirik(lirik, t)
    tmp = T.DATA / "muat-naik"
    tmp.mkdir(parents=True, exist_ok=True)
    f = tmp / f"{time.time_ns()}{samb}"
    try:
        _simpan_muat_naik(lagu, f, drive.MAKS_LAGU)
        j = gudang.baharu(t, gaya, format, kual, auto, pil, teks, None, bahasa, r["nama"])
        shutil.move(f, S.folder(j) / f"lagu-asal{samb}")
    finally:
        f.unlink(missing_ok=True)
    if mula:
        gudang.beratur(j)
    return tunjuk(req, j)


@app.get("/api/kerja", tags=["kerja"])
def senarai_kerja(req: Request, r: Pengguna):
    return {"kerja": [tunjuk(req, j, False) for j in sorted(list(gudang.semua.values()), key=lambda j: -j["dibuat"])]}


@app.get("/api/kerja/{jid}", tags=["kerja"], summary="Status, timing, keyword, deskripsi dan pautan video")
def satu_kerja(jid: str, req: Request, r: Pengguna):
    return tunjuk(req, gudang.dapat(jid))


def _jaga_kredit(r, j, dari):
    """Agent tanpa izin tidak boleh menyebabkan ilustrasi berbayar dijana semula."""
    if j["pilihan"].get("sumber_imej") == "elevenlabs" and S.URUTAN.index(dari) <= S.URUTAN.index("ilustrasi"):
        _izin_kredit(r, "elevenlabs")


@app.patch("/api/kerja/{jid}", tags=["kerja"], summary="Edit: tajuk, lirik, gaya, timing setiap baris, keyword, warna, kualiti")
def ubah_kerja(jid: str, b: Ubah, req: Request, r: Pengguna):
    j = gudang.dapat(jid)
    gudang.pastikan_rehat(j)
    u = b.model_dump(exclude_none=True)
    mula = u.pop("mula", True)
    if "tajuk" in u:
        u["tajuk"] = _tajuk(u["tajuk"])
    if "lirik" in u:
        u["lirik"] = _lirik(u["lirik"], u.get("tajuk", j["tajuk"]))
    if {"gaya", "format", "pilihan"} & set(u):
        pil = {**j["pilihan"], **u.get("pilihan", {})}
        gaya = u.get("gaya", j["gaya"])
        fmt = u.get("format", j["format"] if j["format"] in G.GAYA[gaya]["format"] else "youtube")
        kual = _semak_gaya(gaya, fmt, u.get("kualiti"), pil, r)
        u.update(format=fmt, pilihan=pil)
        if gaya != j["gaya"]:
            u["kualiti"] = kual
    elif "lirik" in u:
        _jaga_kredit(r, j, "selaras")
    if "petals" in u.get("reka", {}).get("look", {}) and u.get("gaya", j["gaya"]) != "tipografi-mawar":
        raise HTTPException(422, "Kelopak mawar hanya untuk gaya Tipografi Mawar.")
    dari = gudang.ubah(jid, u)
    if mula and (dari or j["status"] in ("gagal", "batal", "sedia")):
        gudang.beratur(j)
    return {"dibuat_semula_dari": dari, "kerja": tunjuk(req, j)}


@app.post("/api/kerja/{jid}/lulus", tags=["kerja"], summary="Luluskan preview dan mula render penuh")
def lulus(jid: str, req: Request, r: Pengguna):
    return tunjuk(req, gudang.lulus(jid))


@app.post("/api/kerja/{jid}/semula", tags=["kerja"], summary="Sambung kerja yang gagal, atau buat semula dari satu langkah")
def semula(jid: str, req: Request, r: Pengguna, b: Semula | None = None):
    dari = b.dari if b else None
    if dari:
        _jaga_kredit(r, gudang.dapat(jid), dari)
    return tunjuk(req, gudang.semula(jid, dari))


@app.post("/api/kerja/{jid}/batal", tags=["kerja"])
def batal(jid: str, req: Request, r: Pengguna):
    return tunjuk(req, gudang.batal(jid))


@app.post("/api/kerja/{jid}/salin", tags=["kerja"], status_code=201, summary="Buat MV gaya lain daripada lagu yang sama (timing diguna semula)")
def salin(jid: str, b: Salin, req: Request, r: Pengguna):
    pil = _bersih(b.pilihan)
    kual = _semak_gaya(b.gaya, b.format, b.kualiti, pil, r)
    j = gudang.salin(jid, b.gaya, b.format, kual, pil, r["nama"])
    if b.mula:
        gudang.beratur(j)
    return tunjuk(req, j)


@app.post("/api/kerja/{jid}/imej", tags=["kerja"], summary="Muat naik ilustrasi (peranan) atau logo untuk Lukisan / Akuarel")
def imej(jid: str, req: Request, r: Pengguna, peranan: Annotated[Literal["intro", "verse", "pre", "chorus", "bridge", "logo"], Form()],
         fail: Annotated[UploadFile, File()]):
    j = gudang.dapat(jid)
    gudang.pastikan_rehat(j)
    if j["gaya"] not in G.PUSTAKA:
        raise HTTPException(422, "Ilustrasi hanya untuk gaya Lukisan dan Akuarel.")
    if peranan == "logo" and j["gaya"] != "akuarel":
        raise HTTPException(422, "Logo hanya untuk gaya Akuarel.")
    d = S.folder(j) / "imej"
    d.mkdir(exist_ok=True)
    tmp = d / f"naik-{time.time_ns()}.tmp"
    try:
        _simpan_muat_naik(fail, tmp, 30 * 1024 * 1024)
        if peranan == "logo":
            ilustrasi.simpan_png(tmp, d / "logo.png")
        else:
            ilustrasi.simpan_jpeg(tmp, d / f"naik-{peranan}.jpg")
    finally:
        tmp.unlink(missing_ok=True)
    with gudang.kunci:
        gudang.pastikan_rehat(j)
        if peranan != "logo":
            j["pilihan"]["sumber_imej"] = "muatnaik"
        if "ilustrasi" in j["selesai"]:
            gudang.undur(j, "ilustrasi")
            j["status"] = "sedia"
        gudang.simpan(j)
    return tunjuk(req, j)


@app.get("/api/kerja/{jid}/log", tags=["kerja"], response_class=PlainTextResponse)
def log(jid: str, r: Pengguna):
    f = S.folder(gudang.dapat(jid)) / "log.txt"
    s = f.read_text(encoding="utf-8", errors="replace")[-20000:] if f.exists() else ""
    return s.replace(str(T.REPO), "").replace(str(T.DATA), "")


@app.get("/api/kerja/{jid}/fail/{nama}", tags=["kerja"], summary="Muat turun: video, preview, bingkai, deskripsi")
def fail_kerja(jid: str, nama: str, r: Pengguna, muat: bool = False):
    return _hantar(gudang.dapat(jid), nama, muat)


@app.delete("/api/kerja/{jid}", tags=["kerja"], summary="Padam kerja (pemilik sahaja)")
def padam(jid: str, r: Pemilik):
    gudang.padam(jid)
    return {"ok": True}


# ---------- tetapan & kunci (pemilik sahaja) ----------
class UbahTetapan(M):
    sumber_claude: Literal["", "langganan", "api", "tiada"] | None = None
    anthropic_key: str | None = Field(None, max_length=300)
    elevenlabs_key: str | None = Field(None, max_length=300)
    elevenlabs_model: str | None = Field(None, max_length=60, pattern=r"^[\w.\-]+$")
    url_awam: str | None = Field(None, max_length=200)
    agent_guna_elevenlabs: bool | None = None


@app.get("/api/tetapan", include_in_schema=False)
def lihat_tetapan(r: Pemilik):
    t = T.tetapan()
    return {**t, "anthropic_key": T.topeng(t["anthropic_key"]), "elevenlabs_key": T.topeng(t["elevenlabs_key"])}


@app.put("/api/tetapan", include_in_schema=False)
def simpan_tetapan(b: UbahTetapan, r: Pemilik):
    u = {k: v.strip() if isinstance(v, str) else v for k, v in b.model_dump(exclude_none=True).items()}
    if u.get("url_awam") and not re.fullmatch(r"https?://[\w.\-]+(:\d+)?/?", u["url_awam"]):
        raise HTTPException(422, "URL mesti seperti https://mv.contoh.com")
    if u.get("anthropic_key"):
        otak.uji_kunci(u["anthropic_key"])  # tolak kunci yang salah sebelum disimpan
    if u.get("sumber_claude") == T.LANGGANAN:
        otak.uji_langganan()
    if u.get("sumber_claude") == "api" and not (u.get("anthropic_key") or T.tetapan()["anthropic_key"]):
        raise HTTPException(422, "Tampal API key Claude dahulu.")
    T.simpan_tetapan(u)
    return lihat_tetapan(r)


class NamaKunci(M):
    nama: str = Field(min_length=1, max_length=60)


@app.get("/api/kunci", include_in_schema=False)
def lihat_kunci(r: Pemilik):
    return {"kunci": T.senarai_kunci()}


@app.post("/api/kunci", status_code=201, include_in_schema=False)
def cipta_kunci(b: NamaKunci, req: Request, r: Pemilik):
    k, rekod = T.buat_kunci(b.nama)
    return {"kunci": k, "url": asas(req), "id": rekod["id"], "nama": rekod["nama"]}


@app.delete("/api/kunci/{kid}", include_in_schema=False)
def padam_kunci(kid: str, r: Pemilik):
    if not T.padam_kunci(kid):
        raise HTTPException(404, "Kunci tidak dijumpai.")
    return {"ok": True}


# ---------- log masuk laman ----------
class Masuk(M):
    kunci: str = Field(max_length=120)


@app.post("/masuk", include_in_schema=False)
def masuk(b: Masuk, req: Request, res: Response):
    r = T.semak_kunci(b.kunci.strip())
    if not r or r["peranan"] != "pemilik":
        raise HTTPException(401, "Kunci pemilik tidak sah.")
    https = req.headers.get("x-forwarded-proto", req.url.scheme) == "https"
    res.set_cookie(KUKI, b.kunci.strip(), max_age=180 * 86400, httponly=True, samesite="strict", secure=https)
    return {"ok": True}


@app.post("/keluar", include_in_schema=False)
def keluar(res: Response):
    res.delete_cookie(KUKI)
    return {"ok": True}


@app.get("/sihat", include_in_schema=False)
def sihat():
    return {"ok": True}


# Registry Windows kadang-kadang memberi .js sebagai text/plain, dan pelayar menolaknya kerana nosniff
mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("application/manifest+json", ".webmanifest")
app.mount("/", StaticFiles(directory=WEB, html=True))


class _TapisLog(logging.Filter):
    """Jangan tulis tandatangan pautan dalam log akses."""

    def filter(self, r):
        if isinstance(r.args, tuple) and len(r.args) >= 3:
            a = list(r.args)
            a[2] = re.sub(r"tanda=[0-9a-f]+", "tanda=***", str(a[2]))
            r.args = tuple(a)
        return True


logging.getLogger("uvicorn.access").addFilter(_TapisLog())
