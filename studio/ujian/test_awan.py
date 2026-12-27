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
