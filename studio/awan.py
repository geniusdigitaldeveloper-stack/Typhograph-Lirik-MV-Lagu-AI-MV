"""Studio di GitHub: jalankan satu kerja MV dalam GitHub Actions dengan enjin studio yang sama.

  python studio/awan.py perlu <id>    adakah kerja ini perlukan model AI? (tulis ai=true/false ke GITHUB_OUTPUT)
  python studio/awan.py jalan <id>    laksana permintaan dari laman, jana MV, simpan hasil
  python studio/awan.py gagal <id>    tandakan gagal jika larian terhenti di luar kawalan
  python studio/awan.py drive <rid>   senaraikan lagu dalam pautan Google Drive (rid = release draf)
  python studio/awan.py semak         rekod sama ada secret Claude / ElevenLabs sudah dimasukkan
  python studio/awan.py laman <dst>   bina laman statik untuk GitHub Pages

Di mana data disimpan:
  branch studio-data, lagu/<id>/   lagu asal, lirik, gambar, preview
  release mv-<id>                  status kerja (JSON dalam badan release), keadaan kerja (keadaan.tar.gz), video akhir
"""
import base64
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
CABANG = "studio-data"
KEADAAN = "keadaan.tar.gz"
ID = re.compile(r"[a-z0-9-]{3,60}-[0-9a-f]{6}")
BADAN = re.compile(r"<!--studio\n(.*?)\n-->", re.S)
AKTIF = ("jalan", "beratur")


# ---------- GitHub ----------
class GitHub:
    def __init__(self):
        self.repo = os.environ["GITHUB_REPOSITORY"]
        self.api = os.environ.get("GITHUB_API_URL", "https://api.github.com")
        self.token = os.environ.pop("GITHUB_TOKEN")  # dibuang daripada persekitaran: subproses tidak perlukannya

    def minta(self, m, url, badan=None, terima="application/vnd.github+json", jenis="application/json", panjang=None, kunci=True):
        if url.startswith("/"):
            url = f"{self.api}/repos/{self.repo}{url}"
        kepala = {"Accept": terima, "User-Agent": "studio-mv", "Content-Type": jenis}
        if kunci:
            kepala["Authorization"] = f"Bearer {self.token}"
        if panjang is not None:
            kepala["Content-Length"] = str(panjang)
        data = json.dumps(badan).encode() if isinstance(badan, (dict, list)) else badan
        for cuba in range(5):
            if hasattr(data, "seek"):
                data.seek(0)
            try:
                with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=kepala, method=m), timeout=600) as r:
                    b = r.read()
                    return json.loads(b) if b and terima.endswith("json") else b
            except urllib.error.HTTPError as e:
                if cuba == 4 or not (e.code >= 500 or e.code == 429):
                    raise
            except (urllib.error.URLError, TimeoutError, ConnectionError):
                if cuba == 4:
                    raise
            time.sleep(3 * 2 ** cuba)

    def ada(self, *a, **k):
        """Seperti minta(), tetapi None jika tidak wujud."""
        try:
            return self.minta(*a, **k)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            raise

    # release = rekod satu MV
    def keluaran(self, jid):
        return self.minta("GET", f"/releases/tags/mv-{jid}")

    def terbit(self, rel, pap):
        self.minta("PATCH", f"/releases/{rel['id']}", {"name": pap["tajuk"], "body": tulis_badan(pap)})

    def muat_naik(self, rel, nama, fail, jenis):
        for a in self.minta("GET", f"/releases/{rel['id']}/assets?per_page=100"):
            if a["name"] == nama:
                self.minta("DELETE", f"/releases/assets/{a['id']}")
        url = rel["upload_url"].split("{")[0] + "?name=" + urllib.parse.quote(nama)
        with open(fail, "rb") as h:
            return self.minta("POST", url, h, jenis=jenis, panjang=fail.stat().st_size)["browser_download_url"]

    # branch data
    def fail(self, laluan):
        return self.ada("GET", f"/contents/{laluan}?ref={CABANG}", terima="application/vnd.github.raw")

    def senarai(self, laluan):
        return self.ada("GET", f"/contents/{laluan}?ref={CABANG}") or []

    def komit(self, fail, mesej):
        """Tulis beberapa fail dalam satu komit. Laman mungkin menulis serentak, jadi cuba semula jika bertembung."""
        blob = [{"path": p, "mode": "100644", "type": "blob",
                 "sha": self.minta("POST", "/git/blobs", {"content": base64.b64encode(b).decode(), "encoding": "base64"})["sha"]} for p, b in fail.items()]
        for cuba in range(6):
            hujung = self.minta("GET", f"/git/ref/heads/{CABANG}")["object"]["sha"]
            pokok = self.minta("GET", f"/git/commits/{hujung}")["tree"]["sha"]
            baru = self.minta("POST", "/git/trees", {"base_tree": pokok, "tree": blob})["sha"]
            if baru == pokok:
                return
            k = self.minta("POST", "/git/commits", {"message": mesej, "tree": baru, "parents": [hujung]})["sha"]
            try:
                self.minta("PATCH", f"/git/refs/heads/{CABANG}", {"sha": k})
                return
            except urllib.error.HTTPError as e:
                if e.code not in (409, 422) or cuba == 5:
                    raise
                time.sleep(1 + cuba)


def tulis_badan(pap):
    # "<" dan ">" dilepaskan supaya isi tidak boleh menutup komen HTML
    data = json.dumps(pap, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").replace(">", "\\u003e")
    return f"MV lirik **{re.sub(r'[^\w \-]', '', pap['tajuk'])}**, gaya {pap['gaya_nama']}. Dibuat dengan Studio MV Lirik.\n\n<!--studio\n{data}\n-->"


def baca_badan(teks):
    m = BADAN.search((teks or "").replace("\r\n", "\n"))
    return json.loads(m.group(1)) if m else None


# ---------- keadaan kerja ----------
def _ffmpeg(*a):
    subprocess.run(["ffmpeg", "-y", "-v", "error", *map(str, a)], check=True)


def _simpan_dalam_keadaan(rel):
    """Semua kecuali yang boleh dibuat semula daripada lagu asal, atau disimpan di tempat lain."""
    return not (rel.startswith(("renders/", "assets/song.", "lagu-asal.", ".hyperframes")) or rel.endswith((".wav", ".tmp")))


def kemas_keadaan(P, ke):
    v = P / "kerja/vocals16k.wav"
    if v.exists():
        _ffmpeg("-i", v, P / "kerja/vocals16k.flac")
    with tarfile.open(ke, "w:gz", compresslevel=6) as t:
        for f in sorted(P.rglob("*")):
            rel = f.relative_to(P).as_posix()
            if f.is_file() and _simpan_dalam_keadaan(rel):
                t.add(f, rel)


def ambil_lagu(gh, jid, P):
    f = next((x for x in gh.senarai(f"lagu/{jid}") if x["name"].startswith("lagu-asal.")), None)
    if not f:
        raise RuntimeError("Fail lagu tiada dalam branch studio-data.")
    dst = P / f["name"]
    dst.write_bytes(gh.fail(f"lagu/{jid}/{f['name']}"))
    return dst


def pulih(gh, jid, KERJA):
    """Pulihkan folder kerja daripada release. Pulangkan False jika kerja belum pernah dijalankan."""
    rel = gh.keluaran(jid)
    aset = next((a for a in rel["assets"] if a["name"] == KEADAAN), None)
    if not aset:
        return False
    P = KERJA / jid
    P.mkdir(parents=True)
    tmp = KERJA / KEADAAN
    # tanpa token: pautan release dialihkan ke storan luar yang menolak kepala Authorization
    tmp.write_bytes(gh.minta("GET", aset["browser_download_url"], terima="*/*", kunci=False))
    with tarfile.open(tmp) as t:
        t.extractall(P, filter="data")
    tmp.unlink()
    for d in ("assets", "lyrics", "compositions", "renders", "kerja"):
        (P / d).mkdir(exist_ok=True)
    asal = ambil_lagu(gh, jid, P)
    j = json.loads((P / "job.json").read_text(encoding="utf-8"))
    if "rentak" not in j["selesai"]:  # stem vokal / muzik tidak disimpan: ulang dari situ
        j["selesai"] = [k for k in j["selesai"] if k == "bahan"]
    if j.get("audio"):
        dst = P / j["audio"]
        if dst.suffix == asal.suffix.lower():
            shutil.copyfile(asal, dst)
        else:
            _ffmpeg("-i", asal, "-vn", dst)
        _ffmpeg("-i", dst, "-vn", "-ac", "2", "-ar", "44100", P / "kerja/song44.wav")
    if (P / "kerja/vocals16k.flac").exists():
        _ffmpeg("-i", P / "kerja/vocals16k.flac", P / "kerja/vocals16k.wav")
    if j["status"] in AKTIF:
        j["status"] = "gagal"
    (P / "job.json").write_text(json.dumps(j, ensure_ascii=False), encoding="utf-8")
    return True


# ---------- larian ----------
def _tukar_id(gudang, KERJA, lama, baru):
    with gudang.kunci:
        j = gudang.semua.pop(lama)
        os.rename(KERJA / lama, KERJA / baru)
        j["id"] = baru
        gudang.semua[baru] = j
        gudang.simpan(j)


def _dari_drive(gh, jid, d, tmp):
    """Ambil lagu + lirik daripada Drive dan simpan dalam branch data. Selepas itu kerja ini sama seperti muat naik biasa."""
    from app import drive
    d = {**d}
    x = d.pop("drive")
    if any(f["name"].startswith("lagu-asal.") for f in gh.senarai(f"lagu/{jid}")):  # sudah diambil oleh larian terdahulu
        d["lirik"] = d.get("lirik") or (gh.fail(f"lagu/{jid}/lirik.txt") or b"").decode()
        return d
    samb = Path(x["lagu"]["laluan"]).suffix.lower()
    if samb not in drive.AUDIO or not all(re.fullmatch(r"[\w-]{10,}", f["id"]) for f in (x["lagu"], x.get("lirik")) if f):
        raise drive.RalatDrive("Fail Drive tidak dikenali.")
    if not d.get("lirik"):
        if not x.get("lirik"):
            raise drive.RalatDrive("Lirik tidak dijumpai dalam Drive.")
        d["lirik"] = drive.muat_lirik(x["lirik"])
    f = tmp / f"drive{samb}"
    drive.muat_lagu(x["lagu"], f)
    if f.stat().st_size > 35e6 and samb != ".flac":  # WAV besar: FLAC tanpa kehilangan kualiti
        _ffmpeg("-i", f, "-vn", tmp / "drive.flac")
        f, samb = tmp / "drive.flac", ".flac"
    if f.stat().st_size > 70e6:
        raise drive.RalatDrive("Fail lagu terlalu besar untuk disimpan dalam GitHub. Guna MP3.")
    gh.komit({f"lagu/{jid}/lagu-asal{samb}": f.read_bytes(), f"lagu/{jid}/lirik.txt": d["lirik"].encode()}, f"Lagu baharu: {d['tajuk']}")
    for y in tmp.glob("drive.*"):
        y.unlink()
    return d


def laksana(c, gudang, KERJA, gh, jid, ops):
    """Hantar permintaan laman kepada API studio yang sama (semakan input yang sama). Pulangkan mesej ralat atau None."""
    for o in ops:
        op, d = o["op"], o.get("data") or {}
        if op == "cipta":
            if jid in gudang.semua:
                continue
            tmp = KERJA / "muat"
            tmp.mkdir(exist_ok=True)
            if d.get("drive"):
                from app.drive import RalatDrive
                try:
                    d = _dari_drive(gh, jid, d, tmp)
                except RalatDrive as e:
                    return str(e)
            f = ambil_lagu(gh, jid, tmp)
            with open(f, "rb") as h:
                borang = {k: v if isinstance(v, str) else json.dumps(v, ensure_ascii=False) for k, v in d.items()}
                r = c.post("/api/kerja", data={**borang, "mula": "false"}, files={"lagu": (f.name, h)})
            shutil.rmtree(tmp)
            if r.status_code == 201:
                _tukar_id(gudang, KERJA, r.json()["id"], jid)
        elif op == "salin":
            if jid in gudang.semua:
                continue
            r = c.post(f"/api/kerja/{o['asal']}/salin", json={**d, "mula": False})
            if r.status_code == 201:
                _tukar_id(gudang, KERJA, r.json()["id"], jid)
        elif op == "imej":
            b = gh.fail(f"lagu/{jid}/{o['fail']}")
            r = c.post(f"/api/kerja/{jid}/imej", data={"peranan": o["peranan"]}, files={"fail": (Path(o["fail"]).name, b)})
        elif op == "ubah":
            r = c.patch(f"/api/kerja/{jid}", json=d)
        elif op in ("lulus", "semula"):
            r = c.post(f"/api/kerja/{jid}/{op}", **({"json": d} if d else {}))
            if op == "semula" and r.status_code == 409:
                continue  # sudah berjalan, atau tiada apa-apa berubah
        else:
            return f"Permintaan tidak dikenali: {op}"
        if r.status_code >= 400:
            m = r.json().get("detail")
            return m if isinstance(m, str) else "; ".join(x.get("msg", "") for x in m)
    return None


def jalan(jid):
    gh = GitHub()
    rel = gh.keluaran(jid)
    pap = baca_badan(rel["body"])
    if pap["status"] != "beratur":
        print("Tiada kerja menunggu. Mungkin sudah dilaksanakan oleh larian sebelum ini.")
        return
    mula, had = time.time(), float(os.environ.get("STUDIO_HAD_MINIT", 325)) * 60
    tugas, ops = pap.get("tugas"), pap.get("permintaan") or []
    tambah = {"tugas": tugas, "run": f"{os.environ.get('GITHUB_SERVER_URL', 'https://github.com')}/{gh.repo}/actions/runs/{os.environ.get('GITHUB_RUN_ID', '')}"}

    os.environ.setdefault("STUDIO_WORKERS", "3")  # 4 CPU / 16 GB, sama seperti resipi render dalam skill
    from app import tetapan as T
    if not os.environ.get("CLAUDE_CODE_OAUTH_TOKEN"):
        os.environ.pop("CLAUDE_CODE_OAUTH_TOKEN", None)
    T.simpan_tetapan({"sumber_claude": T.LANGGANAN if "CLAUDE_CODE_OAUTH_TOKEN" in os.environ else ""})
    T.KERJA.mkdir(parents=True, exist_ok=True)
    pulih(gh, jid, T.KERJA)
    asal = next((o["asal"] for o in ops if o["op"] == "salin"), None)
    if asal:
        if not ID.fullmatch(asal):
            sys.exit("id asal tidak sah")
        pulih(gh, asal, T.KERJA)

    from fastapi.testclient import TestClient

    from app.pelayan import app, gudang, papar
    c = TestClient(app, headers={"Authorization": f"Bearer {T.kunci_pemilik()}"})
    ralat = laksana(c, gudang, T.KERJA, gh, jid, ops)
    j = gudang.semua.get(jid)
    if not j:  # lagu / lirik ditolak: kekalkan permintaan supaya boleh dibetulkan di laman
        gh.terbit(rel, {**pap, "status": "gagal", "ralat": ralat, "dikemas": time.time(), **tambah})
        print("Ditolak:", ralat)
        return
    P = T.KERJA / jid

    batal = tamat = False
    akhir, lepas = None, 0
    while j["status"] in AKTIF:
        kini = (j["status"], j["langkah"])
        if kini != akhir or time.time() - lepas > 30:
            akhir, lepas = kini, time.time()
            print(f"{j['status']} {j['langkah'] or ''} {'' if j['kemajuan'] is None else str(j['kemajuan']) + '%'}", flush=True)
            gh.terbit(rel, {**papar(j, True), "pautan": pap.get("pautan") or {}, "permintaan": ops, **tambah})
            if not batal and tugas and (gh.fail(f"lagu/{jid}/batal") or b"").decode().strip() == tugas:
                batal = True
            if not tamat and time.time() - mula > had:
                tamat = True
            if batal or tamat:
                c.post(f"/api/kerja/{jid}/batal")
        time.sleep(2)
    time.sleep(1)  # pekerja menyimpan job.json selepas status bertukar
    if tamat and j["status"] == "batal":
        j.update(status="gagal", ralat="Kerja melebihi had masa GitHub (6 jam). Pilih kualiti 1080p, kemudian sambung semula.")
        gudang.simpan(j)

    # simpan hasil dahulu, kemudian baru umumkan status akhir
    fail = {f"lagu/{jid}/lirik.txt": (j.get("lirik") or "").encode()}
    if asal:
        lagu = next(P.glob("lagu-asal.*"))
        fail[f"lagu/{jid}/{lagu.name}"] = lagu.read_bytes()
    pautan = {**(pap.get("pautan") or {})}
    pra, bing = P / "renders/preview.mp4", P / "renders/bingkai.jpg"
    if j.get("preview") and pra.exists():
        kecil = P / "renders/preview-web.mp4"  # salinan 720p untuk telefon; fail kecil supaya branch data tidak membengkak
        _ffmpeg("-i", pra, "-vf", "scale='if(gt(iw,ih),1280,-2)':'if(gt(iw,ih),-2,1280)'", "-c:v", "libx264", "-crf", "25", "-preset", "slow",
                "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", kecil)
        fail[f"lagu/{jid}/preview.mp4"], fail[f"lagu/{jid}/bingkai.jpg"] = kecil.read_bytes(), bing.read_bytes()
        pautan.update(preview=f"lagu/{jid}/preview.mp4", bingkai=f"lagu/{jid}/bingkai.jpg", v=int(time.time()))
    vid = P / "renders/video.mp4"
    if j.get("video") and vid.exists():
        pautan["video"] = gh.muat_naik(rel, f"{j['slug']}.mp4", vid, "video/mp4")
    gh.komit(fail, f"{j['tajuk']}: {j['status']}")
    ke = T.KERJA / KEADAAN
    kemas_keadaan(P, ke)
    gh.muat_naik(rel, KEADAAN, ke, "application/gzip")
    if not j.get("video"):
        pautan.pop("video", None)
    if not j.get("preview"):
        pautan.pop("preview", None)
    gh.terbit(rel, {**papar(j, True), "pautan": pautan, "mesej": ralat, **tambah})
    print("Selesai:", j["status"], j["ralat"] or ralat or "")


def perlu(jid):
    gh = GitHub()
    pap = baca_badan(gh.keluaran(jid)["body"])
    ops = pap.get("permintaan") or []
    siap = {x["id"] for x in pap["langkah_senarai"] if x["siap"]}
    ai = not any(o["op"] == "salin" for o in ops) and "selaras" not in siap or any("lirik" in (o.get("data") or {}) for o in ops)
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
        f.write(f"ai={'true' if ai else 'false'}\n")


def gagal(jid):
    gh = GitHub()
    rel = gh.keluaran(jid)
    pap = baca_badan(rel["body"])
    if pap["status"] in AKTIF:
        pap.update(status="gagal", ralat="Komputer GitHub terhenti sebelum kerja siap. Tekan Sambung semula.", kemajuan=None, dikemas=time.time(),
                   run=f"{os.environ.get('GITHUB_SERVER_URL', 'https://github.com')}/{gh.repo}/actions/runs/{os.environ.get('GITHUB_RUN_ID', '')}")
        gh.terbit(rel, pap)


def drive(rid):
    """Jawab permintaan "Semak pautan". Pautan folder berada dalam release draf, yang hanya boleh dilihat oleh pemilik repo:
    jangan cetak pautan, id fail atau ralat mentah, kerana log Actions repo public boleh dibaca sesiapa."""
    from app import drive as D
    gh = GitHub()
    rel = gh.minta("GET", f"/releases/{int(rid)}")
    if not rel.get("draft") or not rel["tag_name"].startswith("drive-"):
        sys.exit("bukan permintaan Drive")
    b = json.loads(rel["body"])
    try:
        hasil = {"lagu": D.semak(b["url"], b.get("url_lirik"))[:100]}
    except D.RalatDrive as e:
        hasil = {"ralat": str(e)}
    except Exception as e:  # noqa: BLE001
        hasil = {"ralat": f"Google Drive tidak dapat dibaca ({type(e).__name__}). Cuba semula."}
    gh.minta("PATCH", f"/releases/{rel['id']}", {"body": json.dumps(hasil, ensure_ascii=False)})
    print("Selesai:", "ralat" if "ralat" in hasil else f"{len(hasil['lagu'])} lagu")


def semak():
    ada = lambda *n: any(os.environ.get(x) for x in n)  # noqa: E731
    s = {"claude": ada("CLAUDE_CODE_OAUTH_TOKEN", "ANTHROPIC_API_KEY"), "elevenlabs": ada("ELEVENLABS_API_KEY")}
    GitHub().komit({"studio.json": (json.dumps(s) + "\n").encode()}, "Semak sambungan")
    print(s)


def laman(dst):
    """Laman yang sama seperti studio tempatan, tetapi bercakap terus dengan GitHub (web/awan.js)."""
    import tempfile
    os.environ.setdefault("STUDIO_DATA", tempfile.mkdtemp())
    from app import tetapan as T
    from app.pelayan import WEB, senarai_gaya
    dst = Path(dst)
    shutil.copytree(WEB, dst, dirs_exist_ok=True)
    info = senarai_gaya({"peranan": "pemilik"})
    for g in info["gaya"]:
        g["gambar"] = [x.lstrip("/") for x in g["gambar"]]  # Pages: laman berada dalam subfolder
    info["kualiti_awal"] = "1080p"  # GitHub Actions: 4 CPU sahaja
    T.tulis_json(dst / "gaya.json", info)
    f = dst / "index.html"
    s = f.read_text(encoding="utf-8")
    tanda = '<meta name="viewport"'
    if tanda not in s:
        sys.exit("index.html berubah: tag viewport tidak dijumpai")
    # Versi = cap isi laman. app.js membandingkannya dengan versi.json dan memuat semula aplikasi yang sudah dipasang.
    cap = lambda *fail: hashlib.sha256(b"".join(x.read_bytes() for x in fail)).hexdigest()[:12]  # noqa: E731
    versi = cap(*sorted(x for x in dst.rglob("*") if x.is_file() and x.name != "versi.json"))
    s = s.replace(tanda, f'<meta name="studio-awan" content="{os.environ["GITHUB_REPOSITORY"]}">\n<meta name="studio-versi" content="{versi}">\n{tanda}', 1)
    s = re.sub(r'(src|href)="((?:app\.js|gaya\.css))"', rf'\1="\2?v={versi}"', s)
    # Alamat ikon berubah hanya bila gambarnya berubah: begitulah Android dan PC mengesan logo baharu
    ikon = lambda t: re.sub(r'"(ikon[\w-]*\.(?:svg|png))"', lambda m: f'"{m[1]}?v={cap(dst / m[1])}"', t)  # noqa: E731
    f.write_text(ikon(s), encoding="utf-8")
    m = dst / "manifest.webmanifest"
    m.write_text(ikon(m.read_text(encoding="utf-8")), encoding="utf-8")
    T.tulis_json(dst / "versi.json", {"versi": versi})


if __name__ == "__main__":
    arah, *arg = sys.argv[1:] or ["?"]
    if arah in ("perlu", "jalan", "gagal") and not (arg and ID.fullmatch(arg[0])):
        sys.exit("id kerja tidak sah")
    {"perlu": perlu, "jalan": jalan, "gagal": gagal, "drive": drive, "semak": semak, "laman": laman}.get(arah, lambda *_: sys.exit(__doc__))(*arg)
