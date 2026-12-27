"""Laluan, tetapan (API key Claude / ElevenLabs) dan kunci API studio untuk agent."""
import hashlib
import json
import os
import re
import secrets
import threading
import time
from pathlib import Path

STUDIO = Path(__file__).resolve().parent.parent
REPO = STUDIO.parent
SKILL = REPO / ".claude/skills/typograph-lirik-mv"
SKRIP = SKILL / "scripts"
PROJEK = REPO / "projects"
DATA = Path(os.environ.get("STUDIO_DATA", STUDIO / "data")).resolve()
KERJA = DATA / "kerja"

HYPERFRAMES = "hyperframes@0.10.23"  # versi yang sama dengan semua MV terdahulu
WHISPER = os.environ.get("STUDIO_WHISPER", "large-v3")
MODEL = os.environ.get("STUDIO_CLAUDE_MODEL", "claude-opus-5-6")

_kunci = threading.RLock()


def tulis_json(path, data, rahsia=False):
    """Tulis secara atomik supaya fail tidak rosak jika proses terhenti."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f"{path.name}.{secrets.token_hex(4)}.tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600 if rahsia else 0o644)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    os.replace(tmp, path)


def baca_json(path, lalai=None):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except FileNotFoundError:
        return lalai


# ---------- tetapan pemilik ----------
F_TETAPAN = DATA / "tetapan.json"
LANGGANAN = "langganan"  # Claude melalui Claude Code yang sudah log masuk pada komputer ini
LALAI = {"sumber_claude": "", "anthropic_key": "", "elevenlabs_key": "", "elevenlabs_model": "bytedance-seedream-5-lite",
         "url_awam": "", "agent_guna_elevenlabs": False}


def tetapan():
    with _kunci:
        t = {**LALAI, **(baca_json(F_TETAPAN) or {})}
    t["anthropic_env"], t["elevenlabs_env"] = not t["anthropic_key"], not t["elevenlabs_key"]  # datang daripada persekitaran
    t["anthropic_key"] = t["anthropic_key"] or os.environ.get("ANTHROPIC_API_KEY", "")
    t["elevenlabs_key"] = t["elevenlabs_key"] or os.environ.get("ELEVENLABS_API_KEY", "")
    t["url_awam"] = (t["url_awam"] or os.environ.get("STUDIO_URL", "")).rstrip("/")
    return t


def claude():
    """Cara memanggil Claude: LANGGANAN, API key, atau "" (tanpa Claude).

    Pilihan langganan tidak pernah bertukar kepada API key secara senyap, supaya tiada caj yang tidak dijangka.
    """
    t = tetapan()
    if t["sumber_claude"] == LANGGANAN:
        return LANGGANAN
    return "" if t["sumber_claude"] == "tiada" else t["anthropic_key"]


def simpan_tetapan(baru):
    with _kunci:
        t = {**LALAI, **(baca_json(F_TETAPAN) or {})}
        t.update({k: v for k, v in baru.items() if k in LALAI})
        tulis_json(F_TETAPAN, t, rahsia=True)


def topeng(k):
    return f"…{k[-4:]}" if len(k) > 14 else ("ada" if k else "")


# ---------- kunci API (pemilik + agent) ----------
# Kunci disimpan sebagai hash sahaja; teks penuh ditunjuk sekali semasa dibuat.
F_KUNCI = DATA / "kunci.json"
F_PEMILIK = DATA / "kunci-pemilik.txt"


def _hash(k):
    return hashlib.sha256(k.encode()).hexdigest()


def _muat_kunci():
    return baca_json(F_KUNCI) or []


def buat_kunci(nama, peranan="agent"):
    k = f"mv_{peranan}_{secrets.token_urlsafe(32)}"
    with _kunci:
        semua = _muat_kunci()
        rekod = {"id": secrets.token_hex(4), "nama": nama[:60], "peranan": peranan, "hash": _hash(k),
                 "hujung": k[-4:], "dibuat": time.time()}
        semua.append(rekod)
        tulis_json(F_KUNCI, semua, rahsia=True)
    return k, rekod


def senarai_kunci():
    return [{k: v for k, v in r.items() if k != "hash"} for r in _muat_kunci() if r["peranan"] == "agent"]


def padam_kunci(kid):
    with _kunci:
        semua = _muat_kunci()
        baki = [r for r in semua if r["id"] != kid or r["peranan"] == "pemilik"]
        tulis_json(F_KUNCI, baki, rahsia=True)
        return len(baki) != len(semua)


def semak_kunci(k):
    """Pulangkan rekod kunci, atau None."""
    if not k or not re.fullmatch(r"mv_(pemilik|agent)_[\w-]{20,80}", k):
        return None
    h = _hash(k)
    for r in _muat_kunci():
        if secrets.compare_digest(r["hash"], h):
            return r
    return None


def kunci_pemilik():
    """Kunci pemilik dicipta pada kali pertama dan disimpan dalam data/kunci-pemilik.txt (0600)."""
    with _kunci:
        if F_PEMILIK.exists():
            k = F_PEMILIK.read_text(encoding="utf-8").strip()
            if semak_kunci(k):
                return k
        semua = [r for r in _muat_kunci() if r["peranan"] != "pemilik"]
        tulis_json(F_KUNCI, semua, rahsia=True)
        k, _ = buat_kunci("pemilik", "pemilik")
        fd = os.open(F_PEMILIK, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(k + "\n")
        return k


def rahsia_pautan():
    """Rahsia untuk menandatangani pautan muat turun."""
    f = DATA / "rahsia-pautan.txt"
    with _kunci:
        if not f.exists():
            DATA.mkdir(parents=True, exist_ok=True)
            fd = os.open(f, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            with os.fdopen(fd, "w") as h:
                h.write(secrets.token_hex(32))
        return f.read_text().strip().encode()
