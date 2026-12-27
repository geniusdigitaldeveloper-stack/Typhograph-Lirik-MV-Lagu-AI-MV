"""GitHub tiruan dalam ingatan: hanya API yang digunakan oleh studio/awan.py dan studio/web/awan.js.

  python studio/ujian/github_tiruan.py <port>    untuk cuba aplikasi dalam pelayar
"""
import base64
import hashlib
import itertools
import json
import re
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

REPO = "uji/studio"


class Tiruan(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, port=0):
        super().__init__(("127.0.0.1", port), Pengendali)
        self.url = f"http://127.0.0.1:{self.server_port}"
        self.objek, self.ref, self.keluaran, self.aset, self.dispatch = {}, {}, {}, {}, []
        self.nombor, self.kunci = itertools.count(1), threading.RLock()
        threading.Thread(target=self.serve_forever, daemon=True).start()

    def simpan(self, x):
        sha = hashlib.sha1(repr(x).encode()).hexdigest()
        self.objek[sha] = x
        return sha

    def fail(self, cabang="studio-data"):
        return self.objek[self.objek[self.ref[f"heads/{cabang}"]]["tree"]] if f"heads/{cabang}" in self.ref else {}

    def lihat(self, r):
        return {**r, "upload_url": f"{self.url}/muat/{r['id']}/assets{{?name,label}}",
                "assets": [{"id": i, "name": a["nama"], "browser_download_url": f"{self.url}/turun/{i}"} for i, a in self.aset.items() if a["rel"] == r["id"]]}


class Pengendali(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def balas(self, kod, badan=None, jenis="application/json"):
        b = badan if isinstance(badan, bytes) else b"" if badan is None else json.dumps(badan).encode()
        self.send_response(kod)
        for k, v in (("Content-Type", jenis), ("Content-Length", str(len(b))), ("Access-Control-Allow-Origin", "*"),
                     ("Access-Control-Allow-Headers", "*, Authorization"), ("Access-Control-Allow-Methods", "*")):
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        S, u, m = self.server, urlparse(self.path), self.command
        n = int(self.headers.get("Content-Length") or 0)
        data = self.rfile.read(n) if n else b""
        if m == "OPTIONS":
            return self.balas(204)
        with S.kunci:
            if x := re.fullmatch(r"/turun/(\d+)", u.path):
                # seperti storan sebenar: menolak kepala Authorization
                return self.balas(400) if self.headers.get("Authorization") else self.balas(200, S.aset[int(x[1])]["isi"], "application/octet-stream")
            if self.headers.get("Authorization") != "Bearer token-uji":
                return self.balas(401, {"message": "Bad credentials"})
            if x := re.fullmatch(r"/muat/(\d+)/assets", u.path):
                i = next(S.nombor)
                S.aset[i] = {"rel": int(x[1]), "nama": parse_qs(u.query)["name"][0], "isi": data}
                return self.balas(201, {"id": i, "browser_download_url": f"{S.url}/turun/{i}"})
            if not u.path.startswith(f"/repos/{REPO}"):
                return self.balas(404, {"message": "Not Found"})
            try:
                kod, b = self.repo(m, u.path[len(f"/repos/{REPO}"):], parse_qs(u.query), json.loads(data) if data else {})
            except KeyError:
                kod, b = 404, {"message": "Not Found"}
        self.balas(kod, b, "application/octet-stream" if isinstance(b, bytes) else "application/json")

    do_POST = do_PATCH = do_DELETE = do_OPTIONS = do_GET

    def repo(self, m, p, q, d):
        S = self.server
        if p == "":
            return 200, {"permissions": {"push": True}}
        if p == "/dispatches":
            S.dispatch.append(d)
            return 204, None
        # git
        if p == "/git/blobs":
            return 201, {"sha": S.simpan(base64.b64decode(d["content"]))}
        if p == "/git/trees":
            t = dict(S.objek[d["base_tree"]]) if d.get("base_tree") else {}
            for x in d["tree"]:
                if x.get("sha", "") is None:
                    del t[x["path"]]
                else:
                    t[x["path"]] = x.get("sha") or S.simpan(x["content"].encode())
            return 201, {"sha": S.simpan(dict(sorted(t.items())))}
        if x := re.fullmatch(r"/git/trees/([\w-]+)", p):
            return 200, {"tree": [{"path": a, "type": "blob", "sha": b} for a, b in S.fail(x[1]).items()]}
        if p == "/git/commits":
            return 201, {"sha": S.simpan({"tree": d["tree"], "parents": d["parents"], "message": d["message"]})}
        if x := re.fullmatch(r"/git/commits/(\w+)", p):
            return 200, {"tree": {"sha": S.objek[x[1]]["tree"]}}
        if p == "/git/refs":
            S.ref[d["ref"].removeprefix("refs/")] = d["sha"]
            return 201, {}
        if x := re.fullmatch(r"/git/refs?/(.+)", p):
            if m == "DELETE":
                del S.ref[x[1]]
                return 204, None
            if m == "PATCH":
                if S.ref[x[1]] not in S.objek[d["sha"]]["parents"]:
                    return 422, {"message": "Update is not a fast forward"}
                S.ref[x[1]] = d["sha"]
            return 200, {"object": {"sha": S.ref[x[1]]}}
        if x := re.fullmatch(r"/contents/(.+)", p):
            f = S.fail(q["ref"][0])
            if x[1] in f:
                return 200, S.objek[f[x[1]]]
            isi = [{"name": a[len(x[1]) + 1:], "path": a} for a in f if a.startswith(x[1] + "/") and "/" not in a[len(x[1]) + 1:]]
            return (200, isi) if isi else (404, {"message": "Not Found"})
        # release
        if p == "/releases" and m == "POST":
            r = {"id": next(S.nombor), **d}
            S.keluaran[r["id"]] = r
            if not d.get("draft"):  # draf tidak mencipta tag
                S.ref[f"tags/{d['tag_name']}"] = ""
            return 201, S.lihat(r)
        if p == "/releases":
            return 200, [S.lihat(r) for r in S.keluaran.values()]
        if x := re.fullmatch(r"/releases/tags/(.+)", p):
            return 200, S.lihat(next((r for r in S.keluaran.values() if r["tag_name"] == x[1]), None) or S.keluaran[None])
        if x := re.fullmatch(r"/releases/assets/(\d+)", p):
            del S.aset[int(x[1])]
            return 204, None
        r = S.keluaran[int(re.match(r"/releases/(\d+)", p)[1])]
        if p.endswith("/assets"):
            return 200, S.lihat(r)["assets"]
        if m == "DELETE":
            del S.keluaran[r["id"]]
            return 204, None
        r.update(d)
        return 200, S.lihat(r)


if __name__ == "__main__":
    s = Tiruan(int(sys.argv[1]) if len(sys.argv) > 1 else 8790)
    print(s.url, flush=True)
    threading.Event().wait()
