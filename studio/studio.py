"""Mula studio:  python studio.py  [--port 8765] [--host 127.0.0.1] [--tunnel]"""
import argparse
import re
import shutil
import subprocess
import sys
import threading
import webbrowser
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))


def semak_program():
    kurang = [n for n in ("ffmpeg", "ffprobe", "node", "npx") if not shutil.which(n)]
    if kurang:
        print(f"Amaran: {', '.join(kurang)} belum dipasang. Studio boleh dibuka tetapi MV tidak boleh dijana. Lihat README.")


def buka_tunnel(port, siap):
    """Cloudflare quick tunnel: URL awam sementara, berubah setiap kali dimulakan."""
    exe = shutil.which("cloudflared")
    if not exe:
        sys.exit("cloudflared belum dipasang. Lihat README, bahagian 'URL awam untuk agent'.")
    p = subprocess.Popen([exe, "tunnel", "--no-autoupdate", "--url", f"http://127.0.0.1:{port}"], stdout=subprocess.DEVNULL,
                         stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")

    def baca():
        for b in p.stderr:
            m = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com", b)
            if m:
                siap(m.group(0))
    threading.Thread(target=baca, daemon=True).start()
    return p


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--port", type=int, default=8765)
    a.add_argument("--host", default="127.0.0.1")
    a.add_argument("--tunnel", action="store_true", help="buka URL awam sementara melalui Cloudflare")
    a.add_argument("--tanpa-pelayar", action="store_true")
    a = a.parse_args()
    import uvicorn

    from app import tetapan as T
    semak_program()
    kunci = T.kunci_pemilik()
    url = f"http://localhost:{a.port}/#kunci={kunci}"
    print(f"\n  STUDIO MV LIRIK\n\n  Buka pautan ini (jangan kongsi, ini kunci pemilik):\n  {url}\n", flush=True)
    tunnel = None
    if T.tetapan()["url_awam"].endswith(".trycloudflare.com"):
        T.simpan_tetapan({"url_awam": ""})  # URL tunnel lama sudah tidak wujud
    if a.tunnel:
        def siap(u):
            T.simpan_tetapan({"url_awam": u})
            print(f"  URL awam untuk agent: {u}\n", flush=True)
        tunnel = buka_tunnel(a.port, siap)
    if not a.tanpa_pelayar:
        threading.Timer(2.0, webbrowser.open, [url]).start()
    try:
        # proxy_headers: Cloudflare / Caddy memberitahu https melalui X-Forwarded-Proto
        uvicorn.run("app.pelayan:app", host=a.host, port=a.port, proxy_headers=True, forwarded_allow_ips="127.0.0.1", log_level="warning")
    finally:
        if tunnel:
            tunnel.terminate()


if __name__ == "__main__":
    main()
