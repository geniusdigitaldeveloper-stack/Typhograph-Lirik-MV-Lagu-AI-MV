// Studio di GitHub Pages: jawab panggilan /api laman ini menggunakan GitHub sahaja (tiada pelayan lain).
//   branch studio-data  lagu/<id>/ = lagu asal, lirik, gambar, preview
//   release mv-<id>     badan release = status kerja (JSON); aset = video akhir
//   repository_dispatch menghidupkan GitHub Actions, yang menjalankan enjin studio (studio/awan.py)
// Token pengguna disimpan dalam pelayar ini sahaja dan dihantar ke api.github.com sahaja.
const API = "https://api.github.com", CABANG = "studio-data";
const SIMPAN = "studio-mv-token"; // JANGAN tukar nama ini: pengguna akan terpaksa memasukkan token semula selepas kemas kini
const AUDIO = ["mp3", "wav", "m4a", "aac", "flac", "ogg"], MAKS = 35e6;
const AKTIF = ["jalan", "beratur"];

export default function buatAwan(repo) {
  const kekal = () => navigator.storage?.persist?.().catch(() => {}); // minta pelayar jangan buang simpanan bila ruang sempit
  let token = localStorage.getItem(SIMPAN) || "", INFO;
  const blob = new Map(); // laluan@versi → URL blob preview

  async function gh(m, url, badan, terima = "application/vnd.github+json") {
    let r;
    try {
      r = await fetch(url.startsWith("/user") ? API + url : `${API}/repos/${repo}${url}`, { method: m, cache: "no-store", body: badan && JSON.stringify(badan),
        headers: { Accept: terima, "X-GitHub-Api-Version": "2022-11-28", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(badan ? { "Content-Type": "application/json" } : {}) } });
    } catch { throw new Error("GitHub tidak dapat dihubungi. Semak sambungan internet."); }
    if (r.status === 401) { const e = new Error("Token tidak sah atau sudah tamat tempoh. Masuk semula dengan token baharu."); e.masuk = true; throw e; }
    if (!r.ok) {
      const e = new Error(r.status === 403 && r.headers.get("x-ratelimit-remaining") === "0" ? "Had GitHub sejam dicapai. Cuba semula sebentar lagi."
        : r.status === 403 ? "Token tiada kebenaran. Buat token dengan kebenaran Contents: Read and write untuk repo ini."
        : r.status === 404 ? "Tidak dijumpai di GitHub." : `GitHub (${r.status}): ${(await r.json().catch(() => ({}))).message || ""}`);
      e.kod = r.status;
      throw e;
    }
    if (r.status === 204) return null;
    return terima.endsWith("json") ? r.json() : r.blob();
  }
  const tiada404 = (p) => p.catch((e) => { if (e.kod === 404) return null; throw e; });

  // ---------- rekod MV (badan release) ----------
  const tulis = (j) => `MV lirik **${j.tajuk.replace(/[^\p{L}\p{N}_ -]/gu, "")}**, gaya ${j.gaya_nama}. Dibuat dengan Studio MV Lirik.\n\n<!--studio\n${JSON.stringify(j).replace(/</g, "\\u003c").replace(/>/g, "\\u003e")}\n-->`;
  const baca = (r) => { const m = /<!--studio\n([\s\S]*?)\n-->/.exec((r.body || "").replace(/\r\n/g, "\n")); try { return m && { ...JSON.parse(m[1]), _r: r.id }; } catch { return null; } };
  async function dapat(id) {
    const j = baca(await gh("GET", `/releases/tags/mv-${id}`));
    if (!j) throw new Error("MV tidak dijumpai.");
    return j;
  }
  async function simpan(j) {
    const { _r, ...x } = j;
    x.dikemas = Date.now() / 1000;
    await gh("PATCH", `/releases/${_r}`, { name: x.tajuk, body: tulis(x) });
    return j;
  }
  const rawak = () => [...crypto.getRandomValues(new Uint8Array(3))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const slug = (t) => t.normalize("NFKD").replace(/[^\x00-\x7f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "") || "lagu";
  const idBaru = (t) => { const s = slug(t); return `${s.length >= 3 ? s : "lagu-" + s}-${rawak()}`; };
  const langkah = (gaya, siap = []) => INFO.langkah.filter((l) => l.id !== "ilustrasi" || INFO.ilustrasi[gaya]).map((l) => ({ ...l, siap: siap.includes(l.id), tempoh: null }));
  const gayaIni = (g) => INFO.gaya.find((x) => x.id === g);

  async function cipta(j) {
    const r = await gh("POST", "/releases", { tag_name: `mv-${j.id}`, target_commitish: CABANG, name: j.tajuk, body: tulis(j), prerelease: true });
    return { ...j, _r: r.id };
  }
  async function hidupkan(j) {
    Object.assign(j, { status: "beratur", langkah: null, kemajuan: null, ralat: null, mesej: null, run: null, tugas: rawak() + rawak(), diminta: Date.now() / 1000 });
    await simpan(j);
    try { await gh("POST", "/dispatches", { event_type: "studio", client_payload: { id: j.id } }); }
    catch (e) { await simpan(Object.assign(j, { status: "gagal", ralat: `Komputer GitHub tidak dapat dihidupkan. ${e.message}` })); throw e; }
    return j;
  }
  const rehat = (j) => { if (AKTIF.includes(j.status)) throw new Error("Kerja sedang berjalan. Batalkan dahulu, atau tunggu hingga selesai."); };

  // ---------- fail dalam branch data ----------
  const b64 = (f) => new Promise((ok, x) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(",") + 1)); r.onerror = () => x(new Error("Fail tidak dapat dibaca.")); r.readAsDataURL(f); });
  // fail: {laluan: Blob | null}; null = padam
  async function komit(fail, mesej) {
    const pokok = [];
    for (const [path, f] of Object.entries(fail)) pokok.push({ path, mode: "100644", type: "blob", sha: f && (await gh("POST", "/git/blobs", { content: await b64(f), encoding: "base64" })).sha });
    for (let cuba = 0; ; cuba++) {
      const hujung = (await gh("GET", `/git/ref/heads/${CABANG}`)).object.sha;
      const lama = (await gh("GET", `/git/commits/${hujung}`)).tree.sha;
      const tree = (await gh("POST", "/git/trees", { base_tree: lama, tree: pokok })).sha;
      const k = (await gh("POST", "/git/commits", { message: mesej, tree, parents: [hujung] })).sha;
      try { return await gh("PATCH", `/git/refs/heads/${CABANG}`, { sha: k }); } catch (e) { if (![409, 422].includes(e.kod) || cuba > 4) throw e; }
    }
  }
  async function sediaCabang() {
    if (await tiada404(gh("GET", `/git/ref/heads/${CABANG}`))) return;
    const tree = (await gh("POST", "/git/trees", { tree: [{ path: "README.md", mode: "100644", type: "blob", content: "# Data Studio MV Lirik\n\nLagu, lirik dan preview yang disimpan oleh aplikasi studio. Jangan edit dengan tangan.\n" }] })).sha;
    const k = (await gh("POST", "/git/commits", { message: "Mula simpanan studio", tree, parents: [] })).sha;
    await gh("POST", "/git/refs", { ref: `refs/heads/${CABANG}`, sha: k });
  }

  // ---------- paparan ----------
  const mentah = (p, v) => `https://raw.githubusercontent.com/${repo}/${CABANG}/${p}?v=${v || 0}`;
  async function paparan(j, penuh) {
    const p = j.pautan || {}, out = {};
    if (p.bingkai) out.bingkai = mentah(p.bingkai, p.v);
    if (p.video) Object.assign(out, { video: p.video, muat: p.video });
    if (p.preview && penuh) { // melalui blob: jenis fail sentiasa video/mp4, jadi iPhone juga boleh memainkannya
      const k = `${p.preview}@${p.v}`;
      if (!blob.has(k)) blob.set(k, await gh("GET", `/contents/${p.preview}?ref=${CABANG}`, null, "application/vnd.github.raw").then((b) => URL.createObjectURL(new Blob([b], { type: "video/mp4" })), () => null));
      if (blob.get(k)) out.preview = blob.get(k);
    }
    const lama = j.status === "beratur" && j.diminta && Date.now() / 1000 - j.diminta > 900;
    return { ...j, pautan: out, mesej: lama ? "Komputer GitHub belum bermula selepas 15 minit. Semak tab Actions dalam repo." : j.mesej };
  }

  // ---------- laluan yang sama seperti API studio ----------
  async function kerjaBaru(d) {
    const f = d.get("lagu"), samb = f.name.split(".").pop().toLowerCase(), tajuk = d.get("tajuk").replace(/[<>"`\\{}$\x00-\x1f]/g, "").replace(/\s+/g, " ").trim().slice(0, 70);
    if (!AUDIO.includes(samb)) throw new Error("Fail lagu mesti MP3, WAV, M4A, AAC, FLAC atau OGG.");
    if (f.size > MAKS) throw new Error("Fail lagu melebihi 35 MB. Guna MP3.");
    if (!tajuk) throw new Error("Tajuk lagu diperlukan.");
    if (d.get("lirik").trim().split("\n").filter((x) => x.trim() && !/^\[.*\]$/.test(x.trim())).length < 2) throw new Error("Lirik terlalu pendek. Tampal lirik penuh, satu baris satu ayat.");
    const id = idBaru(tajuk), data = Object.fromEntries(["lirik", "gaya", "format", "kualiti", "bahasa"].map((k) => [k, d.get(k)]));
    Object.assign(data, { tajuk, auto: d.get("auto") === "true", pilihan: JSON.parse(d.get("pilihan") || "{}") });
    await sediaCabang();
    await komit({ [`lagu/${id}/lagu-asal.${samb}`]: f, [`lagu/${id}/lirik.txt`]: new Blob([data.lirik]) }, `Lagu baharu: ${tajuk}`);
    return rekodBaru(id, data);
  }
  const rekodBaru = (id, data) => cipta({ id, ...data, drive: undefined, gaya_nama: gayaIni(data.gaya).nama, status: "sedia", langkah: null, kemajuan: null, ralat: null, durasi: null, preview: null, video: null,
    dibuat: Date.now() / 1000, sumber: data.drive ? "Google Drive" : "aplikasi", langkah_senarai: langkah(data.gaya), catatan: [], timing: null, reka: null, deskripsi_youtube: null, pautan: {}, belum: true, permintaan: [{ op: "cipta", data }] });

  // Pelayar tidak boleh membaca Drive, jadi komputer GitHub membacanya. Pautan dihantar melalui release draf
  // (hanya pemilik repo boleh melihatnya) dan draf itu dipadam sebaik jawapan diterima.
  let dalamDrive = [];
  async function semakDrive({ url, url_lirik }) {
    for (const u of [url, url_lirik]) if (u && !/^https:\/\/(drive|docs)\.google\.com\//.test(u.trim())) throw new Error("Pautan mesti daripada drive.google.com atau docs.google.com.");
    if (!url) throw new Error("Tampal pautan Google Drive dahulu.");
    await sediaCabang();
    const { id } = await gh("POST", "/releases", { tag_name: `drive-${rawak()}${rawak()}`, target_commitish: CABANG, name: "Semakan Drive", draft: true, body: JSON.stringify({ url: url.trim(), url_lirik: url_lirik?.trim() }) });
    try {
      await gh("POST", "/dispatches", { event_type: "studio-drive", client_payload: { rel: String(id) } });
      for (const had = Date.now() + 240000; Date.now() < had; ) {
        await new Promise((r) => setTimeout(r, 4000));
        const b = JSON.parse((await gh("GET", `/releases/${id}`)).body);
        if (b.ralat) throw new Error(b.ralat);
        if (b.lagu) { dalamDrive = b.lagu; return { lagu: b.lagu.map((x) => ({ lagu_id: x.lagu.id, tajuk: x.tajuk, fail_lagu: x.lagu.laluan, fail_lirik: x.lirik ? x.lirik.laluan || "Google Doc" : null })) }; }
      }
      throw new Error("Komputer GitHub lambat menjawab. Cuba Semak pautan sekali lagi.");
    } finally { await gh("DELETE", `/releases/${id}`).catch(() => {}); }
  }
  async function kerjaDrive({ auto, bahasa, lagu }) {
    const semua = lagu.map((s) => {
      const x = dalamDrive.find((y) => y.lagu.id === s.lagu_id), tajuk = s.tajuk.replace(/[<>"`\\{}$\x00-\x1f]/g, "").replace(/\s+/g, " ").trim().slice(0, 70);
      if (!x) throw new Error("Tekan Semak pautan sekali lagi.");
      if (!tajuk) throw new Error("Setiap lagu perlukan tajuk.");
      if (!s.lirik && !x.lirik) throw new Error(`Lirik untuk "${tajuk}" tidak dijumpai dalam Drive. Tampal lirik di bawah lagu itu.`);
      return { tajuk, lirik: s.lirik || "", gaya: s.gaya, format: s.format || "youtube", kualiti: s.kualiti || INFO.kualiti_awal, bahasa, auto, pilihan: s.pilihan || {}, drive: { lagu: x.lagu, lirik: x.lirik } };
    });
    const kerja = [];
    for (const d of semua) kerja.push(await rekodBaru(idBaru(d.tajuk), d));
    return { kerja };
  }

  async function ubah(id, u) {
    const j = await dapat(id), { mula = true, ...d } = u;
    rehat(j);
    const c = j.belum && j.permintaan?.find((o) => o.op === "cipta");
    if (c) { // belum pernah dijalankan: betulkan permintaan asal terus
      Object.assign(c.data, d, { pilihan: { ...c.data.pilihan, ...d.pilihan } });
      Object.assign(j, c.data, { gaya_nama: gayaIni(c.data.gaya).nama });
    } else {
      const beza = Object.keys(d).filter((k) => k === "pilihan" ? Object.entries(d.pilihan).some(([a, b]) => JSON.stringify(j.pilihan?.[a]) !== JSON.stringify(b)) : JSON.stringify(d[k]) !== JSON.stringify(j[k]));
      if (beza.length) {
        j.permintaan = [...(j.permintaan || []), { op: "ubah", data: { ...Object.fromEntries(beza.map((k) => [k, d[k]])), mula: false } }];
        if (!(j.status === "tunggu_semakan" && beza.every((k) => k === "kualiti")) && ["siap", "tunggu_semakan"].includes(j.status)) j.status = "sedia";
        for (const k of ["kualiti", "format", "pilihan"]) if (beza.includes(k)) j[k] = k === "pilihan" ? { ...j.pilihan, ...d.pilihan } : d[k];
      }
    }
    if (mula && j.status !== "tunggu_semakan" && j.status !== "siap") return { dibuat_semula_dari: "ubah", kerja: await mulakan(j, "semula") };
    return { dibuat_semula_dari: null, kerja: await simpan(j) };
  }
  function mulakan(j, op) {
    j.permintaan = [...(j.permintaan || []).filter((o) => !["semula", "lulus"].includes(o.op)), { op }];
    return hidupkan(j);
  }

  async function imej(id, d) {
    const j = await dapat(id), f = d.get("fail"), peranan = d.get("peranan"), samb = (f.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
    rehat(j);
    if (f.size > 25e6) throw new Error("Gambar melebihi 25 MB.");
    const nama = `imej/${peranan}.${samb}`;
    await komit({ [`lagu/${id}/${nama}`]: f }, `${j.tajuk}: gambar ${peranan}`);
    j.permintaan = [...(j.permintaan || []).filter((o) => o.op !== "imej" || o.peranan !== peranan), { op: "imej", peranan, fail: nama }];
    if (["siap", "tunggu_semakan"].includes(j.status)) j.status = "sedia";
    return simpan(j);
  }

  async function salin(asal, d) {
    const a = await dapat(asal), id = idBaru(a.tajuk), { mula, ...data } = d;
    if (a.permintaan?.length) throw new Error("Tunggu hingga suntingan MV asal siap dahulu.");
    const siap = a.langkah_senarai.filter((l) => l.siap).map((l) => l.id).filter((k) => ["bahan", "vokal", "dengar", "rentak", "selaras"].includes(k));
    return cipta({ id, tajuk: a.tajuk, lirik: a.lirik, bahasa: a.bahasa, auto: a.auto, durasi: a.durasi, ...data, gaya_nama: gayaIni(d.gaya).nama, status: "sedia", langkah: null, kemajuan: null, ralat: null,
      preview: null, video: null, dibuat: Date.now() / 1000, sumber: "aplikasi", langkah_senarai: langkah(d.gaya, siap), catatan: [], timing: null, reka: null, deskripsi_youtube: null, pautan: {}, permintaan: [{ op: "salin", asal, data }] });
  }

  async function padam(id) {
    const j = await dapat(id);
    rehat(j);
    const pokok = await gh("GET", `/git/trees/${CABANG}?recursive=1`);
    const f = pokok.tree.filter((x) => x.type === "blob" && x.path.startsWith(`lagu/${id}/`)).map((x) => [x.path, null]);
    if (f.length) await komit(Object.fromEntries(f), `Padam ${j.tajuk}`);
    await gh("DELETE", `/releases/${j._r}`);
    await tiada404(gh("DELETE", `/git/refs/tags/mv-${id}`));
    return { ok: true };
  }

  async function saya() {
    const r = await gh("GET", "");
    if (!r.permissions?.push) { const e = new Error("Token ini tidak boleh menulis ke repo studio."); e.masuk = true; throw e; }
    const s = await tiada404(gh("GET", `/contents/studio.json?ref=${CABANG}`, null, "application/vnd.github.raw"));
    return { peranan: "pemilik", nama: "pemilik", claude: false, elevenlabs: false, ...(s ? JSON.parse(await s.text()) : {}) };
  }

  async function api(m, url, badan) {
    INFO ||= await fetch("gaya.json" + new URL(import.meta.url).search).then((r) => r.json());
    if (url === "/api/gaya") return INFO;
    if (!token) { const e = new Error("Sila masuk dahulu."); e.masuk = true; throw e; }
    if (url === "/api/saya") return saya();
    if (url === "/api/kerja" && m === "GET") {
      const semua = [];
      for (let p = 1; p < 6; p++) { const r = await gh("GET", `/releases?per_page=100&page=${p}`); semua.push(...r); if (r.length < 100) break; }
      return { kerja: await Promise.all(semua.filter((r) => r.tag_name.startsWith("mv-")).map(baca).filter(Boolean).sort((a, b) => b.dibuat - a.dibuat).map((j) => paparan(j, false))) };
    }
    if (url === "/api/kerja") return kerjaBaru(badan);
    if (url === "/api/drive/semak") return semakDrive(badan);
    if (url === "/api/kerja/drive") return kerjaDrive(badan);
    const [, id, op] = /^\/api\/kerja\/([a-z0-9-]+)(?:\/(\w+))?$/.exec(url) || [];
    if (!id) throw new Error("Tidak disokong dalam aplikasi GitHub.");
    if (!op) return m === "GET" ? paparan(await dapat(id), true) : m === "PATCH" ? ubah(id, badan) : padam(id);
    if (op === "imej") return imej(id, badan);
    if (op === "salin") return salin(id, badan);
    if (op === "log") { const j = await dapat(id); return j.run ? `Log penuh: ${j.run}` : "Belum ada log."; }
    const j = await dapat(id);
    if (op === "batal") { // larian menyemak fail ini setiap 30 saat
      if (!AKTIF.includes(j.status)) throw new Error("Kerja ini tidak sedang berjalan.");
      await komit({ [`lagu/${id}/batal`]: new Blob([j.tugas]) }, `${j.tajuk}: batal`);
      return j;
    }
    rehat(j);
    if (op === "lulus" && j.status !== "tunggu_semakan") throw new Error("Preview belum siap atau kerja tidak menunggu kelulusan.");
    return mulakan(j, op);
  }

  return {
    api, repo,
    masuk(t) { token = t.trim(); localStorage.setItem(SIMPAN, token); kekal(); },
    keluar() { token = ""; localStorage.removeItem(SIMPAN); },
    semak: () => sediaCabang().then(() => gh("POST", "/dispatches", { event_type: "studio-semak" })),
    pautanMasuk: () => `${location.origin}${location.pathname}#kunci=${token}`,
    urlToken: `https://github.com/settings/personal-access-tokens/new?name=${encodeURIComponent("Studio MV Lirik")}&target_name=${encodeURIComponent(repo.split("/")[0])}&expires_in=365&contents=write`,
    urlSecret: `https://github.com/${repo}/settings/secrets/actions/new`,
  };
}
