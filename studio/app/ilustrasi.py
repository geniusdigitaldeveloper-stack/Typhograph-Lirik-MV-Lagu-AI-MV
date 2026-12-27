"""Ilustrasi untuk gaya Lukisan / Akuarel: pustaka sedia ada, imej muat naik, atau ElevenLabs."""
import json
import shutil
import time
import urllib.error
import urllib.request

from .gaya import PERANAN, PUSTAKA, contoh

API = "https://api.elevenlabs.io/v1/flows/image"


class RalatIlustrasi(Exception):
    pass


def simpan_jpeg(src, dst):
    from PIL import Image, ImageOps
    Image.MAX_IMAGE_PIXELS = 80_000_000
    try:
        with Image.open(src) as im:
            im = ImageOps.exif_transpose(im).convert("RGB")
            im.thumbnail((3840, 3840))
            im.save(dst, "JPEG", quality=91)
    except Exception as e:
        raise RalatIlustrasi(f"Imej tidak dapat dibaca: {getattr(src, 'name', src)}") from e


def simpan_png(src, dst):
    from PIL import Image
    Image.MAX_IMAGE_PIXELS = 80_000_000
    try:
        with Image.open(src) as im:
            im = im.convert("RGBA")
            im.thumbnail((1200, 1200))
            im.save(dst, "PNG")
    except Exception as e:
        raise RalatIlustrasi("Logo tidak dapat dibaca. Guna PNG atau JPG.") from e


def pustaka(gaya, P):
    """Salin ilustrasi sedia ada; pulangkan {id: src}."""
    d = P / "assets/scenes"
    d.mkdir(parents=True, exist_ok=True)
    out = {}
    for iid, (fail, _) in PUSTAKA[gaya]["imej"].items():
        shutil.copyfile(contoh(gaya) / "assets/scenes" / fail, d / fail)
        out[iid] = f"assets/scenes/{fail}"
    return out


def lengkapkan(peta):
    """Isi peranan yang tiada imej dengan imej yang paling hampir."""
    ganti = {"intro": ("verse", "chorus"), "verse": ("intro", "pre"), "pre": ("verse", "bridge"),
             "chorus": ("pre", "verse"), "bridge": ("pre", "verse")}
    ada = dict(peta)
    if not ada:
        raise RalatIlustrasi("Tiada ilustrasi.")
    for p in PERANAN:
        if p not in ada:
            ada[p] = next((peta[q] for q in ganti[p] if q in peta), next(iter(peta.values())))
    return ada


def _minta(url, kunci, badan=None):
    req = urllib.request.Request(url, data=json.dumps(badan).encode() if badan else None,
                                 headers={"xi-api-key": kunci, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        isi = e.read(2000).decode("utf-8", "replace")
        tip = {401: "API key ElevenLabs tidak sah.", 402: "Pelan ElevenLabs Pro atau lebih tinggi diperlukan untuk API imej.",
               403: "API key ElevenLabs tiada kebenaran Image & Video."}.get(e.code, "")
        if "model_access_denied" in isi:
            tip = "Model imej ini belum dibuka untuk akaun ElevenLabs. Tukar model dalam Tetapan (cth. gemini-3-pro-image)."
        raise RalatIlustrasi(f"ElevenLabs ({e.code}): {tip or isi[:300]}") from e
    except (urllib.error.URLError, TimeoutError) as e:
        raise RalatIlustrasi(f"ElevenLabs tidak dapat dihubungi: {e}") from e


def jana(prompt, kunci, model, dst, berhenti=lambda: False):
    """Jana satu imej (guna kredit ElevenLabs), tunggu siap, simpan JPEG."""
    badan = {"model_id": model, "prompt": prompt, "aspect_ratio": "16:9"}
    if model == "bytedance-seedream-5-lite":
        badan["resolution"] = "3K"
    elif model == "bytedance-seedream-5-pro":
        badan["resolution"] = "2K"
    gid = _minta(API, kunci, badan)["id"]
    had, jeda = time.time() + 600, 3
    while time.time() < had and not berhenti():
        time.sleep(jeda)
        jeda = min(10, jeda + 1)
        r = _minta(f"{API}/{gid}", kunci)
        if r["status"] == "failed":
            raise RalatIlustrasi(f"ElevenLabs gagal: {r.get('error_message') or r.get('failure_reason')}")
        if r["status"] == "completed":
            tmp = dst.with_suffix(".muat")
            try:
                with urllib.request.urlopen(r["content_url"], timeout=120) as h, open(tmp, "wb") as f:
                    shutil.copyfileobj(h, f)
                simpan_jpeg(tmp, dst)
            finally:
                tmp.unlink(missing_ok=True)
            return
    raise RalatIlustrasi("Ilustrasi ElevenLabs mengambil masa terlalu lama.")
