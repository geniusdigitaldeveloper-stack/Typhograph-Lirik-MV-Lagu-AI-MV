"""Ujian pantas (tanpa render, tanpa internet):  python -m pytest studio/ujian -q"""
import json
import os
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

os.environ["STUDIO_DATA"] = tempfile.mkdtemp(prefix="studio-ujian-")
for k in ("ANTHROPIC_API_KEY", "ELEVENLABS_API_KEY", "STUDIO_URL"):
    os.environ.pop(k, None)
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import drive, gaya as G, ilustrasi, kerja, otak, pelayan, saluran as S, tetapan as T  # noqa: E402

LIRIK = "[Verse 1]\nDi sebalik jutaan wajah,\nAllah menemukan hikmah.\n\n[Chorus]\nAnugerah hati - bukan mimpi,\nIa hadir membawa erti.\n"
PEMILIK = {"Authorization": f"Bearer {T.kunci_pemilik()}"}
AGENT = {"Authorization": f"Bearer {T.buat_kunci('agent')[0]}"}


@pytest.fixture
def c(monkeypatch):
    monkeypatch.setattr(pelayan.gudang, "beratur", lambda j: j.update(status="beratur"))  # jangan jalankan saluran sebenar
    return TestClient(pelayan.app)


def cipta(c, kepala=AGENT, **u):
    d = {"tajuk": "Lagu <b>Uji", "lirik": LIRIK, "gaya": "tipografi", "mula": "false", **u}
    return c.post("/api/kerja", headers=kepala, data=d, files={"lagu": ("a.mp3", b"ID3xxxx")})


# ---------- laman ----------
def test_laman_boleh_dipasang_sebagai_aplikasi(c):
    assert 'rel="manifest"' in c.get("/").text
    r = c.get("/manifest.webmanifest")
    assert r.headers["content-type"].startswith("application/manifest+json")
    for i in r.json()["icons"]:
        assert c.get("/" + i["src"]).headers["content-type"] == "image/png"
    assert "javascript" in c.get("/app.js").headers["content-type"]


# ---------- akses ----------
def test_semua_api_perlu_kunci(c):
    for r in pelayan.app.routes:
        for m in getattr(r, "methods", None) or []:
            if r.path.startswith("/api") and m != "HEAD":
                url = r.path.replace("{jid}", "lagu-aaaaaa").replace("{nama}", "video").replace("{kid}", "x")
                assert c.request(m, url).status_code == 401, (m, url)
                assert c.request(m, url, headers={"Authorization": "Bearer mv_agent_" + "x" * 43}).status_code == 401


def test_agent_tidak_boleh_tetapan_kunci_padam(c):
    j = cipta(c).json()["id"]
    for m, u in (("GET", "/api/tetapan"), ("PUT", "/api/tetapan"), ("GET", "/api/kunci"), ("POST", "/api/kunci"), ("DELETE", f"/api/kerja/{j}")):
        assert c.request(m, u, headers=AGENT, json={}).status_code == 403, (m, u)
    assert c.post("/masuk", json={"kunci": AGENT["Authorization"][7:]}).status_code == 401


def test_kuki_perlu_kepala_studio(c):
    assert c.post("/masuk", json={"kunci": PEMILIK["Authorization"][7:]}).status_code == 200
    assert c.get("/api/saya").json()["peranan"] == "pemilik"
    assert c.post("/api/kunci", json={"nama": "x"}).status_code == 403
    r = c.post("/api/kunci", json={"nama": "x"}, headers={"X-Studio": "1"})
    assert r.status_code == 201
    baru = r.json()
    assert baru["kunci"] not in T.F_KUNCI.read_text()  # hanya hash disimpan
    assert c.get("/api/saya", headers={"Authorization": f"Bearer {baru['kunci']}"}).status_code == 200
    c.delete(f"/api/kunci/{baru['id']}", headers={"X-Studio": "1"})
    assert c.get("/api/saya", headers={"Authorization": f"Bearer {baru['kunci']}"}).status_code == 401


def test_rahsia_tidak_dipulangkan(c, monkeypatch):
    monkeypatch.setattr(otak, "uji_kunci", lambda k: None)
    c.put("/api/tetapan", headers=PEMILIK, json={"anthropic_key": "sk-ant-RAHSIA-1234567890"})
    assert "RAHSIA" not in c.get("/api/tetapan", headers=PEMILIK).text
    assert T.F_TETAPAN.stat().st_mode & 0o077 == 0 or os.name == "nt"
    c.put("/api/tetapan", headers=PEMILIK, json={"anthropic_key": ""})


def test_pautan_bertanda(c):
    j = cipta(c).json()["id"]
    f = S.folder({"id": j}) / "renders"
    f.mkdir()
    (f / "video.mp4").write_bytes(b"0123456789")
    pelayan.gudang.semua[j]["video"] = {"mb": 1}
    u = c.get(f"/api/kerja/{j}", headers=AGENT).json()["pautan"]["video"]
    assert u.startswith("http://testserver/")
    T.simpan_tetapan({"url_awam": "https://mv.contoh.com"})
    assert c.get(f"/api/kerja/{j}", headers=AGENT).json()["pautan"]["video"].startswith("https://mv.contoh.com/fail/")
    c.post("/masuk", json={"kunci": PEMILIK["Authorization"][7:]})
    assert c.get(f"/api/kerja/{j}").json()["pautan"]["video"].startswith("/fail/")  # laman web: sama asal
    T.simpan_tetapan({"url_awam": ""})
    c.cookies.clear()
    assert c.get(u).content == b"0123456789"
    assert c.get(u, headers={"Range": "bytes=2-4"}).content == b"234"
    assert c.get(u[:-3] + "abc").status_code == 403
    assert c.get(u.replace("/video?", "/log?")).status_code == 403


# ---------- cipta & ubah ----------
def test_gaya_wajib(c):
    r = c.post("/api/kerja", headers=AGENT, data={"tajuk": "A", "lirik": LIRIK}, files={"lagu": ("a.mp3", b"x")})
    assert r.status_code == 422 and "gaya" in r.text
    assert cipta(c, gaya="lain").status_code == 422
    assert cipta(c, format="tiktok").status_code == 422
    assert cipta(c, gaya="tipografi-cerah", format="tiktok").status_code == 201


def test_cipta_bersih(c):
    j = cipta(c).json()
    assert j["tajuk"] == "Lagu bUji" and j["kualiti"] == "4k30" and j["status"] == "sedia"
    assert cipta(c, lirik="satu").status_code == 422
    assert cipta(c, lirik=LIRIK + "</script><b>x\n").status_code == 422
    assert "rumi" in cipta(c, lirik=LIRIK + "لا تكبر\n").json()["detail"]
    assert c.get("/api/kerja/..%2f..%2fx", headers=AGENT).status_code == 404


def test_kredit_elevenlabs_agent(c):
    T.simpan_tetapan({"elevenlabs_key": "el-uji"})
    p = json.dumps({"sumber_imej": "elevenlabs"})
    assert cipta(c, gaya="lukisan", pilihan=p).status_code == 403
    j = cipta(c, PEMILIK, gaya="lukisan", pilihan=p).json()["id"]
    assert c.patch(f"/api/kerja/{j}", headers=AGENT, json={"lirik": LIRIK + "Baris baharu\n"}).status_code == 403
    assert c.post(f"/api/kerja/{j}/semula", headers=AGENT, json={"dari": "rancang"}).status_code == 403
    T.simpan_tetapan({"elevenlabs_key": ""})


def siapkan(j):
    P = S.folder(j)
    for d in ("lyrics", "assets", "renders", "kerja", "compositions"):
        (P / d).mkdir(exist_ok=True)
    L, t = [], 20.0
    for i, b in enumerate(S.info_baris(j["lirik"]), 1):
        w = [{"text": x, "start": t + k * .4, "end": t + k * .4 + .35} for k, x in enumerate(b["teks"].split())]
        L.append({"id": f"L{i:02d}", "text": b["teks"], "section": b["bahagian"], "kind": S.kind_of(b["bahagian"]), "start": t, "end": w[-1]["end"],
                  "words": w, "confidence": "OK", "flags": []})
        t += 5
    T.tulis_json(P / "lyrics/timing.asal.json", {"lines": L})
    j.update(durasi=60.0, audio="assets/song.mp3", selesai=S.URUTAN[:9], status="tunggu_semakan", preview={"dari": 1})
    S.guna_ubah_timing(j, P)
    return P


def test_edit_hanya_ulang_langkah_perlu(c):
    jid = cipta(c).json()["id"]
    j = pelayan.gudang.semua[jid]
    P = siapkan(j)
    r = c.patch(f"/api/kerja/{jid}", headers=AGENT, json={"timing": {"L02": {"mula": 25.5}}, "mula": False}).json()
    assert r["dibuat_semula_dari"] == "bina"
    L = T.baca_json(P / "lyrics/timing.json")["lines"]
    assert L[1]["start"] == 25.5 and L[1]["words"][0]["start"] == 25.5 and L[0]["start"] == 20
    r = c.patch(f"/api/kerja/{jid}", headers=AGENT, json={"timing": {"L02": {"mula": 5}}})
    assert r.status_code == 409
    assert T.baca_json(P / "lyrics/timing.json")["lines"][1]["start"] == 25.5  # dikembalikan
    assert c.patch(f"/api/kerja/{jid}", headers=AGENT, json={"timing": {"L99": {"mula": 5}}}).status_code == 409
    j["selesai"] = S.URUTAN[:9]
    assert c.patch(f"/api/kerja/{jid}", headers=AGENT, json={"gaya": "akuarel", "mula": False}).json()["dibuat_semula_dari"] == "rancang"
    j["selesai"] = S.URUTAN[:9]
    assert c.patch(f"/api/kerja/{jid}", headers=AGENT, json={"lirik": LIRIK + "Baris baharu\n", "mula": False}).json()["dibuat_semula_dari"] == "selaras"
    assert not j.get("ubah_timing")
    assert c.patch(f"/api/kerja/{jid}", headers=AGENT, json={"tak_wujud": 1}).status_code == 422


def test_tukar_kualiti(c):
    jid = cipta(c).json()["id"]
    j = pelayan.gudang.semua[jid]
    siapkan(j)
    r = c.patch(f"/api/kerja/{jid}", headers=AGENT, json={"kualiti": "1080p"}).json()
    assert r["dibuat_semula_dari"] is None and r["kerja"]["status"] == "tunggu_semakan"
    j.update(selesai=list(S.URUTAN), status="siap", lulus=True)
    r = c.patch(f"/api/kerja/{jid}", headers=AGENT, json={"kualiti": "2k60"}).json()
    assert r["dibuat_semula_dari"] == "render" and j["lulus"] and j["status"] == "beratur" and "preview" in j


def test_lulus_hanya_bila_preview_siap(c):
    j = cipta(c).json()["id"]
    assert c.post(f"/api/kerja/{j}/lulus", headers=AGENT).status_code == 409
    siapkan(pelayan.gudang.semua[j])
    assert c.post(f"/api/kerja/{j}/lulus", headers=AGENT).json()["status"] == "beratur"
    assert c.patch(f"/api/kerja/{j}", headers=AGENT, json={"tajuk": "x"}).status_code == 409


# ---------- rupa ----------
@pytest.mark.parametrize("g", list(G.GAYA))
def test_rupa_sama_dengan_projek_contoh(g):
    """Tetapan rupa mesti sama dengan MV contoh, tanpa isi lagu lama."""
    asal = T.baca_json(G.contoh(g) / "mv.config.json")
    r = G.rupa(g)
    assert not {"title", "slug", "syntax", "chorusKeywords", "images"} & set(r)
    for k in ("fps", "width", "height", "style", "keywordScale", "popupEvery", "background"):
        assert r.get(k) == asal.get(k)
    lagu = set(G.KUNCI_LAGU)
    assert set(r.get("look", {})) == set(asal.get("look", {})) - lagu
    for k, v in r.get("look", {}).items():
        if k != "fx":
            assert v == asal["look"][k]


@pytest.mark.parametrize("g", ["lukisan", "akuarel"])
def test_config_lukisan_tiada_isi_lagu_lama(g):
    j = pelayan.gudang.baharu("Lagu Baharu", g, "youtube", "4k30", False, {"sumber_imej": "pustaka", "subtajuk": "Kelas 5A"}, LIRIK)
    P = siapkan(j)
    T.tulis_json(P / "reka.json", {"keyword_chorus": ["hati"], "sintaks": {}, "babak": [], "deskripsi": None})
    S.ilustrasi_(j, P, None, None)
    cfg = S.konfigurasi(j, P)
    s = json.dumps({k: v for k, v in cfg.items() if k != "fonts"}, ensure_ascii=False).lower()  # fonts.sample hanya untuk pramuat fon
    assert not any(x in s for x in ("camar", "takabbur", "تكبر", "seri 5", "17:37"))
    sc = cfg["look"]["scenes"]
    assert sc[0]["from"] == 0 and all(a["from"] < b["from"] for a, b in zip(sc, sc[1:]))
    assert {x["img"] for x in sc} <= {x["id"] for x in cfg["images"]}


# ---------- lirik & timing ----------
def test_kemas_lirik():
    assert S.kemas_lirik("ANUGERAH HATI\n\n[Verse 1]\nsatu,\n", "Anugerah Hati").startswith("[Verse 1]")
    doc = "\n\n".join(["[Verse]", "a satu", "b dua", "c tiga"]) + "\n\n\n" + "\n\n".join(["[Chorus]", "d empat", "e lima", "f enam"])
    assert S.kemas_lirik(doc) == "[Verse]\na satu\nb dua\nc tiga\n\n[Chorus]\nd empat\ne lima\nf enam\n"


def test_anggar_abaikan_halusinasi():
    baris = S.info_baris(LIRIK)
    w = lambda t, s: [{"w": x, "s": s + i * .5, "e": s + i * .5 + .4} for i, x in enumerate(t.split())]  # noqa: E731
    dengar = [{"start": 0, "end": 19, "text": "Terima kasih kerana menonton", "words": w("Terima kasih kerana menonton", 0)}]
    for i, b in enumerate(baris):
        dengar.append({"start": 20 + 5 * i, "end": 24 + 5 * i, "text": b["teks"], "words": w(b["teks"], 20 + 5 * i)})
    tet, padan = S.anggar(baris, dengar, 60, [(20, 40)])
    assert padan == 1 and tet[0]["dari"] == 18 and tet[0]["baris_mula"] == 1 and tet[-1]["baris_akhir"] == 4
    assert S.anggar(baris, [], 60, [(20, 40)])[0][0]["dari"] >= 17  # tiada transkripsi: ikut kawasan vokal


def test_isi_token_tanpa_huruf(tmp_path):
    (tmp_path / "lyrics").mkdir()
    T.tulis_json(tmp_path / "lyrics/fa_words.json", [{"line": 1, "words": [{"w": "hati", "s": 1, "e": 2, "score": 1}, {"w": "mimpi", "s": 3, "e": 4, "score": 1}]}])
    S._lengkap_fa(tmp_path, [{"n": 1, "teks": "hati - mimpi 123"}])
    w = T.baca_json(tmp_path / "lyrics/fa_words.json")[0]["words"]
    assert [x["w"] for x in w][1] == "-" and len(w) == 4 and all(a["s"] <= b["s"] for a, b in zip(w, w[1:]))


@pytest.mark.parametrize("d,maks", [(78, 400), (278, 400), (900, 400)])
def test_saiz_fail_bawah_400mb(d, maks):
    a = S.argumen_render({"format": "youtube", "kualiti": "4k30"}, d)
    assert int(a[a.index("--video-bitrate") + 1][:-1]) * d / 8000 < maks


# ---------- Drive ----------
def test_drive_pautan():
    assert drive.kenal("https://drive.google.com/drive/u/0/folders/1AbcdefghijK?usp=sharing") == ("folder", "1AbcdefghijK")
    assert drive.kenal("https://drive.google.com/file/d/1AbcdefghijK/view") == ("fail", "1AbcdefghijK")
    assert drive.kenal("https://docs.google.com/document/d/1AbcdefghijK/edit") == ("dokumen", "1AbcdefghijK")
    for u in ("http://drive.google.com/drive/folders/1AbcdefghijK", "https://drive.google.com.jahat.com/file/d/1AbcdefghijK", "http://169.254.169.254/x", "file:///etc/passwd", ""):
        with pytest.raises(drive.RalatDrive):
            drive.kenal(u)


def test_drive_pasangkan():
    f = [{"id": str(i), "laluan": x} for i, x in enumerate(["Anugerah Hati.mp3", "Lirik Anugerah Hati.txt", "Masih Menanti (final).wav", "Masih Menanti lirik", "B/lagu.mp3", "B/lirik.docx"])]
    r = {x["tajuk"]: x["lirik"] and x["lirik"]["id"] for x in drive.pasangkan(f)}
    assert r["Anugerah Hati"] == "1" and r["Masih Menanti"] == "3" and r["lagu"] == "5"


# ---------- Claude & ElevenLabs (pelayan olok-olok) ----------
class Olok(BaseHTTPRequestHandler):
    jawapan, permintaan = [], []

    def log_message(self, *a):
        pass

    def do_POST(self):
        b = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        Olok.permintaan.append((self.path, dict(self.headers), b))
        teks, henti = Olok.jawapan.pop(0)
        ev = [{"type": "message_start", "message": {"id": "m", "type": "message", "role": "assistant", "model": b["model"], "content": [], "stop_reason": None, "stop_sequence": None, "usage": {"input_tokens": 1, "output_tokens": 1}}},
              {"type": "content_block_start", "index": 0, "content_block": {"type": "text", "text": ""}},
              {"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": teks}}, {"type": "content_block_stop", "index": 0},
              {"type": "message_delta", "delta": {"stop_reason": henti, "stop_sequence": None}, "usage": {"output_tokens": 5}}, {"type": "message_stop"}]
        self.send_response(200)
        self.send_header("content-type", "text/event-stream")
        self.end_headers()
        self.wfile.write("".join(f"event: {e['type']}\ndata: {json.dumps(e)}\n\n" for e in ev).encode())


@pytest.fixture
def claude(monkeypatch):
    s = HTTPServer(("127.0.0.1", 0), Olok)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    monkeypatch.setenv("ANTHROPIC_BASE_URL", f"http://127.0.0.1:{s.server_port}")
    monkeypatch.setenv("NO_PROXY", "*")
    Olok.jawapan, Olok.permintaan = [], []
    yield Olok
    s.shutdown()


def test_claude_pelan_timing_ditolak_kemudian_dibetulkan(claude):
    baris = S.info_baris(LIRIK)
    pelan = lambda a: json.dumps({"tetingkap": [{"dari": 18, "hingga": 45, "baris_mula": 1, "baris_akhir": a}], "bahagian": [], "catatan": ["ad-lib pada 50s"]})  # noqa: E731
    claude.jawapan = [(pelan(3), "end_turn"), (pelan(4), "end_turn")]
    p = otak.pelan_timing("sk-uji", baris, [], [], 60)
    assert p.tetingkap[0].baris_akhir == 4 and len(claude.permintaan) == 2
    _, k, b = claude.permintaan[1]
    assert "ditolak" in b["messages"][0]["content"] and b["fallbacks"] == "default" and "temperature" not in b
    assert b["output_config"]["format"]["type"] == "json_schema" and "server-side-fallback" in k["anthropic-beta"]


@pytest.mark.parametrize("henti,teks", [("refusal", ""), ("max_tokens", '{"te'), ("end_turn", "bukan json")])
def test_claude_gagal_jelas(claude, henti, teks):
    claude.jawapan = [(teks, henti)]
    with pytest.raises(otak.RalatClaude):
        otak.pelan_timing("sk-uji", S.info_baris(LIRIK), [], [], 60)


@pytest.mark.parametrize("g,sumber", [("tipografi", "pustaka"), ("lukisan", "elevenlabs"), ("akuarel", "pustaka")])
def test_rancang_buang_perkataan_luar_lirik(claude, monkeypatch, g, sumber):
    T.simpan_tetapan({"anthropic_key": "sk-uji"})
    j = pelayan.gudang.baharu("Uji", g, "youtube", "4k30", False, {"sumber_imej": sumber}, LIRIK)
    P = siapkan(j)
    claude.jawapan = [(json.dumps({"keyword_chorus": ["hati", "wajah", "REKAAN"], "sintaks": {"pink": ["di"], "purple": ["allah", "di"], "blue": ["hikmah", "rekaan"], "green": [], "orange": []},
                                   "babak": [], "deskripsi": {"ringkasan": "r", "sesuai_untuk": "s", "ajakan": "a", "hashtag": ["#uji"], "tag": ["uji"]}}), "end_turn")]
    try:
        S.rancang(j, P, None, lambda s: None)
    finally:
        T.simpan_tetapan({"anthropic_key": ""})
    r = T.baca_json(P / "reka.json")
    assert r["keyword_chorus"] == ["hati"]  # "wajah" bukan dalam chorus, "rekaan" bukan dalam lirik
    assert r["sintaks"]["purple"] == ["allah"] and r["sintaks"]["blue"] == ["hikmah"]


@pytest.fixture
def claude_code(monkeypatch, tmp_path):
    """`claude` olok-olok: rekod argumen, stdin dan persekitaran, pulangkan jawapan yang ditetapkan."""
    if os.name == "nt":
        pytest.skip("skrip olok-olok memerlukan shebang")
    f = tmp_path / "bin/claude"
    f.parent.mkdir()
    f.write_text(f"""#!{sys.executable}
import json, os, sys
d = {str(tmp_path)!r}
if sys.argv[1:3] == ["auth", "status"]:
    print(open(d + "/status.json").read()); sys.exit()
sf = sys.argv[sys.argv.index("--system-prompt-file") + 1]
json.dump({{"arg": sys.argv[1:], "masuk": sys.stdin.read(), "env": dict(os.environ), "sistem": open(sf).read(), "cwd": os.listdir()}}, open(d + "/minta.json", "w"))
print(open(d + "/jawab.json").read())
""")
    f.chmod(0o755)
    monkeypatch.setenv("PATH", f"{f.parent}{os.pathsep}{os.environ['PATH']}")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-persekitaran-0000")
    monkeypatch.setenv("CLAUDE_CODE_USE_BEDROCK", "1")
    tulis = lambda n, x: (tmp_path / n).write_text(json.dumps(x))  # noqa: E731
    tulis("status.json", {"loggedIn": True, "authMethod": "claude.ai", "apiProvider": "firstParty"})
    yield tulis, lambda: json.loads((tmp_path / "minta.json").read_text())
    T.simpan_tetapan({"sumber_claude": "", "anthropic_key": ""})


PELAN = {"tetingkap": [{"dari": 18, "hingga": 45, "baris_mula": 1, "baris_akhir": 4}], "bahagian": [], "catatan": []}


def test_langganan_tanpa_alat_dan_tanpa_api_key(claude_code):
    tulis, minta = claude_code
    tulis("jawab.json", {"type": "result", "subtype": "success", "is_error": False, "structured_output": PELAN})
    p = otak.pelan_timing(T.LANGGANAN, S.info_baris(LIRIK), [], [], 60)
    assert p.tetingkap[0].baris_akhir == 4
    m = minta()
    assert m["arg"][m["arg"].index("--tools") + 1] == "" and "--restricted" in m["arg"] and "--strict-mcp-config" in m["arg"]
    assert "ANTHROPIC_API_KEY" not in m["env"] and "CLAUDE_CODE_USE_BEDROCK" not in m["env"]
    assert "hikmah" in m["masuk"] and "hikmah" not in " ".join(m["arg"]) and "timing" in m["sistem"].lower() and m["cwd"] == []


@pytest.mark.parametrize("jawab,mesej", [
    ({"subtype": "success", "is_error": True, "api_error_status": 429, "result": "You've hit your limit"}, "Had langganan"),
    ({"subtype": "success", "is_error": True, "api_error_status": 401, "result": "expired"}, "auth login"),
    ({"subtype": "success", "is_error": False, "structured_output": None}, "format"),
])
def test_langganan_gagal_jelas(claude_code, jawab, mesej):
    claude_code[0]("jawab.json", jawab)
    with pytest.raises(otak.RalatClaude, match=mesej):
        otak.pelan_timing(T.LANGGANAN, S.info_baris(LIRIK), [], [], 60)


def test_pilih_langganan_disemak_dahulu(c, claude_code):
    tulis, _ = claude_code
    pilih = lambda v: c.put("/api/tetapan", headers=PEMILIK, json={"sumber_claude": v})  # noqa: E731
    for buruk in ({"loggedIn": False, "authMethod": "none"}, {"loggedIn": True, "authMethod": "api_key", "apiKeySource": "x"},
                  {"loggedIn": True, "authMethod": "third_party", "apiProvider": "bedrock"}):
        tulis("status.json", buruk)
        assert pilih("langganan").status_code >= 400 and T.tetapan()["sumber_claude"] == ""
    tulis("status.json", {"loggedIn": True, "authMethod": "claude.ai", "apiProvider": "firstParty"})
    assert pilih("langganan").status_code == 200
    assert T.claude() == T.LANGGANAN  # walaupun ANTHROPIC_API_KEY wujud dalam persekitaran
    assert c.get("/api/saya", headers=PEMILIK).json()["claude"] is True
    assert pilih("tiada").status_code == 200 and T.claude() == ""


def test_elevenlabs_aliran(monkeypatch, tmp_path):
    from PIL import Image
    src = tmp_path / "s.png"
    Image.new("RGB", (64, 36)).save(src)
    panggil = []

    def minta(url, kunci, badan=None):
        panggil.append(badan)
        return {"id": "g1"} if badan else {"status": "completed", "content_url": src.as_uri()} if len(panggil) > 2 else {"status": "pending"}
    monkeypatch.setattr(ilustrasi, "_minta", minta)
    monkeypatch.setattr(ilustrasi.time, "sleep", lambda s: None)
    ilustrasi.jana("p", "k", "bytedance-seedream-5-lite", tmp_path / "o.jpg")
    assert (tmp_path / "o.jpg").exists() and panggil[0]["resolution"] == "3K"


# ---------- giliran ----------
def test_giliran_ralat_lulus_dan_sambung(monkeypatch):
    import time
    jalan = []

    def langkah(k):
        def f(j, P, lari, nota):
            jalan.append(k)
            if k == "vokal" and jalan.count("vokal") == 1:
                raise S.RalatLangkah("uji gagal")
            if k == "dengar" and jalan.count("dengar") == 1:
                raise ValueError("pepijat")
        return f
    monkeypatch.setattr(S, "FUNGSI", {k: langkah(k) for k in S.URUTAN})
    g = kerja.Gudang()
    j = g.baharu("Giliran", "tipografi", "youtube", "4k30", False, {}, LIRIK)

    def tunggu(s):
        for _ in range(200):
            if j["status"] == s and j["id"] not in g.pelari:
                return
            time.sleep(.02)
        raise AssertionError((s, j["status"]))
    g.beratur(j)
    tunggu("gagal")
    assert j["ralat"] == "uji gagal"
    g.semula(j["id"])
    tunggu("gagal")
    assert "dalaman" in j["ralat"]
    g.semula(j["id"])
    tunggu("tunggu_semakan")
    assert jalan.count("bahan") == 1 and "render" not in jalan
    g.lulus(j["id"])
    tunggu("siap")
    assert jalan.count("render") == 1 and jalan.count("preview") == 1
