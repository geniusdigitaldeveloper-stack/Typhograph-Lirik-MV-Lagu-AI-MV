"""Ambil lagu + lirik daripada pautan Google Drive (perkongsian "Sesiapa yang mempunyai pautan")."""
import io
import re
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from pathlib import PurePosixPath
from xml.etree import ElementTree

AUDIO = {".mp3", ".wav", ".m4a", ".aac", ".flac", ".ogg"}
TEKS = {".txt", ".docx", ".md", ".lrc"}
MAKS_LAGU = 200 * 1024 * 1024
MAKS_LIRIK = 5 * 1024 * 1024
TIP = 'Pastikan perkongsian Drive ditetapkan kepada "Sesiapa yang mempunyai pautan" (Anyone with the link).'


class RalatDrive(Exception):
    pass


def kenal(url):
    """(jenis, id): jenis = folder | fail | dokumen. Hanya hos Google dibenarkan."""
    u = urllib.parse.urlparse((url or "").strip())
    if u.scheme != "https" or u.hostname not in ("drive.google.com", "docs.google.com"):
        raise RalatDrive("Pautan mesti daripada drive.google.com atau docs.google.com.")
    for pola, jenis in ((r"/folders/([\w-]{10,})", "folder"), (r"/document/(?:u/\d+/)?d/([\w-]{10,})", "dokumen"),
                        (r"/file/(?:u/\d+/)?d/([\w-]{10,})", "fail")):
        m = re.search(pola, u.path)
        if m:
            return jenis, m.group(1)
    q = urllib.parse.parse_qs(u.query).get("id", [""])[0]
    if re.fullmatch(r"[\w-]{10,}", q):
        return "fail", q
    raise RalatDrive("Pautan Drive tidak dikenali. Guna pautan folder, fail lagu atau Google Doc.")


def _kunci_nama(nama):
    s = unicodedata.normalize("NFKD", PurePosixPath(nama).stem.lower())
    s = re.sub(r"\b(lirik|lyrics?|lagu|song|final|audio|master|mp3)\b", " ", s)
    return re.sub(r"[^a-z0-9]+", "", s)


def _tajuk(nama):
    s = re.sub(r"[_]+", " ", PurePosixPath(nama).stem)
    s = re.sub(r"\s*[-(\[]?\s*(final|master|audio|mp3)\s*[)\]]?\s*$", "", s, flags=re.I)
    return re.sub(r"^\d+[\s.)-]+", "", s).strip() or "Lagu"


def pasangkan(fail):
    """fail: [{id, laluan}] → [{tajuk, lagu, lirik|None}]; padan ikut subfolder dan nama."""
    lagu = [f for f in fail if PurePosixPath(f["laluan"]).suffix.lower() in AUDIO]
    # Google Doc tersenarai tanpa sambungan
    teks = [f for f in fail if PurePosixPath(f["laluan"]).suffix.lower() in TEKS or not PurePosixPath(f["laluan"]).suffix]
    hasil, guna = [], set()
    for a in lagu:
        induk = str(PurePosixPath(a["laluan"]).parent)
        dekat = [t for t in teks if str(PurePosixPath(t["laluan"]).parent) == induk and t["id"] not in guna]
        ka = _kunci_nama(a["laluan"])
        padan = [t for t in dekat if _kunci_nama(t["laluan"]) and (_kunci_nama(t["laluan"]) in ka or ka in _kunci_nama(t["laluan"])) and ka]
        padan.sort(key=lambda t: abs(len(_kunci_nama(t["laluan"])) - len(ka)))
        nlagu = sum(1 for b in lagu if str(PurePosixPath(b["laluan"]).parent) == induk)
        pilih = padan[0] if padan else (dekat[0] if nlagu == 1 and len(dekat) == 1 else None)
        if pilih:
            guna.add(pilih["id"])
        tajuk = PurePosixPath(a["laluan"]).name
        hasil.append({"tajuk": _tajuk(tajuk), "lagu": a, "lirik": pilih})
    return hasil


def senarai_folder(fid):
    import gdown
    try:
        r = gdown.download_folder(id=fid, skip_download=True, quiet=True, timeout=30, use_cookies=False)
    except Exception as e:  # gdown melempar pelbagai jenis ralat rangkaian / akses
        raise RalatDrive(f"Folder Drive tidak dapat dibuka. {TIP} ({type(e).__name__})") from e
    if not r:
        raise RalatDrive(f"Folder Drive kosong atau tidak dapat dibuka. {TIP}")
    return [{"id": f.id, "laluan": f.path.replace("\\", "/")} for f in r]


def _buka(url, maks):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            data = r.read(maks + 1)
            nama = r.headers.get("Content-Disposition") or ""
            jenis = r.headers.get_content_type()
    except (urllib.error.URLError, TimeoutError) as e:
        raise RalatDrive(f"Fail Drive tidak dapat dimuat turun. {TIP} ({e})") from e
    if len(data) > maks:
        raise RalatDrive("Fail terlalu besar.")
    m = re.search(r"filename\*=UTF-8''([^;]+)", nama)
    if m:
        nama = urllib.parse.unquote(m.group(1))
    else:
        m = re.search(r'filename="([^"]+)"', nama)
        nama = m.group(1) if m else ""
    return data, nama, jenis


def nama_fail(fid):
    """Nama fail satu pautan, tanpa memuat turun semuanya."""
    req = urllib.request.Request(f"https://drive.google.com/file/d/{fid}/view", headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            html = r.read(400_000).decode("utf-8", "replace")
    except (urllib.error.URLError, TimeoutError) as e:
        raise RalatDrive(f"Fail Drive tidak dapat dibuka. {TIP} ({e})") from e
    m = re.search(r'<meta property="og:title" content="([^"]+)"', html)
    if not m:
        raise RalatDrive(f"Fail Drive tidak dapat dibuka. {TIP}")
    import html as h
    return h.unescape(m.group(1))


def semak(url, url_lirik=None):
    """Senarai lagu dalam pautan: [{tajuk, lagu:{id,laluan}, lirik:{id,laluan}|None}]"""
    jenis, fid = kenal(url)
    if jenis == "folder":
        lagu = pasangkan(senarai_folder(fid))
        if not lagu:
            raise RalatDrive("Tiada fail lagu (MP3, WAV, M4A) dijumpai dalam folder itu.")
    elif jenis == "fail":
        nama = nama_fail(fid)
        if PurePosixPath(nama).suffix.lower() not in AUDIO:
            raise RalatDrive(f'"{nama}" bukan fail lagu. Beri pautan folder, atau pautan fail lagu.')
        lagu = [{"tajuk": _tajuk(nama), "lagu": {"id": fid, "laluan": nama}, "lirik": None}]
    else:
        raise RalatDrive("Itu pautan dokumen lirik. Beri pautan folder atau fail lagu, dan letak dokumen pada pautan lirik.")
    if url_lirik:
        j, lid = kenal(url_lirik)
        if j == "folder":
            raise RalatDrive("Pautan lirik mesti satu fail atau Google Doc, bukan folder.")
        if len(lagu) != 1:
            raise RalatDrive("Pautan lirik hanya boleh digunakan bila ada satu lagu.")
        lagu[0]["lirik"] = {"id": lid, "laluan": "" if j == "dokumen" else nama_fail(lid)}
    return lagu


def muat_lagu(f, ke):
    import gdown
    ke = str(ke)
    try:
        r = gdown.download(id=f["id"], output=ke, quiet=True, use_cookies=False, timeout=60)
    except Exception as e:
        raise RalatDrive(f"Lagu tidak dapat dimuat turun. {TIP} ({type(e).__name__})") from e
    if not r:
        raise RalatDrive(f"Lagu tidak dapat dimuat turun. {TIP}")
    return r


def muat_lirik(f):
    """Teks lirik daripada .txt / .docx / Google Doc."""
    samb = PurePosixPath(f["laluan"]).suffix.lower()
    if samb in TEKS:
        data, _, jenis = _buka(f"https://drive.usercontent.google.com/download?id={f['id']}&export=download&confirm=t", MAKS_LIRIK)
        if jenis == "text/html":
            raise RalatDrive(f"Fail lirik tidak dapat dibuka. {TIP}")
    else:
        data, _, jenis = _buka(f"https://docs.google.com/document/d/{f['id']}/export?format=txt", MAKS_LIRIK)
        if jenis != "text/plain":
            raise RalatDrive(f"Google Doc lirik tidak dapat dibuka. {TIP}")
        samb = ".txt"
    return teks_lirik(data, samb)


def teks_lirik(data, samb):
    if samb == ".docx" or data[:4] == b"PK\x03\x04":
        W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                info = z.getinfo("word/document.xml")
                if info.file_size > 20 * 1024 * 1024:
                    raise RalatDrive("Dokumen lirik terlalu besar.")
                akar = ElementTree.fromstring(z.read(info))
        except (zipfile.BadZipFile, KeyError, ElementTree.ParseError) as e:
            raise RalatDrive("Fail Word lirik rosak atau tidak dikenali.") from e
        baris = []
        for p in akar.iter(f"{W}p"):
            baris.append("".join((n.text or "") if n.tag == f"{W}t" else "\n" if n.tag == f"{W}br" else "" for n in p.iter()))
        s = "\n".join(baris)
    else:
        for kod in ("utf-8-sig", "utf-16" if data[:2] in (b"\xff\xfe", b"\xfe\xff") else "utf-8", "cp1252"):
            try:
                s = data.decode(kod)
                break
            except UnicodeDecodeError:
                continue
        else:
            raise RalatDrive("Fail lirik tidak dapat dibaca. Simpan sebagai .txt UTF-8.")
    if samb == ".lrc":
        s = re.sub(r"\[\d+:\d+(?:[.:]\d+)?\]", "", s)
    return s
