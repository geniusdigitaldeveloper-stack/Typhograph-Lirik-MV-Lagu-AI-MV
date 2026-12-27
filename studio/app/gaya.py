"""Gaya MV. Setiap gaya mengambil tetapan rupa TERUS daripada projek contoh yang sudah diluluskan, dan
dibina dengan skrip skill yang sama, supaya hasil lagu baharu serupa dengan MV terdahulu."""
import json
import re
import shutil

from .tetapan import PROJEK, SKRIP, STUDIO, baca_json

# kunci mv.config.json yang menentukan rupa (bukan lagu)
KUNCI_RUPA = ("style", "preset", "background", "fps", "width", "height", "look", "instrumentalGap", "popupEvery",
              "keywordScale", "layout", "wrapPx", "camera", "fonts")
KUNCI_LAGU = ("scenes", "title", "seal", "captions", "brand", "quotes", "logo", "calli", "cornerLogo")

GAYA = {
    "tipografi": {
        "nama": "Tipografi", "contoh": "anugerah-hati", "mv": "Anugerah Hati", "enjin": "typo",
        "ringkas": "Editor kod gelap 3D condong, kamera hidup, lampu konsert dan gegaran setiap chorus.",
        "format": ["youtube"], "kualiti": "4k30"},
    "tipografi-mawar": {
        "nama": "Tipografi Mawar", "contoh": "berbunga-kembali", "mv": "Berbunga Kembali", "enjin": "typo",
        "ringkas": "Tipografi pink cerah, kelopak mawar berterbangan, chorus gelap dengan lampu pink.",
        "format": ["youtube"], "kualiti": "2k60"},
    "tipografi-cerah": {
        "nama": "Tipografi Cerah", "contoh": "masih-menanti", "mv": "Masih Menanti", "enjin": "typo",
        "ringkas": "Editor lurus: verse cerah, pre-chorus senja, chorus gelap dengan bass DJ.",
        "format": ["youtube", "tiktok"], "contoh_tiktok": "masih-menanti-tiktok", "kualiti": "4k30"},
    "spectrum": {
        "nama": "Audio Spectrum", "contoh": "akhirnya-kau-mengerti", "mv": "Akhirnya Kau Mengerti", "enjin": "spectrum",
        "ringkas": "Meja hitam berkilat, spectrum bass pink sebenar, huruf cecair dan lirik hijau LCD.",
        "format": ["youtube"], "kualiti": "2k50"},
    "lukisan": {
        "nama": "Lukisan", "contoh": "la-takabbur", "mv": "La Takabbur", "enjin": "canvas",
        "ringkas": "Lukisan digital cerah (masjid, serambi, taman) dengan lirik serif dan garis emas. Kamera statik.",
        "format": ["youtube"], "kualiti": "4k30"},
    "akuarel": {
        "nama": "Akuarel", "contoh": "permata-camar", "mv": "Permata Camar", "enjin": "canvas",
        "ringkas": "Lukisan cat air dengan lirik tulisan tangan dakwat emas. Kamera statik.",
        "format": ["youtube"], "kualiti": "4k30"},
}

# ilustrasi sedia ada (daripada MV terdahulu) dan peranan asalnya
PERANAN = ("intro", "verse", "pre", "chorus", "bridge")
PUSTAKA = {
    "lukisan": {
        "imej": {
            "bg-mosque": ("mosque.jpg", "masjid putih, kolam pantulan, pokok sipres, langit pagi"),
            "bg-courtyard": ("courtyard.jpg", "serambi gerbang putih, jubin zellige, pancutan kecil"),
            "bg-garden": ("garden.jpg", "taman Andalusia, pokok oren, mawar, saluran air, cahaya senja"),
            "bg-backbite": ("backbite.jpg", "dua orang berbisik mengumpat, seorang lagi bersedih"),
            "bg-forgive": ("forgive.jpg", "bermaafan dan berbaik semula"),
        },
        "peta": {"intro": "bg-mosque", "verse": "bg-mosque", "pre": "bg-courtyard", "chorus": "bg-garden", "bridge": "bg-mosque"}},
    "akuarel": {
        "imej": {
            "bg-sea": ("sea.jpg", "pantai subuh, burung camar, masjid jauh"),
            "bg-quran": ("quran.jpg", "budak lelaki mengaji bersama ustaz dalam masjid"),
            "bg-walk": ("walk.jpg", "budak lelaki berjalan bersama penjaga di tepi laut"),
            "bg-grad": ("grad.jpg", "budak lelaki berjubah graduasi melambung topi"),
        },
        "peta": {"intro": "bg-sea", "verse": "bg-quran", "pre": "bg-walk", "chorus": "bg-grad", "bridge": "bg-walk"}},
}
GLINTS_ASAL = {"bg-mosque": [150, 822, 1770, 1020]}  # kilauan air, hanya untuk imej masjid asal

FON_ARAB = {"amiri": "Amiri (seperti La Takabbur)", "naskh": "Noto Naskh Arabic", "kufi": "Noto Kufi Arabic"}

KUALITI = {
    "1080p": {"nama": "1080p", "arg": ["--quality", "delivery"]},
    "4k30": {"nama": "4K 30fps", "arg": ["--resolution", "4k", "--fps", "30", "--quality", "delivery"]},
    "2k50": {"nama": "2K 50fps", "arg": ["--resolution", "landscape-1440p", "--fps", "50", "--quality", "delivery"]},
    "2k60": {"nama": "2K 60fps", "arg": ["--resolution", "landscape-1440p", "--fps", "60", "--quality", "delivery"]},
}


def contoh(gaya, format_="youtube"):
    g = GAYA[gaya]
    slug = g["contoh_tiktok"] if format_ == "tiktok" else g["contoh"]
    return PROJEK / slug


def rupa(gaya, format_="youtube"):
    """Tetapan rupa daripada projek contoh, tanpa apa-apa yang khusus untuk lagu itu."""
    asal = baca_json(contoh(gaya, format_) / "mv.config.json")
    r = {k: json.loads(json.dumps(asal[k])) for k in KUNCI_RUPA if k in asal}
    for k in KUNCI_LAGU:
        r.get("look", {}).pop(k, None)
    if "look" in r:
        r["look"].get("fx", {}).pop("glints", None)
    return r


def leksikon():
    """Gabungan warna syntax dan keyword semua MV terdahulu (dipakai bila tiada API key Claude)."""
    warna, kw = {}, set()
    for f in sorted(PROJEK.glob("*/mv.config.json")):
        c = baca_json(f)
        for cls, ws in (c.get("syntax") or {}).items():
            for w in ws:
                warna.setdefault(w.lower(), cls)
        kw |= {w.lower() for w in c.get("chorusKeywords") or []}
    return warna, kw


def salin_aset(gaya, format_, P, fon_arab="amiri"):
    """Salin fon dan sprite daripada projek contoh (aset sama = rupa sama)."""
    src = contoh(gaya, format_) / "assets"
    for sub in ("fonts", "bokeh", "lights", "petals"):
        shutil.rmtree(P / "assets" / sub, ignore_errors=True)
        if (src / sub).is_dir():
            shutil.copytree(src / sub, P / "assets" / sub)
    if gaya in PUSTAKA and fon_arab != "amiri":
        # pentas melukis teks Arab dengan nama fon "Amiri": letak fon pilihan pada nama fail yang sama
        for w in ("400", "700"):
            dst = P / "assets/fonts" / f"Amiri-Arabic-{w}.woff2"
            shutil.copyfile(STUDIO / "fon" / f"noto-{fon_arab}-arabic-{w}.woff2", dst)
    shutil.copyfile(contoh(gaya, format_) / "hyperframes.json", P / "hyperframes.json")


def skrip_bina(gaya):
    return SKRIP / {"typo": "build_mv.mjs", "spectrum": "build_spectrum_mv.mjs", "canvas": "build_canvas_mv.mjs"}[GAYA[gaya]["enjin"]]


def peranan_bahagian(nama, kind):
    if kind in ("chorus", "pre"):
        return kind
    return "bridge" if re.search(r"bridge|jambatan", nama, re.I) else "verse"


def senarai():
    return [{"id": k, **{x: g[x] for x in ("nama", "mv", "ringkas", "format", "kualiti")},
             "ilustrasi": k in PUSTAKA, "gambar": [f"/gaya/{k}-{i}.jpg" for i in (1, 2, 3)],
             "contoh": f"projects/{g['contoh']}"} for k, g in GAYA.items()]


