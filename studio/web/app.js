// Studio MV Lirik: antara muka. Semua teks dimasukkan melalui textContent (selamat daripada HTML dalam lirik).
const $ = (s, a = document) => a.querySelector(s);
const isi = $("#isi");

function h(tag, atr = {}, ...anak) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(atr || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "class") e.className = v;
    else if (["value", "checked", "disabled", "selected", "hidden", "indeterminate"].includes(k)) e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...anak.flat(9).filter((x) => x != null && x !== false).map((x) => (x instanceof Node ? x : String(x))));
  return e;
}

const senyap = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const tunggu = (ms) => new Promise((ok) => setTimeout(ok, ms));
let masukBaru = false, tRangka; // masukBaru: paparan seterusnya ialah halaman baharu, jadi animasikan; kemas kini status tidak dianimasikan
function papar(...x) {
  clearTimeout(tRangka);
  isi.replaceChildren(...x.flat().filter((e) => e != null && e !== false));
  isi.classList.remove("keluar", "masuk");
  if (masukBaru) { masukBaru = false; void isi.offsetWidth; isi.classList.add("masuk"); }
}

let tNotis;
function notis(s, salah) {
  const n = $("#notis");
  n.textContent = s;
  n.className = "on" + (salah ? " salah" : "");
  clearTimeout(tNotis);
  tNotis = setTimeout(() => (n.className = ""), salah ? 8000 : 3500);
}

// Di GitHub Pages (tag meta ditambah oleh studio/awan.py) tiada pelayan: awan.js menjawab panggilan yang sama
const repoAwan = $('meta[name="studio-awan"]')?.content;
const awan = repoAwan ? (await import("./awan.js" + new URL(import.meta.url).search)).default(repoAwan) : null;

async function api(m, url, badan) {
  if (awan) try { return await awan.api(m, url, badan); } catch (e) { if (e.masuk) masukSkrin(); throw e; }
  const o = { method: m, headers: { "X-Studio": "1" } };
  if (badan instanceof FormData) o.body = badan;
  else if (badan) { o.body = JSON.stringify(badan); o.headers["Content-Type"] = "application/json"; }
  let r;
  try { r = await fetch(url, o); } catch { throw new Error("Studio tidak dapat dihubungi. Pastikan ia masih berjalan."); }
  if (r.status === 401 && url !== "/masuk") { masukSkrin(); throw Object.assign(new Error("Sila masuk semula."), { masuk: true }); }
  const d = (r.headers.get("content-type") || "").includes("json") ? await r.json() : await r.text();
  if (!r.ok) throw new Error(typeof d?.detail === "string" ? d.detail : d?.detail?.map?.((x) => `${x.loc.slice(1).join(".")}: ${x.msg}`).join("; ") || `Ralat ${r.status}`);
  return d;
}

// Butang yang menjalankan kerja async: dimatikan semasa berjalan, ralat ditunjuk
function butang(teks, fn, kelas = "", atr = {}) {
  const b = h("button", { type: "button", class: "btn " + kelas, ...atr }, teks);
  b.onclick = async () => {
    b.disabled = true;
    try { await fn(b); } catch (e) { notis(e.message, true); } finally { b.disabled = false; }
  };
  return b;
}
const medan = (label, input, nota) => { const id = (input.id ||= "m" + Math.random().toString(36).slice(2, 8)); return h("div", { class: "medan" }, h("label", { for: id }, label), input, nota && h("small", {}, nota)); };
const pilih = (o, v, atr = {}) => h("select", atr, Object.entries(o).map(([k, n]) => h("option", { value: k, selected: k === v }, n)));
const masa = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const salinTeks = async (s) => { await navigator.clipboard.writeText(s); notis("Disalin."); };

const STATUS = { sedia: "Belum dimulakan", beratur: "Menunggu giliran", jalan: "Sedang dibuat", tunggu_semakan: "Preview menunggu kelulusan", siap: "Siap", gagal: "Gagal", batal: "Dibatalkan" };
const LOGO = $("#sisi .jenama img").getAttribute("src");
let INFO, SAYA, pemasa;

// ---------- masuk ----------
function masukSkrin() {
  document.body.classList.add("tetamu");
  if (awan) return masukAwan();
  const k = h("input", { type: "password", autocomplete: "current-password", required: true });
  masukBaru = true;
  papar(h("img", { src: LOGO, alt: "", width: 72, height: 72, style: "display:block;margin-bottom:20px" }), h("h1", {}, "Masuk ke studio"),
    h("form", { class: "kad", onsubmit: async (e) => { e.preventDefault(); try { await api("POST", "/masuk", { kunci: k.value }); await mula(); } catch (x) { notis(x.message, true); } } },
      medan("Kunci pemilik", k, "Kunci ini dipaparkan di tetingkap terminal semasa studio dimulakan, dan disimpan dalam studio/data/kunci-pemilik.txt."),
      h("button", { class: "btn utama" }, "Masuk")));
}

function masukAwan() {
  const k = h("input", { type: "password", autocomplete: "current-password", required: true, placeholder: "github_pat_..." });
  masukBaru = true;
  papar(h("img", { src: LOGO, alt: "", width: 72, height: 72, style: "display:block;margin-bottom:20px" }), h("h1", {}, "Masuk ke studio"),
    h("form", { class: "kad", onsubmit: async (e) => { e.preventDefault(); awan.masuk(k.value); try { await mula(); } catch (x) { if (x.masuk) awan.keluar(); notis(x.message, true); } } }, // buang token hanya jika GitHub menolaknya
      h("input", { type: "text", name: "username", autocomplete: "username", value: awan.repo, hidden: true }), // supaya pengurus kata laluan boleh menyimpan token
      medan("Token GitHub", k, "Disimpan dalam peranti ini sahaja. Jangan kongsi: sesiapa yang memilikinya boleh mengubah repo studio."),
      h("button", { class: "btn utama" }, "Masuk")),
    h("section", { class: "kad" }, h("h2", {}, "Belum ada token?"), h("ol", {},
      h("li", {}, h("a", { href: awan.urlToken, target: "_blank", rel: "noreferrer" }, "Buka halaman token GitHub"), " dan log masuk."),
      h("li", {}, "Di bahagian Repository access, pilih Only select repositories, kemudian ", h("b", {}, awan.repo), "."),
      h("li", {}, "Di bahagian Permissions, pastikan Contents ialah Read and write."),
      h("li", {}, "Tekan Generate token, salin, dan tampal di atas.")),
      h("p", { class: "redup kecil" }, "Sekali sahaja bagi setiap peranti; token kekal selepas aplikasi dikemas kini. Untuk peranti lain, guna link masuk dalam Tetapan.")));
}

// ---------- pilih gaya ----------
function galeri(aktif, onpilih) {
  const g = h("div", { class: "grid", role: "radiogroup", "aria-label": "Gaya MV" }, INFO.gaya.map((x, i) => {
    const im = x.gambar.map((s, k) => h("img", { src: s, alt: k ? "" : `Contoh gaya ${x.nama} daripada MV ${x.mv}`, class: k ? "" : "on" }));
    let t, n = 0;
    const main = () => { if (senyap()) return; clearInterval(t); t = setInterval(() => { im[n].className = ""; n = (n + 1) % im.length; im[n].className = "on"; }, 1100); };
    const henti = () => { clearInterval(t); im[n].className = ""; im[(n = 0)].className = "on"; };
    return h("button", { type: "button", class: "gaya", role: "radio", "aria-checked": String(aktif === x.id), "data-id": x.id, style: `--i:${i}`, onmouseenter: main, onmouseleave: henti, onfocus: main, onblur: henti,
      onclick: () => { g.querySelectorAll(".gaya").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.id === x.id))); onpilih(x.id, g.querySelector(`[data-id="${x.id}"]`)); } },
      h("span", { class: "gambar" }, im), h("span", { class: "ket" }, h("b", {}, x.nama), h("span", { class: "redup kecil" }, `${x.ringkas} Seperti MV ${x.mv}.`)));
  }));
  return g;
}
const cari = (id) => INFO.gaya.find((g) => g.id === id);

// Pilihan khusus gaya; pulangkan {el, baca(), imej()}
function pilihanGaya(gid, lama = {}) {
  const g = cari(gid), el = h("div"), fail = {};
  const kual = pilih(Object.fromEntries(Object.entries(INFO.kualiti).map(([k, n]) => [k, n + (k === g.kualiti ? " (seperti MV asal)" : "")])), lama.kualiti || INFO.kualiti_awal || g.kualiti);
  const fmt = pilih({ youtube: "YouTube 16:9, lagu penuh", tiktok: "TikTok 9:16, klip chorus" }, lama.format || "youtube");
  const arah = h("textarea", { style: "min-height:80px", maxlength: 1000, value: lama.pilihan?.arahan || "", placeholder: "Contoh: tekankan perkataan tentang ibu" });
  const dua = h("div", { class: "dua" }, medan("Kualiti video akhir", kual), g.format.includes("tiktok") && medan("Format", fmt));
  el.append(dua);
  let sumber, sub, ar, ay, aym, ayr, fon;
  if (g.ilustrasi) {
    const p = lama.pilihan || {};
    sumber = pilih({ pustaka: `Ilustrasi MV ${g.mv}`, muatnaik: "Muat naik gambar saya", ...(SAYA.elevenlabs ? { elevenlabs: "Lukisan baharu ikut cerita lagu (guna kredit ElevenLabs)" } : {}) }, p.sumber_imej || "pustaka");
    const muat = h("div", { class: "dua" }, INFO.ilustrasi[gid].peranan.map((r) => medan({ intro: "Intro / outro", verse: "Verse", pre: "Pre-chorus", chorus: "Chorus", bridge: "Bridge" }[r], h("input", { type: "file", accept: "image/*", onchange: (e) => (fail[r] = e.target.files[0]) }))));
    const nota = h("p", { class: "redup kecil" }, "Sekurang-kurangnya satu gambar melintang. Bahagian tanpa gambar guna gambar yang paling hampir. Biarkan bahagian atas gambar lapang untuk lirik.");
    const kemas = () => (muat.hidden = nota.hidden = sumber.value !== "muatnaik");
    sumber.onchange = kemas;
    el.append(medan("Ilustrasi", sumber, SAYA.elevenlabs ? null : `Untuk lukisan baharu yang dijana AI, ${awan ? "lihat" : "masukkan API key ElevenLabs dalam"} Tetapan.`), nota, muat);
    kemas();
    if (gid === "akuarel") {
      sub = h("input", { type: "text", maxlength: 80, value: p.subtajuk || "" });
      el.append(h("div", { class: "dua" }, medan("Baris kecil bawah tajuk (pilihan)", sub), medan("Logo (pilihan)", h("input", { type: "file", accept: "image/png,image/jpeg", onchange: (e) => (fail.logo = e.target.files[0]) }))));
    } else {
      ar = h("input", { type: "text", dir: "rtl", lang: "ar", maxlength: 80, value: p.tajuk_arab || "" });
      ay = h("textarea", { dir: "rtl", lang: "ar", style: "min-height:70px", maxlength: 400, value: p.ayat?.ar || "" });
      aym = h("input", { type: "text", maxlength: 400, value: p.ayat?.ms || "" });
      ayr = h("input", { type: "text", maxlength: 80, value: p.ayat?.ref || "", placeholder: "Surah Al-Isra 17:37" });
      fon = pilih(INFO.fon_arab, p.fon_arab || "amiri");
      el.append(h("details", {}, h("summary", {}, "Tulisan Arab pada intro (pilihan)"), h("div", { class: "dlm" },
        h("p", { class: "redup kecil" }, "Tampal teks Arab yang sudah disahkan. Studio tidak menjana ayat atau hadis."),
        medan("Tajuk Arab", ar), medan("Ayat", ay), h("div", { class: "dua" }, medan("Maksud", aym), medan("Rujukan", ayr)), medan("Fon Arab", fon))));
    }
  }
  if (SAYA.claude) el.append(medan("Arahan tambahan untuk Claude (pilihan)", arah));
  return {
    el,
    baca() {
      const pilihan = {};
      if (arah.value.trim() || lama.pilihan?.arahan) pilihan.arahan = arah.value.trim();
      if (sumber) pilihan.sumber_imej = sumber.value;
      if (sub) pilihan.subtajuk = sub.value.trim();
      if (ar) Object.assign(pilihan, { tajuk_arab: ar.value.trim(), ayat: { ar: ay.value.trim(), ms: aym.value.trim(), ref: ayr.value.trim() }, fon_arab: fon.value });
      return { gaya: gid, format: g.format.includes("tiktok") ? fmt.value : "youtube", kualiti: kual.value, pilihan };
    },
    imej() {
      const f = Object.entries(fail).filter(([k, v]) => v && (k === "logo" || sumber?.value === "muatnaik"));
      if (sumber?.value === "muatnaik" && !f.some(([k]) => k !== "logo") && lama.pilihan?.sumber_imej !== "muatnaik") throw new Error("Pilih sekurang-kurangnya satu gambar untuk ilustrasi.");
      return f;
    },
  };
}
async function hantarImej(id, senarai) {
  for (const [r, f] of senarai) { const d = new FormData(); d.append("peranan", r); d.append("fail", f); await api("POST", `/api/kerja/${id}/imej`, d); }
}

// ---------- buat MV: langkah 1, pilih gaya ----------
function buat() {
  papar(h("h1", {}, "Pilih gaya MV"), h("p", { class: "redup" }, "Rupa setiap gaya diambil terus daripada MV yang sudah siap. Tekan satu untuk mula."),
    !SAYA.claude && h("div", { class: "kotak" }, h("p", {}, "Claude belum disambungkan. MV masih boleh dijana, tetapi keyword, warna dan deskripsi dipilih secara ringkas. ", SAYA.peranan === "pemilik" && h("a", { href: "#/tetapan" }, "Sambungkan Claude"))),
    galeri(draf?.gid, lompat));
}

// Gaya yang ditekan membesar ke tengah skrin, kemudian terbang ke tempatnya dalam halaman lagu
async function lompat(id, kad) {
  const ke = `#/gaya/${id}`;
  if ($(".pop")) return;
  if (senyap() || !kad.animate) { location.hash = ke; return; }
  const g = cari(id), asal = $(".gambar", kad), r = asal.getBoundingClientRect();
  const W = Math.min(720, innerWidth * 0.88, (innerHeight - 190) * 16 / 9), H = W * 9 / 16, X = (innerWidth - W) / 2, Y = (innerHeight - H) / 2 - 44;
  const di = (k) => `translate3d(${k.left}px,${k.top}px,0) scale(${k.width / W})`, tengah = di({ left: X, top: Y, width: W });
  const latar = h("div", { class: "pop-latar" }), gmb = h("div", { class: "pop-kad", style: `width:${W}px;height:${H}px` }, h("img", { src: g.gambar[0], alt: "" }));
  const teks = h("div", { class: "pop-teks", style: `top:${Y + H + 26}px` }, h("b", {}, g.nama), h("span", { class: "redup" }, "Membuka halaman lagu"));
  let langkau;
  const tekan = new Promise((ok) => (langkau = ok));
  const pop = h("div", { class: "pop", role: "status", onclick: () => langkau() }, latar, gmb, teks);
  const gerak = (e, k, o) => e.animate(k, { fill: "forwards", easing: "cubic-bezier(.22,1,.36,1)", ...o });
  document.body.append(pop);
  asal.style.visibility = "hidden";
  try {
    gerak(latar, { opacity: [0, 1] }, { duration: 320, easing: "ease-out" });
    gerak(teks, { opacity: [0, 1], transform: ["translate3d(0,18px,0)", "none"] }, { duration: 480, delay: 170 });
    await gerak(gmb, [{ transform: di(r) }, { transform: `${tengah} translate3d(${-W * 0.015}px,${-H * 0.015}px,0) scale(1.03)`, offset: 0.62 }, { transform: tengah }], { duration: 620 }).finished;
    await Promise.race([tunggu(480), tekan]);
    location.hash = ke;
    let hero;
    for (let i = 0; i < 60 && !(hero = $(".hero .gambar")); i++) await tunggu(16);
    if (!hero) return;
    hero.style.visibility = "hidden";
    gerak(latar, { opacity: [1, 0] }, { duration: 420, easing: "ease-in-out" });
    gerak(teks, { opacity: [1, 0] }, { duration: 160, easing: "ease-out" });
    try { await gerak(gmb, { transform: [tengah, di(hero.getBoundingClientRect())] }, { duration: 640 }).finished; } finally { hero.style.visibility = ""; }
  } finally { asal.style.visibility = ""; pop.remove(); }
}

// ---------- buat MV: langkah 2, genre dan lagu ----------
const GENRE = ["Nasyid", "Selawat", "Balada", "Pop", "Rock", "Akustik", "Irama Malaysia", "Dangdut", "Hip hop", "EDM"];
let draf = null; // borang kekal bila pengguna menukar gaya, dan dibuang selepas dihantar
const drafTerisi = () => !!draf && [draf.tajuk, draf.lirik, draf.url, draf.lagu].some((e) => e.value);

function borangLagu() {
  const d = { gid: null, pg: null, genre: "" };
  let mod = "borang", senarai = null, semakPautan;
  const isiSumber = h("div"), isiPilihan = h("div");
  const auto = h("input", { type: "checkbox" });
  const tajuk = d.tajuk = h("input", { type: "text", maxlength: 120, autocomplete: "off" });
  const lagu = d.lagu = h("input", { type: "file", accept: ".mp3,.wav,.m4a,.aac,.flac,.ogg,audio/*" });
  const lirik = d.lirik = h("textarea", { maxlength: 20000, placeholder: "[Verse 1]\nBaris pertama\nBaris kedua\n\n[Chorus]\n..." });
  const bahasa = pilih({ ms: "Bahasa Melayu", id: "Bahasa Indonesia", en: "Bahasa Inggeris", ar: "Bahasa Arab (ejaan rumi)" }, "ms");
  const url = d.url = h("input", { type: "url", placeholder: "https://drive.google.com/drive/folders/..." });
  const urlL = h("input", { type: "url", placeholder: "Pautan Google Doc atau .txt" });
  const hasilDrive = h("div");
  lagu.onchange = () => { if (!tajuk.value && lagu.files[0]) tajuk.value = lagu.files[0].name.replace(/\.[^.]+$/, "").replace(/_/g, " "); };

  const genre = h("div", { class: "genre", role: "group", "aria-label": "Genre lagu" }, GENRE.map((n) => h("button", { type: "button", "aria-pressed": "false", onclick: (e) => {
    d.genre = d.genre === n ? "" : n;
    genre.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget && !!d.genre)));
  } }, n)));

  const borang = h("div", { class: "muncul" }, h("div", { class: "dua" }, medan("Tajuk lagu", tajuk), medan("Fail lagu (MP3, WAV, M4A)", lagu)),
    medan("Lirik", lirik, "Satu baris satu ayat, ikut susunan nyanyian. Tulis chorus setiap kali ia dinyanyikan. Letak label [Verse], [Chorus], [Bridge] supaya lampu dan babak kena pada masanya."));
  const dariDrive = h("div", { class: "muncul" }, h("div", { class: "dua" }, medan("Pautan Google Drive", url, "Folder yang ada lagu dan lirik (.txt, Word atau Google Doc), atau satu fail lagu. Perkongsian: Sesiapa yang mempunyai pautan."), medan("Pautan lirik (jika berasingan)", urlL)),
    semakPautan = butang("Semak pautan", async () => { senarai = null; hasilDrive.replaceChildren(h("p", { class: "redup", style: "margin-top:16px" }, awan ? "Membaca Google Drive... kira-kira setengah minit." : "Membaca Google Drive...")); try { senarai = (await api("POST", "/api/drive/semak", { url: url.value, ...(urlL.value ? { url_lirik: urlL.value } : {}) })).lagu; } catch (e) { hasilDrive.replaceChildren(); throw e; } lukisDrive(); }), hasilDrive);

  url.addEventListener("paste", () => setTimeout(() => /\/folders\//.test(url.value) && !semakPautan.disabled && semakPautan.click())); // tampal link folder = terus semak

  function lukisDrive() {
    hasilDrive.replaceChildren(...senarai.map((s) => {
      s.on = h("input", { type: "checkbox", checked: true });
      s.t = h("input", { type: "text", value: s.tajuk, maxlength: 120 });
      s.g = pilih(Object.fromEntries(INFO.gaya.map((g) => [g.id, g.nama])), d.gid);
      s.l = h("textarea", { style: "min-height:130px", placeholder: s.fail_lirik ? "" : "Tampal lirik di sini" });
      return h("div", { class: "lagu-drive muncul" }, h("label", { class: "semak medan" }, s.on, h("span", {}, h("b", {}, s.fail_lagu), h("br"), h("span", { class: "redup kecil" }, s.fail_lirik ? `Lirik: ${s.fail_lirik}` : "Lirik tidak dijumpai dalam folder ini"))),
        h("div", { class: "dua" }, medan("Tajuk", s.t), medan("Gaya untuk lagu ini", s.g)), !s.fail_lirik && medan("Lirik", s.l));
    }));
  }
  const tab = h("div", { class: "tab" }, [["borang", "Manual: muat naik MP3"], ["drive", "Auto: link Google Drive"]].map(([id, n]) => h("button", { type: "button", "data-mod": id, onclick: () => { mod = id; lukis(); } }, n)));
  function lukis() {
    tab.classList.toggle("kanan", mod === "drive");
    tab.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mod === mod)));
    isiSumber.replaceChildren(mod === "borang" ? borang : dariDrive);
  }
  async function hantar(b) {
    const o = d.pg.baca(), im = d.pg.imej(), gid = d.gid;
    if (d.genre && SAYA.claude) o.pilihan.arahan = `Genre lagu: ${d.genre}. ${o.pilihan.arahan || ""}`.trim().slice(0, 1000);
    let kerja;
    b.textContent = "Menghantar...";
    try {
      if (mod === "borang") {
        if (!lagu.files[0]) throw new Error("Pilih fail lagu dahulu.");
        const f = new FormData();
        for (const [k, v] of Object.entries({ tajuk: tajuk.value, lirik: lirik.value, gaya: gid, format: o.format, kualiti: o.kualiti, auto: auto.checked, bahasa: bahasa.value, pilihan: JSON.stringify(o.pilihan), mula: false })) f.append(k, v);
        f.append("lagu", lagu.files[0]);
        kerja = [await api("POST", "/api/kerja", f)];
      } else {
        const p = (senarai || []).filter((s) => s.on.checked);
        if (!p.length) throw new Error("Semak pautan Drive dan pilih sekurang-kurangnya satu lagu.");
        const lain = o.pilihan.arahan ? { pilihan: { arahan: o.pilihan.arahan } } : {}; // genre dan arahan juga untuk lagu yang guna gaya lain
        kerja = (await api("POST", "/api/kerja/drive", { url: url.value, ...(urlL.value ? { url_lirik: urlL.value } : {}), auto: auto.checked, bahasa: bahasa.value, mula: false,
          lagu: p.map((s) => ({ lagu_id: s.lagu_id, tajuk: s.t.value, ...(s.l.value.trim() ? { lirik: s.l.value } : {}), ...(s.g.value === gid ? o : { gaya: s.g.value, ...lain }) })) })).kerja;
      }
      for (const j of kerja) { if (j.gaya === gid) await hantarImej(j.id, im); await api("POST", `/api/kerja/${j.id}/semula`); }
      draf = null;
      location.hash = kerja.length === 1 ? `#/kerja/${kerja[0].id}` : "#/kerja";
    } finally { b.textContent = "Jana MV"; }
  }
  d.tukar = (id) => {
    if (id === d.gid) return;
    senarai?.forEach((s) => s.g && s.g.value === d.gid && (s.g.value = id));
    d.gid = id;
    d.pg = pilihanGaya(id);
    isiPilihan.replaceChildren(d.pg.el);
  };
  d.el = [
    h("section", { class: "kad" }, h("h2", {}, "Genre lagu"), genre, h("p", { class: "redup kecil", style: "margin:12px 0 0" }, SAYA.claude ? "Pilihan. Claude menggunakannya untuk memilih keyword dan warna." : "Pilihan ini digunakan oleh Claude. Sambungkan Claude dalam Tetapan dahulu.")),
    h("section", { class: "kad" }, h("h2", {}, "Lagu dan lirik"), tab, isiSumber),
    h("section", { class: "kad" }, h("h2", {}, "Pilihan video"), isiPilihan, medan("Bahasa nyanyian", bahasa),
      h("label", { class: "semak medan" }, auto, h("span", {}, "Terus render video penuh", h("br"), h("span", { class: "redup kecil" }, "Tanpa tanda ini, studio berhenti pada preview 20 saat dan menunggu kelulusan."))), butang("Jana MV", hantar, "utama besar")),
  ];
  lukis();
  return d;
}
function halamanLagu(id) {
  const g = cari(id);
  if (!g) { location.hash = "#/"; return; }
  draf ||= borangLagu();
  draf.tukar(id);
  papar(h("div", { class: "hero" }, h("div", { class: "gambar" }, h("img", { src: g.gambar[0], alt: `Contoh gaya ${g.nama}`, class: "on" })),
    h("div", {}, h("h1", {}, g.nama), h("p", { class: "redup" }, g.ringkas), h("a", { class: "btn", href: "#/" }, "Tukar gaya"))), draf.el);
}

// ---------- senarai ----------
const statusTeks = (j) => (j.status === "jalan" ? `${j.langkah_senarai.find((l) => l.id === j.langkah)?.nama || "Sedang dibuat"}${j.kemajuan != null ? ` ${j.kemajuan}%` : ""}` : STATUS[j.status]);
async function senaraiKerja() {
  const { kerja } = await api("GET", "/api/kerja");
  if (location.hash !== "#/kerja") return;
  papar(h("h1", {}, "MV saya"), kerja.length ? h("div", { class: "senarai" }, kerja.map((j) => h("a", { class: "kerja", href: `#/kerja/${j.id}` }, h("img", { src: j.pautan.bingkai || `gaya/${j.gaya}-1.jpg`, alt: "", style: j.pautan.bingkai ? "" : "opacity:.35" }),
    h("div", {}, h("b", {}, j.tajuk), h("div", { class: "redup kecil" }, `${j.gaya_nama}${j.format === "tiktok" ? " TikTok" : ""}, oleh ${j.sumber}`)), h("span", { class: `status s-${j.status}` }, statusTeks(j))))) : h("p", { class: "redup" }, "Belum ada MV. ", h("a", { href: "#/" }, "Buat MV pertama")));
  pemasa = setTimeout(() => senaraiKerja().catch(() => {}), awan ? 15000 : 5000);
}

// ---------- satu kerja ----------
let versi = "";
async function satu(id, paksa) {
  const j = await api("GET", `/api/kerja/${id}`);
  if (location.hash !== `#/kerja/${id}`) return;
  const aktif = ["jalan", "beratur"].includes(j.status);
  if (paksa || versi !== id + j.status + j.langkah + j.dikemas) { versi = id + j.status + j.langkah + j.dikemas; lukisKerja(j); }
  const m = $("#maju");
  if (m) { m.hidden = j.kemajuan == null; $("i", m).style.transform = `translate3d(${(j.kemajuan || 0) - 100}%,0,0)`; $("#stat").textContent = statusTeks(j); }
  if (aktif) pemasa = setTimeout(() => satu(id).catch((e) => notis(e.message, true)), awan ? 8000 : 2500);
}

function lukisKerja(j) {
  const id = j.id, aktif = ["jalan", "beratur"].includes(j.status), semak = () => satu(id, true);
  const tindak = async (f) => { await f(); clearTimeout(pemasa); await semak(); };
  const pos = (p, b) => () => tindak(() => api("POST", `/api/kerja/${id}/${p}`, b));
  const vid = j.pautan.video || j.pautan.preview;
  // Video dalam release GitHub mungkin tidak boleh dimainkan terus oleh sesetengah pelayar: undur kepada preview
  const undur = (e) => { if (j.pautan.preview && e.target.src !== j.pautan.preview) e.target.src = j.pautan.preview; };
  const kiri = h("div", {},
    vid ? h("video", { src: vid, controls: true, playsinline: true, preload: "metadata", poster: j.pautan.bingkai, onerror: undur }) : h("img", { src: `gaya/${j.gaya}-1.jpg`, alt: `Contoh gaya ${j.gaya_nama}`, style: "width:100%;border-radius:12px;opacity:.3;display:block" }),
    h("p", { class: "redup kecil", style: "margin-top:10px" }, j.video ? `Video penuh ${j.video.saiz}, ${j.video.fps} fps, ${masa(j.video.durasi)}, ${j.video.mb} MB` : j.preview ? `Preview ${masa(j.preview.dari)} hingga ${masa(j.preview.hingga)} dalam lagu, resolusi rendah. Video akhir: ${INFO.kualiti[j.kualiti]}.` : "Contoh gaya. Preview lagu ini akan dipaparkan di sini."),
    h("div", { class: "baris" }, j.status === "tunggu_semakan" && butang("Lulus, render video penuh", pos("lulus"), "utama"), j.pautan.video && h("a", { class: "btn utama", href: j.pautan.muat || j.pautan.video + "&muat=1" }, "Muat turun video"),
      ["gagal", "batal", "sedia"].includes(j.status) && butang(j.status === "sedia" ? "Mula" : "Sambung semula", pos("semula"), "utama"), aktif && butang("Batalkan", pos("batal"), "bahaya")));
  const kanan = h("div", { class: "kad" }, h("div", { id: "stat", class: `status s-${j.status}`, style: "white-space:normal" }, statusTeks(j)), h("div", { id: "maju", class: "maju", hidden: true }, h("i")),
    h("ol", { class: "langkah", style: "margin-top:12px" }, j.langkah_senarai.map((l) => h("li", { class: l.siap ? "siap" : l.id === j.langkah ? (j.status === "jalan" ? "kini" : "ralat") : "" }, l.nama, l.tempoh != null && l.siap && h("span", { class: "redup kecil" }, l.tempoh < 60 ? `${l.tempoh}s` : `${Math.round(l.tempoh / 60)} min`)))));
  papar(h("h1", {}, j.tajuk), h("p", { class: "redup" }, `${j.gaya_nama}${j.format === "tiktok" ? ", TikTok 9:16" : ""}`),
    j.mesej && h("div", { class: "kotak salah" }, h("p", {}, j.mesej)),
    awan && aktif && h("div", { class: "kotak" }, h("p", {}, "MV dibuat oleh komputer GitHub. Laman ini boleh ditutup dan dibuka semula dari mana-mana peranti.", j.run && [" ", h("a", { href: j.run, target: "_blank", rel: "noreferrer" }, "Lihat larian")])),
    j.ralat && h("div", { class: "kotak salah" }, h("p", {}, j.ralat)),
    j.catatan.length > 0 && h("div", { class: "kotak" }, h("b", {}, "Catatan"), h("ul", {}, j.catatan.map((c) => h("li", {}, c)))),
    h("div", { class: "susun" }, kiri, kanan), !aktif && suntingan(j, tindak));
}

function suntingan(j, tindak) {
  const id = j.id, ubah = (b) => tindak(async () => { const r = await api("PATCH", `/api/kerja/${id}`, b); notis(r.dibuat_semula_dari ? "Disimpan. MV sedang dibina semula." : "Disimpan."); scrollTo({ top: 0, behavior: "smooth" }); });
  const lipat = (t, ...x) => h("details", {}, h("summary", {}, t), h("div", { class: "dlm" }, x));
  const s = h("section", {}, h("h2", {}, "Edit"));

  if (j.timing) {
    const ragu = j.timing.filter((l) => l.status !== "OK").length;
    const baris = j.timing.map((l) => ({ l, a: h("input", { type: "number", step: "0.05", min: 0, value: l.mula.toFixed(2), "aria-label": `Mula ${l.id}` }), b: h("input", { type: "number", step: "0.05", min: 0, value: l.tamat.toFixed(2), "aria-label": `Tamat ${l.id}` }), s: h("input", { type: "text", value: l.bahagian, maxlength: 30, "aria-label": `Bahagian ${l.id}` }) }));
    s.append(lipat(`Timing lirik${ragu ? `: ${ragu} baris perlu disemak` : ""}`, h("p", { class: "redup kecil" }, "Masa dalam saat dari awal lagu. Baris bertanda jingga ialah baris yang studio kurang pasti."),
      h("div", { class: "jadual" }, h("table", {}, h("thead", {}, h("tr", {}, ["", "Mula", "Tamat", "Bahagian", "Lirik"].map((x) => h("th", {}, x)))), h("tbody", {}, baris.map((x) => h("tr", { class: x.l.status !== "OK" ? "semak-baris" : "", title: x.l.catatan }, h("td", {}, x.l.id), h("td", {}, x.a), h("td", {}, x.b), h("td", {}, x.s), h("td", {}, x.l.teks)))))),
      h("p"), butang("Simpan timing", async () => {
        const t = {};
        for (const x of baris) { const u = {}; if (+x.a.value !== +x.l.mula.toFixed(2)) u.mula = +x.a.value; if (+x.b.value !== +x.l.tamat.toFixed(2)) u.tamat = +x.b.value; if (x.s.value.trim() !== x.l.bahagian) u.bahagian = x.s.value.trim(); if (Object.keys(u).length) t[x.l.id] = u; }
        if (!Object.keys(t).length) throw new Error("Tiada perubahan.");
        await ubah({ timing: t });
      })));
  }
  if (j.reka) {
    const pisah = (e) => e.value.split(/[\s,]+/).filter(Boolean);
    const kw = h("textarea", { style: "min-height:80px", value: j.reka.keyword_chorus.join(", ") });
    const w = Object.fromEntries(Object.entries({ pink: "Pink", purple: "Ungu", blue: "Biru", green: "Hijau", orange: "Jingga" }).map(([k, n]) => [k, [n, h("textarea", { style: "min-height:70px", value: (j.reka.sintaks[k] || []).join(", ") })]]));
    const typo = j.gaya.startsWith("tipografi");
    const lampu = h("input", { type: "checkbox", checked: j.reka.lampu !== false });
    s.append(lipat("Keyword dan warna", medan("Keyword chorus (lebih besar dan bercahaya)", kw), typo && h("div", { class: "dua" }, Object.values(w).map(([n, e]) => medan(`Perkataan ${n}`, e))), typo && h("label", { class: "semak medan" }, lampu, "Lampu konsert semasa chorus"),
      butang("Simpan keyword dan warna", () => ubah({ reka: { keyword_chorus: pisah(kw), ...(typo ? { sintaks: Object.fromEntries(Object.entries(w).map(([k, [, e]]) => [k, pisah(e)])), lampu: lampu.checked } : {}) } }))));
  }
  const tj = h("input", { type: "text", value: j.tajuk, maxlength: 120 }), lr = h("textarea", { value: j.lirik || "" });
  s.append(lipat("Tajuk dan lirik", medan("Tajuk", tj), medan("Lirik", lr, "Mengubah lirik akan menyelaraskan semula timing."), butang("Simpan tajuk dan lirik", () => ubah({ tajuk: tj.value, lirik: lr.value }))));
  const pg = pilihanGaya(j.gaya, j);
  s.append(lipat("Pilihan gaya dan kualiti", pg.el, butang("Simpan pilihan", () => tindak(async () => { const im = pg.imej(), { gaya, ...o } = pg.baca(); await api("PATCH", `/api/kerja/${id}`, { ...o, mula: false }); await hantarImej(id, im); const k = await api("GET", `/api/kerja/${id}`); if (["sedia", "gagal", "batal"].includes(k.status)) await api("POST", `/api/kerja/${id}/semula`); notis("Disimpan."); }))));
  if (j.timing) {
    const tempat = h("div"); let baru;
    s.append(lipat("Buat MV gaya lain daripada lagu ini", h("p", { class: "redup kecil" }, "Timing diguna semula. MV ini tidak berubah."), galeri(null, (g) => { baru = pilihanGaya(g); tempat.replaceChildren(h("p"), baru.el, butang("Jana MV gaya ini", async () => { const im = baru.imej(); const k = await api("POST", `/api/kerja/${id}/salin`, { ...baru.baca(), mula: false }); await hantarImej(k.id, im); await api("POST", `/api/kerja/${k.id}/semula`); location.hash = `#/kerja/${k.id}`; }, "utama")); }), tempat));
  }
  if (j.deskripsi_youtube) s.append(lipat("Deskripsi YouTube", h("pre", {}, j.deskripsi_youtube), butang("Salin deskripsi", () => salinTeks(j.deskripsi_youtube))));
  const log = h("pre", {}, "Memuatkan...");
  const dl = lipat("Log teknikal", log);
  dl.addEventListener("toggle", async () => { if (dl.open) try { log.textContent = await api("GET", `/api/kerja/${id}/log`); log.scrollTop = 1e9; } catch (e) { log.textContent = e.message; } });
  s.append(dl, h("p"), butang("Padam MV ini", async () => { if (!confirm(`Padam "${j.tajuk}" bersama videonya? Tindakan ini kekal.`)) return; await api("DELETE", `/api/kerja/${id}`); location.hash = "#/kerja"; }, "bahaya"));
  return s;
}

// ---------- tetapan ----------
async function tetapanAwan() {
  const ada = (x) => h("span", { class: `status s-${x ? "siap" : "batal"}` }, x ? "Disambungkan" : "Belum disambungkan");
  const secret = (n) => h("code", {}, n);
  const buka = (t) => h("a", { href: awan.urlSecret, target: "_blank", rel: "noreferrer" }, t);
  papar(h("h1", {}, "Tetapan"),
    h("section", { class: "kad" }, h("h2", {}, "Claude ", ada(SAYA.claude)), h("p", { class: "redup" }, "Claude memadankan lirik dengan vokal, memilih keyword dan warna, dan menulis deskripsi YouTube. Tanpa Claude, pilihan ini dibuat secara ringkas."),
      h("p", {}, "Dengan langganan Pro atau Max:"),
      h("ol", {}, h("li", {}, "Pada komputer yang ada Claude Code, buka terminal dan jalankan ", secret("claude setup-token"), ". Log masuk, kemudian salin token yang dipaparkan."),
        h("li", {}, buka("Buka halaman secret GitHub"), ". Name: ", secret("CLAUDE_CODE_OAUTH_TOKEN"), ". Secret: tampal token. Tekan Add secret."),
        h("li", {}, "Kembali ke sini dan tekan Semak sambungan.")),
      h("p", { class: "redup kecil" }, "Pilihan lain: API key (bayar ikut guna) sebagai secret ", secret("ANTHROPIC_API_KEY"), ".")),
    h("section", { class: "kad" }, h("h2", {}, "ElevenLabs (pilihan) ", ada(SAYA.elevenlabs)), h("p", { class: "redup" }, "Untuk lukisan baharu dalam gaya Lukisan dan Akuarel, menggunakan kredit ElevenLabs. ", buka("Tambah secret"), " bernama ", secret("ELEVENLABS_API_KEY"), ".")),
    h("section", { class: "kad" }, h("h2", {}, "Semak sambungan"), h("p", { class: "redup" }, "Komputer GitHub akan menyemak secret yang sudah dimasukkan. Ambil masa kira-kira seminit."),
      butang("Semak sambungan", async (b) => { await awan.semak(); b.textContent = "Menyemak..."; await new Promise((r) => setTimeout(r, 60000)); SAYA = await api("GET", "/api/saya"); if (location.hash === "#/tetapan") tetapanAwan(); }, "utama")),
    h("section", { class: "kad" }, h("h2", {}, "Peranti lain"), h("p", { class: "redup" }, "Buka link masuk ini pada telefon atau komputer lain. Link mengandungi token anda, jadi hantar kepada diri sendiri sahaja."),
      h("div", { class: "baris" }, butang("Salin link masuk", () => salinTeks(awan.pautanMasuk())), butang("Keluar dari peranti ini", () => { awan.keluar(); SAYA = null; location.hash = "#/"; masukSkrin(); }, "bahaya"))));
}
async function tetapan() {
  if (awan) return tetapanAwan();
  const [t, { kunci }] = await Promise.all([api("GET", "/api/tetapan"), api("GET", "/api/kunci")]);
  const ck = h("input", { type: "password", autocomplete: "off", placeholder: t.anthropic_key || "sk-ant-..." });
  const ek = h("input", { type: "password", autocomplete: "off", placeholder: t.elevenlabs_key || "" });
  const em = h("input", { type: "text", value: t.elevenlabs_model });
  const ag = h("input", { type: "checkbox", checked: t.agent_guna_elevenlabs });
  const ua = h("input", { type: "url", value: t.url_awam, placeholder: "https://mv.domain-anda.com" });
  const nama = h("input", { type: "text", maxlength: 60, placeholder: "Contoh: Agent MV" });
  const baru = h("div");
  const simpan = async (b, s) => { await api("PUT", "/api/tetapan", b); SAYA = await api("GET", "/api/saya"); notis(s); await tetapan(); };
  const perlu = (e) => { if (!e.value.trim()) throw new Error("Tampal API key dahulu."); return e.value; };
  const guna = t.sumber_claude === "langganan" ? "langganan" : t.sumber_claude !== "tiada" && t.anthropic_key ? "api" : "tiada";
  const cara = pilih({ langganan: "Langganan Claude Pro atau Max", api: "API key", tiada: "Tanpa Claude" }, guna);
  const panel = h("div");
  const lukisPanel = () => panel.replaceChildren(...({
    langganan: () => [h("p", {}, "Tiada bayaran API. Penggunaan dikira dalam had langganan anda. Pada komputer yang menjalankan studio:"),
      h("ol", {}, h("li", {}, "Pasang Claude Code daripada ", h("a", { href: "https://claude.com/claude-code", target: "_blank", rel: "noreferrer" }, "claude.com/claude-code"), "."),
        h("li", {}, "Buka terminal dan jalankan ", h("code", {}, "claude auth login"), ", kemudian log masuk dengan akaun langganan anda.")),
      h("p", { class: "redup kecil" }, "Untuk lagu anda sendiri sahaja. Jika studio digunakan oleh orang lain, guna API key."),
      butang(guna === "langganan" ? "Semak log masuk" : "Semak dan guna langganan", () => simpan({ sumber_claude: "langganan" }, "Claude disambungkan melalui langganan anda."), "utama")],
    api: () => [medan(t.anthropic_key ? `API key (tersimpan: ${t.anthropic_key})` : "API key", ck, "Disimpan dalam komputer ini sahaja. Agent tidak boleh membacanya."),
      h("p", { class: "redup" }, "Dibayar ikut penggunaan, berasingan daripada langganan. Dapatkan API key di ", h("a", { href: "https://platform.claude.com/settings/keys", target: "_blank", rel: "noreferrer" }, "platform.claude.com"), "."),
      h("div", { class: "baris" }, butang("Uji dan simpan", () => simpan({ anthropic_key: perlu(ck), sumber_claude: "api" }, "API key Claude sah dan disimpan."), "utama"),
        ...(t.anthropic_key && guna !== "api" ? [butang("Guna API key tersimpan", () => simpan({ sumber_claude: "api" }, "Studio kini menggunakan API key."))] : []),
        ...(t.anthropic_key && !t.anthropic_env ? [butang("Buang", () => simpan({ anthropic_key: "" }, "API key dibuang."), "bahaya")] : []))],
    tiada: () => [h("p", {}, "Keyword dan warna dipilih daripada senarai MV terdahulu, dan deskripsi YouTube ringkas sahaja."),
      ...(guna === "tiada" ? [] : [butang("Guna tanpa Claude", () => simpan({ sumber_claude: "tiada" }, "Studio kini berjalan tanpa Claude."), "utama")])],
  })[cara.value]());
  cara.onchange = lukisPanel; lukisPanel();
  papar(h("h1", {}, "Tetapan"),
    h("section", { class: "kad" }, h("h2", {}, "Claude"), h("p", { class: "redup" }, "Claude memadankan lirik dengan vokal, memilih keyword dan warna, dan menulis deskripsi YouTube."),
      medan("Cara menggunakan Claude", cara), h("div", {}, panel)),
    h("section", { class: "kad" }, h("h2", {}, "Akses untuk agent AI"), h("p", { class: "redup" }, "Beri agent satu URL dan satu API key. Agent boleh membuat, mengedit, meluluskan dan memuat turun MV. Agent tidak boleh memadam MV atau melihat tetapan ini."),
      medan("URL awam", ua, "Isi jika studio dibuka melalui domain sendiri. Dengan --tunnel, ruang ini diisi secara automatik."), butang("Simpan URL", () => simpan({ url_awam: ua.value }, "URL disimpan.")),
      h("div", { class: "medan", style: "margin-top:26px" }, h("label", { for: "namaAgent" }, "Nama agent"), h("div", { class: "baris" }, h("div", { style: "flex:1 1 220px" }, ((nama.id = "namaAgent"), nama)), butang("Buat API key agent", async () => {
        const k = await api("POST", "/api/kunci", { nama: nama.value.trim() || "Agent" });
        const arahan = `Anda menjaga studio MV lirik saya.\nURL: ${k.url}\nAPI key: ${k.kunci}\nHantar API key pada setiap permintaan sebagai header "Authorization: Bearer <API key>".\nMula dengan membaca panduan: GET ${k.url}/api/panduan`;
        const tempatan = /^http:\/\/(localhost|127\.)/.test(k.url);
        baru.replaceChildren(h("div", { class: "kotak" }, h("p", {}, "Salin sekarang. API key ini tidak akan dipaparkan lagi."), tempatan && h("p", {}, "URL ini hanya boleh dicapai dari komputer ini. Untuk agent di internet, mula studio dengan --tunnel atau isi URL awam di atas, kemudian buat kunci semula.")), h("pre", { id: "arahanAgent" }, arahan), butang("Salin arahan untuk agent", () => salinTeks(arahan), "utama"), h("p"));
      }, "utama"))), baru,
      kunci.length > 0 && h("table", {}, h("tbody", {}, kunci.map((k) => h("tr", {}, h("td", {}, k.nama), h("td", { class: "redup" }, `...${k.hujung}`), h("td", { class: "redup" }, new Date(k.dibuat * 1000).toLocaleDateString("ms-MY")), h("td", { style: "text-align:right" }, butang("Batalkan akses", async () => { if (!confirm(`Batalkan akses "${k.nama}"?`)) return; await api("DELETE", `/api/kunci/${k.id}`); await tetapan(); }, "bahaya"))))))),
    h("section", { class: "kad" }, h("h2", {}, "ElevenLabs (pilihan)"), h("p", { class: "redup" }, "Untuk lukisan baharu dalam gaya Lukisan dan Akuarel. Tanpa ini, studio guna ilustrasi MV terdahulu atau gambar yang dimuat naik."),
      h("div", { class: "dua" }, medan(t.elevenlabs_key ? `API key (tersimpan: ${t.elevenlabs_key})` : "API key", ek), medan("Model imej", em)),
      h("label", { class: "semak medan" }, ag, "Benarkan agent menggunakan kredit ElevenLabs"),
      h("div", { class: "baris" }, butang("Simpan", () => simpan({ ...(ek.value ? { elevenlabs_key: ek.value } : {}), elevenlabs_model: em.value, agent_guna_elevenlabs: ag.checked }, "Disimpan.")), t.elevenlabs_key && !t.elevenlabs_env && butang("Buang API key", () => simpan({ elevenlabs_key: "" }, "API key dibuang."), "bahaya"))));
}

// ---------- laluan ----------
// ---------- menu kiri ----------
const menu = (buka) => { document.body.classList.toggle("buka", buka); $("#menu").setAttribute("aria-expanded", String(buka)); };
$("#menu").onclick = () => { menu(true); $("#nav a[aria-current]")?.focus({ preventScroll: true }); };
$("#tabir").onclick = () => menu(false);
$("#sisi").addEventListener("click", (e) => { if (e.target.closest("a")) menu(false); });
addEventListener("keydown", (e) => { if (e.key === "Escape") menu(false); });
function tandaMenu(bhg) {
  let a;
  document.querySelectorAll("#nav a").forEach((x) => (x.getAttribute("href") === "#/" + (bhg === "gaya" ? "" : bhg) ? (a = x).setAttribute("aria-current", "page") : x.removeAttribute("aria-current")));
  const p = $(".penanda");
  p.style.opacity = a ? 1 : 0;
  if (a) p.style.transform = `translate3d(0,${a.offsetTop}px,0)`;
}

async function laluan(pertama) {
  clearTimeout(pemasa);
  versi = "";
  const ini = location.hash, p = ini.replace(/^#\/?/, "").split("/");
  tandaMenu(p[0]);
  masukBaru = true;
  if (!pertama && !$(".pop") && !senyap()) { // halaman lama pudar dahulu; pop-up sudah menutup skrin, jadi tidak perlu
    isi.classList.add("keluar");
    await tunggu(130);
    if (location.hash !== ini) return;
  }
  scrollTo(0, 0);
  clearTimeout(tRangka);
  tRangka = setTimeout(() => { isi.classList.remove("keluar"); isi.replaceChildren(...[1, 2, 3].map(() => h("div", { class: "rangka" }))); }, 250);
  try {
    if (p[0] === "kerja" && p[1]) await satu(p[1]);
    else if (p[0] === "kerja") await senaraiKerja();
    else if (p[0] === "tetapan") await tetapan();
    else if (p[0] === "gaya") halamanLagu(p[1]);
    else buat();
  } catch (e) {
    if (e.masuk || location.hash !== ini) return;
    notis(e.message, true);
    papar(h("h1", {}, p[1] ? "MV tidak dapat dibuka" : "Halaman tidak dapat dibuka"), h("p", {}, e.message), h("div", { class: "baris" }, butang("Cuba lagi", () => laluan(), "utama"), p[1] && h("a", { class: "btn", href: "#/kerja" }, "Kembali ke MV saya")));
  }
}
async function mula() {
  [SAYA, INFO] = await Promise.all([api("GET", "/api/saya"), api("GET", "/api/gaya")]);
  document.body.classList.remove("tetamu");
  $("#hubung").textContent = SAYA.claude ? "Claude disambungkan" : "Claude belum disambungkan";
  $("#hubung").classList.toggle("ada", !!SAYA.claude);
  await laluan(true);
}
addEventListener("hashchange", () => (SAYA ? laluan() : 0));

// ---------- kemas kini automatik ----------
// Aplikasi yang dipasang memuat dirinya semula apabila versi baharu diterbitkan, tetapi tidak ketika borang
// sedang diisi, kerja sedang dihantar atau video sedang dimainkan. Token dalam localStorage tidak disentuh.
const VERSI = $('meta[name="studio-versi"]')?.content;
if (VERSI) {
  let baharu = "", kotor = false;
  const boleh = () => !kotor && !drafTerisi() && !$(".pop") && !document.hidden && !$("button:disabled") && ![...document.querySelectorAll("video")].some((v) => !v.paused);
  async function semakVersi() {
    if (document.hidden) return;
    try {
      const v = (await fetch(`versi.json?${Date.now()}`, { cache: "no-store" }).then((r) => r.json())).versi;
      baharu = v && v !== VERSI ? v : "";
      if (!baharu || !boleh()) return;
      const [lama, bila] = (sessionStorage.getItem("studio-kemas") || "").split("@");
      if (lama === baharu && Date.now() - bila < 120000) return; // pelayan masih memberi laman lama: jangan muat semula berulang kali
      await fetch(location.pathname, { cache: "reload" }); // gantikan salinan laman dalam cache pelayar
      if (!boleh()) return;
      sessionStorage.setItem("studio-kemas", `${baharu}@${Date.now()}`);
      location.reload();
    } catch { /* tiada internet: cuba lagi kemudian */ }
  }
  for (const e of ["input", "change"]) isi.addEventListener(e, () => (kotor = true));
  addEventListener("hashchange", () => { kotor = false; if (baharu) semakVersi(); });
  document.addEventListener("visibilitychange", semakVersi);
  setInterval(semakVersi, 120000);
  semakVersi();
}

// Pautan masuk: /#kunci=...  (bahagian selepas # tidak dihantar ke pelayan atau log)
const m = location.hash.match(/^#kunci=([\w-]+)$/);
if (m) { history.replaceState(null, "", location.pathname + "#/"); try { if (awan) awan.masuk(m[1]); else await api("POST", "/masuk", { kunci: m[1] }); } catch (e) { notis(e.message, true); } }
mula().catch((e) => { if (!e.masuk && awan) notis(e.message, true); });
