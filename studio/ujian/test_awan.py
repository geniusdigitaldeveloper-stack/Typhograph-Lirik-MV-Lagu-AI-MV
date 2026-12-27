"""Studio di GitHub (awan.py) dengan GitHub tiruan: tanpa internet, tanpa render."""
import json
import os
import shutil
import sys
import wave
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import awan  # noqa: E402
from github_tiruan import REPO, Tiruan  # noqa: E402
from test_studio import LIRIK, PEMILIK, siapkan  # noqa: E402  (menetapkan STUDIO_DATA sementara)

from app import pelayan, saluran as S, tetapan as T  # noqa: E402

JID = "lagu-uji-abc123"


@pytest.fixture
def g(monkeypatch):
    s = Tiruan()
    for k, v in {"GITHUB_REPOSITORY": REPO, "GITHUB_API_URL": s.url, "GITHUB_TOKEN": "token-uji"}.items():
        monkeypatch.setenv(k, v)
    s.ref["heads/studio-data"] = s.simpan({"tree": s.simpan({}), "parents": [], "message": "mula"})
    gh = awan.GitHub()
    yield s, gh
    s.shutdown()
    pelayan.gudang.semua.pop(JID, None)
    shutil.rmtree(T.KERJA / JID, ignore_errors=True)


def rekod(gh, **u):
    pap = {"id": JID, "tajuk": "Lagu <!-- Uji -->", "gaya_nama": "Tipografi", "status": "beratur", "tugas": "t1", "pautan": {},
           "langkah_senarai": [{"id": k, "nama": n, "siap": False} for k, n in S.LANGKAH], **u}
    gh.minta("POST", "/releases", {"tag_name": f"mv-{JID}", "name": "x", "body": awan.tulis_badan(pap)})
    return pap


def test_badan_release_selamat():
    p = {"tajuk": "A --> <b>", "gaya_nama": "Tipografi", "lirik": "satu\n-->\ndua"}
    b = awan.tulis_badan(p)
    assert b.count("-->") == 1 and awan.baca_badan(b) == p and awan.baca_badan("nota biasa") is None


def test_token_tidak_diwarisi_subproses(g):
    assert "GITHUB_TOKEN" not in os.environ


def test_perlu_ai(g, monkeypatch, tmp_path):
    _, gh = g
    out = tmp_path / "o"
    monkeypatch.setenv("GITHUB_OUTPUT", str(out))

    def cuba(**u):
        out.write_text("")
        monkeypatch.setenv("GITHUB_TOKEN", "token-uji")
        gh.terbit(gh.keluaran(JID), {**asal, **u})
        awan.perlu(JID)
        return out.read_text().strip()
    asal = rekod(gh)
    siap = [{"id": k, "nama": n, "siap": True} for k, n in S.LANGKAH]
    assert cuba(permintaan=[{"op": "cipta", "data": {"lirik": LIRIK}}]) == "ai=true"
    assert cuba(langkah_senarai=siap, permintaan=[{"op": "lulus"}]) == "ai=false"
    assert cuba(langkah_senarai=siap, permintaan=[{"op": "ubah", "data": {"lirik": LIRIK}}]) == "ai=true"
    assert cuba(permintaan=[{"op": "salin", "asal": "lain-abc123", "data": {}}]) == "ai=false"


def test_permintaan_disemak_seperti_api(g, monkeypatch):
    from fastapi.testclient import TestClient
    monkeypatch.setattr(pelayan.gudang, "beratur", lambda j: j.update(status="beratur"))
    _, gh = g
    gh.komit({f"lagu/{JID}/lagu-asal.mp3": b"ID3xxxx"}, "lagu")
    c = TestClient(pelayan.app, headers=PEMILIK)
    data = {"tajuk": "Lagu Uji", "lirik": LIRIK, "gaya": "tipografi", "format": "youtube", "kualiti": "1080p", "auto": False, "bahasa": "ms", "pilihan": {}}
    jalan = lambda *ops: awan.laksana(c, pelayan.gudang, T.KERJA, gh, JID, ops)  # noqa: E731
    assert "pendek" in jalan({"op": "cipta", "data": {**data, "lirik": "satu"}})
    assert JID not in pelayan.gudang.semua
    assert jalan({"op": "cipta", "data": data}, {"op": "semula"}) is None
    j = pelayan.gudang.semua[JID]
    assert j["status"] == "beratur" and j["kualiti"] == "1080p" and (T.KERJA / JID / "lagu-asal.mp3").read_bytes() == b"ID3xxxx"
    siapkan(j)
    assert "tidak wujud" in jalan({"op": "ubah", "data": {"timing": {"L99": {"mula": 1}}, "mula": False}})
    assert jalan({"op": "ubah", "data": {"timing": {"L01": {"mula": 20.5}}, "mula": False}}, {"op": "semula"}) is None
    assert j["selesai"] == S.URUTAN[:7] and j["status"] == "beratur"
    assert "tidak dikenali" in jalan({"op": "rm"})


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="perlu ffmpeg")
def test_simpan_dan_pulih_keadaan(g, tmp_path):
    _, gh = g
    rekod(gh)
    wav = tmp_path / "a.wav"
    with wave.open(str(wav), "wb") as w:
        w.setparams((1, 2, 16000, 0, "NONE", ""))
        w.writeframes(b"\x01\x00" * 16000)
    gh.komit({f"lagu/{JID}/lagu-asal.wav": wav.read_bytes()}, "lagu")
    P = tmp_path / "P"
    for d in ("kerja", "lyrics", "renders", "assets"):
        (P / d).mkdir(parents=True)
    (P / "job.json").write_text(json.dumps({"id": JID, "status": "tunggu_semakan", "audio": "assets/song.wav", "selesai": S.URUTAN[:9]}))
    (P / "lyrics/timing.json").write_text("{}")
    (P / "renders/preview.mp4").write_bytes(b"x")
    shutil.copy(wav, P / "kerja/vocals16k.wav")
    awan.kemas_keadaan(P, tmp_path / awan.KEADAAN)
    gh.muat_naik(gh.keluaran(JID), awan.KEADAAN, tmp_path / awan.KEADAAN, "application/gzip")
    K = tmp_path / "K"
    assert awan.pulih(gh, JID, K)
    Q = K / JID
    ada = {f.relative_to(Q).as_posix() for f in Q.rglob("*") if f.is_file()}
    assert {"job.json", "lyrics/timing.json", "assets/song.wav", "lagu-asal.wav", "kerja/song44.wav", "kerja/vocals16k.wav"} <= ada
    assert "renders/preview.mp4" not in ada
    assert (Q / "kerja/vocals16k.wav").stat().st_size >= 32000


def test_larian_terhenti_ditanda_gagal(g, monkeypatch):
    s, gh = g
    rekod(gh, status="jalan", permintaan=[{"op": "lulus"}])
    monkeypatch.setenv("GITHUB_TOKEN", "token-uji")
    awan.gagal(JID)
    p = awan.baca_badan(gh.keluaran(JID)["body"])
    assert p["status"] == "gagal" and p["permintaan"] == [{"op": "lulus"}]


def test_komit_serentak_tidak_hilang(g):
    s, gh = g
    asal = gh.minta
    kali = []

    def minta(m, url, *a, **k):  # laman menulis di antara bacaan dan tulisan kita
        if m == "POST" and url == "/git/commits" and not kali:
            kali.append(1)
            h = s.ref["heads/studio-data"]
            s.ref["heads/studio-data"] = s.simpan({"tree": s.simpan({"lain.txt": s.simpan(b"lain")}), "parents": [h], "message": "laman"})
        return asal(m, url, *a, **k)
    gh.minta = minta
    gh.komit({"a.txt": b"a"}, "uji")
    assert set(s.fail()) == {"lain.txt", "a.txt"}


def test_laman_statik(tmp_path, monkeypatch):
    monkeypatch.setenv("GITHUB_REPOSITORY", REPO)
    awan.laman(tmp_path / "l")
    assert f'content="{REPO}"' in (tmp_path / "l/index.html").read_text(encoding="utf-8")
    info = json.loads((tmp_path / "l/gaya.json").read_text(encoding="utf-8"))
    assert len(info["gaya"]) == 6 and all((tmp_path / "l" / x).exists() for g in info["gaya"] for x in g["gambar"])


def test_versi_laman(tmp_path, monkeypatch):
    """Versi sama jika isi sama; berubah jika mana-mana fail berubah; alamat ikon berubah hanya bila gambarnya berubah."""
    from app import pelayan as p
    monkeypatch.setenv("GITHUB_REPOSITORY", REPO)
    web = tmp_path / "web"
    shutil.copytree(p.WEB, web)
    monkeypatch.setattr(p, "WEB", web)

    def bina(n):
        d = tmp_path / n
        awan.laman(d)
        v = json.loads((d / "versi.json").read_text())["versi"]
        s = (d / "index.html").read_text(encoding="utf-8")
        assert f'name="studio-versi" content="{v}"' in s and f'src="app.js?v={v}"' in s and f'href="gaya.css?v={v}"' in s
        ikon = [x["src"] for x in json.loads((d / "manifest.webmanifest").read_text(encoding="utf-8"))["icons"]]
        assert all((d / x.split("?")[0]).exists() and "?v=" in x for x in ikon)
        return v, ikon
    a = bina("a")
    assert bina("b") == a
    (web / "gaya.css").write_text("body{}")
    c = bina("c")
    assert c[0] != a[0] and c[1] == a[1]
    shutil.copy(web / "ikon-512.png", web / "ikon-192.png")
    d = bina("d")
    assert d[0] != c[0] and d[1][0] != c[1][0] and d[1][1:] == c[1][1:]


# ---------- Google Drive ----------
LAGU_DRIVE = [{"tajuk": "Lagu Uji", "lagu": {"id": "1AbcdefghijK", "laluan": "F/Lagu Uji.mp3"}, "lirik": {"id": "1ZbcdefghijK", "laluan": "F/Lagu Uji.txt"}}]


def test_semak_drive_melalui_draf(g, monkeypatch, capsys):
    from app import drive as D
    _, gh = g
    monkeypatch.setenv("GITHUB_TOKEN", "token-uji")
    pautan = "https://drive.google.com/drive/folders/1RahsiaRahsia"

    def minta(jawab, **k):
        monkeypatch.setenv("GITHUB_TOKEN", "token-uji")
        monkeypatch.setattr(D, "semak", jawab)
        r = gh.minta("POST", "/releases", {"tag_name": "drive-abc", "name": "x", "draft": True, "body": json.dumps({"url": pautan}), **k})
        awan.drive(str(r["id"]))
        return json.loads(gh.minta("GET", f"/releases/{r['id']}")["body"])
    dapat = []
    assert minta(lambda u, l: dapat.append((u, l)) or LAGU_DRIVE) == {"lagu": LAGU_DRIVE} and dapat == [(pautan, None)]

    def ralat(e):
        def f(*_):
            raise e
        return f
    assert minta(ralat(D.RalatDrive("Folder kosong."))) == {"ralat": "Folder kosong."}
    assert "1Rahsia" not in json.dumps(minta(ralat(ValueError(pautan))))
    with pytest.raises(SystemExit):  # rekod MV biasa tidak boleh ditulis ganti
        minta(lambda *_: [], tag_name="mv-abc")
    assert "1Rahsia" not in capsys.readouterr().out


def test_kerja_dari_drive(g, monkeypatch):
    from fastapi.testclient import TestClient

    from app import drive as D
    monkeypatch.setattr(pelayan.gudang, "beratur", lambda j: j.update(status="beratur"))
    _, gh = g
    c = TestClient(pelayan.app, headers=PEMILIK)
    muat = []
    monkeypatch.setattr(D, "muat_lagu", lambda f, ke: (muat.append(f["id"]), Path(ke).write_bytes(b"ID3drive")))
    data = {"tajuk": "Lagu Uji", "lirik": "", "gaya": "tipografi", "format": "youtube", "kualiti": "1080p", "auto": True, "bahasa": "ms", "pilihan": {},
            "drive": {k: LAGU_DRIVE[0][k] for k in ("lagu", "lirik")}}
    jalan = lambda d: awan.laksana(c, pelayan.gudang, T.KERJA, gh, JID, [{"op": "cipta", "data": d}])  # noqa: E731

    def tutup(f):
        raise D.RalatDrive("Fail lirik tidak dapat dibuka.")
    monkeypatch.setattr(D, "muat_lirik", tutup)
    assert jalan(data) == "Fail lirik tidak dapat dibuka." and JID not in pelayan.gudang.semua
    assert "tidak dikenali" in jalan({**data, "lirik": LIRIK, "drive": {"lagu": {"id": "../../x", "laluan": "a.mp3"}, "lirik": None}})
    monkeypatch.setattr(D, "muat_lirik", lambda f: LIRIK)
    assert jalan(data) is None
    j = pelayan.gudang.semua[JID]
    assert j["auto"] is True and not j.get("drive") and (T.KERJA / JID / "lagu-asal.mp3").read_bytes() == b"ID3drive"
    assert gh.fail(f"lagu/{JID}/lagu-asal.mp3") == b"ID3drive" and gh.fail(f"lagu/{JID}/lirik.txt").decode() == LIRIK
    # larian kedua (sambung semula) tidak memuat turun lagi
    del pelayan.gudang.semua[JID]
    shutil.rmtree(T.KERJA / JID)
    assert jalan(data) is None and muat == ["1AbcdefghijK"]
