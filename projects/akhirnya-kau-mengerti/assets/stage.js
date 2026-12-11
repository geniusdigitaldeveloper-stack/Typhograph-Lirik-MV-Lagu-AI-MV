// Audio Spectrum look — one canvas drawn from timeline time (HyperFrames hf-seek protocol).
// Scene: glossy black table in low-angle 3D perspective, a pink FFT spectrum along its back,
// a nozzle on the left printing glowing liquid letters that ride the table to the right and burst
// into sparks, and the sung line as green LCD/pixel type standing at the front edge.
// Every frame is a pure function of t: data comes from window.MV (lyrics/beats/hits) and
// window.SPECTRUM (real FFT of the song, one row per video frame).
(() => {
  "use strict";
  const MV = window.MV, SP = window.SPECTRUM;
  const W = MV.W, H = MV.H, SX = W / 1920, SY = H / 1080;
  const cv = document.getElementById("stage");
  // draw at the capture's device pixel ratio (render --resolution 1440p / 4k) so the canvas stays sharp
  const DPR = window.devicePixelRatio || 1;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  const ctx = cv.getContext("2d");
  const setT = (a, b, c, d, e, f) => ctx.setTransform(a * DPR, b * DPR, c * DPR, d * DPR, e * DPR, f * DPR);

  // ---------- helpers ----------
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const ease = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  function hash(n) {
    n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4;
    n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296;
  }
  const rnd = (i, k) => hash((i * 7919 + k * 104729 + 17) | 0);
  const b64 = (s) => { const bin = atob(s); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; };
  const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const mix = (c, d, t) => [lerp(c[0], d[0], t), lerp(c[1], d[1], t), lerp(c[2], d[2], t)];
  function bsearch(arr, t, key) { // last index with key(arr[i]) <= t, -1 if none
    let lo = 0, hi = arr.length - 1, r = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (key(arr[m]) <= t) { r = m; lo = m + 1; } else hi = m - 1; }
    return r;
  }

  // ---------- data ----------
  const SPEC = b64(SP.data), BASS = b64(SP.bass), NB = SP.bands, NF = SP.frames, SFPS = SP.fps;
  const row = new Float32Array(NB);
  function specRow(t) {
    const f = clamp(t * SFPS, 0, NF - 1), i = Math.floor(f), fr = f - i, j = Math.min(NF - 1, i + 1);
    for (let b = 0; b < NB; b++) row[b] = (SPEC[i * NB + b] * (1 - fr) + SPEC[j * NB + b] * fr) / 255;
    return row;
  }
  function bassAt(t) {
    const f = clamp(t * SFPS, 0, NF - 1), i = Math.floor(f), fr = f - i, j = Math.min(NF - 1, i + 1);
    return (BASS[i] * (1 - fr) + BASS[j] * fr) / 255;
  }
  const CH = MV.chorus; // [[from, to], ...]
  function chorusAmt(t) {
    let v = 0;
    for (const [a, b] of CH) v = Math.max(v, sstep((t - a + 0.5) / 0.5) * (1 - sstep((t - b) / 1.6)));
    return v;
  }
  const HITS = MV.hits.filter((h) => Math.max(h[1], h[2] * 0.85) >= 0.42); // [t, kick, snare, loud, type]

  // ---------- palette & geometry ----------
  const LIQ = MV.liquid; // per-line colours, cycled
  const CAP = MV.caption; // {core, glow, dim}
  const PINK = MV.spectrumColour;
  const G = Object.assign({
    zLq: 110, xNoz: -430, xDis: 700, disLen: 160, lqH: 74,
    zCap: -150, capY: -14, capH: 92, capX: 20, capMaxLen: 1000,
    zSpec: 330, specX0: -360, specX1: 2100, specN: 170, specH: 430,
    zEdge: -120, vMin: 110,
  }, MV.geometry || {});
  const SHOTS = MV.shots;

  // ---------- camera ----------
  const camKeys = MV.camKeys; // [{t, s}] shot index changes, eased over 2.4 s
  function shotBlend(t) {
    const k = bsearch(camKeys, t, (c) => c.t);
    if (k < 0) return SHOTS[camKeys[0].s];
    const cur = SHOTS[camKeys[k].s], prev = SHOTS[k > 0 ? camKeys[k - 1].s : camKeys[k].s];
    const u = ease((t - camKeys[k].t) / (camKeys[k].d || 2.4));
    return { p: [0, 1, 2].map((i) => lerp(prev.p[i], cur.p[i], u)), t: [0, 1, 2].map((i) => lerp(prev.t[i], cur.t[i], u)), f: lerp(prev.f, cur.f, u) };
  }
  function shakeAt(t, c) {
    let dx = 0, dy = 0, dr = 0;
    if (c <= 0.01) return [0, 0, 0];
    let i = bsearch(HITS, t, (h) => h[0]);
    for (; i >= 0 && t - HITS[i][0] < 0.2; i--) {
      const h = HITS[i], tau = t - h[0], s = Math.max(h[1], h[2] * 0.85);
      const env = Math.exp(-tau / 0.05) * s;
      dx += Math.sin(tau * 62 + i) * env * 11;
      dy += Math.cos(tau * 55 + i * 1.7) * env * 9 + env * 6 * (h[1] > h[2] ? -1 : 1);
      dr += Math.sin(tau * 48 + i * 0.7) * env * 0.006;
    }
    return [dx * c, dy * c, dr * c];
  }
  let C = null;
  function camera(t) {
    const s = shotBlend(t), ch = chorusAmt(t);
    const p = s.p.slice(), tg = s.t.slice();
    p[0] += 90 * Math.sin(t * 0.11) + 35 * Math.sin(t * 0.29 + 1.0);
    p[1] += 22 * Math.sin(t * 0.19 + 0.4);
    p[2] += 70 * Math.sin(t * 0.075 + 2.0);
    tg[0] += 55 * Math.sin(t * 0.09 + 0.5);
    tg[1] += 12 * Math.sin(t * 0.13);
    // handheld breathing
    p[0] += 4 * Math.sin(t * 1.3) + 2.5 * Math.sin(t * 2.9 + 1);
    p[1] += 3 * Math.sin(t * 1.7 + 2);
    const [sx, sy, sr] = shakeAt(t, ch);
    const dx = tg[0] - p[0], dy = tg[1] - p[1], dz = tg[2] - p[2];
    const yaw = Math.atan2(dx, dz), hd = Math.hypot(dx, dz), pitch = Math.atan2(dy, hd);
    const roll = 0.012 * Math.sin(t * 0.21) + sr;
    C = { x: p[0], y: p[1], z: p[2], cy: Math.cos(yaw), sy: Math.sin(yaw), cp: Math.cos(pitch), sp: Math.sin(pitch),
      cr: Math.cos(roll), sr: Math.sin(roll), f: s.f * SX, ox: W / 2 + sx * SX, oy: H / 2 + sy * SY };
    return C;
  }
  const P = [0, 0, 0, 0];
  function proj(X, Y, Z, out = P) {
    const x = X - C.x, y = Y - C.y, z = Z - C.z;
    const x1 = C.cy * x - C.sy * z, z1 = C.sy * x + C.cy * z;
    const y2 = C.cp * y - C.sp * z1, z2 = C.sp * y + C.cp * z1;
    const x3 = C.cr * x1 - C.sr * y2, y3 = C.sr * x1 + C.cr * y2;
    const s = C.f / Math.max(z2, 1);
    out[0] = C.ox + x3 * s; out[1] = C.oy - y3 * s; out[2] = s; out[3] = z2;
    return out;
  }

  // ---------- sprites (built once, after the font loads) ----------
  const SPR = { lq: {}, cap: {}, capRefl: {}, drop: [], spark: [], glow: [] };
  const FONT = "VT323";
  let LQ_PX = 128, CAP_PX = 112, ADV_RATIO = 0.5;
  function canvas(w, h) { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }
  function tinted(src, colour, alpha = 1) {
    const c = canvas(src.width, src.height), g = c.getContext("2d");
    g.drawImage(src, 0, 0); g.globalCompositeOperation = "source-in";
    g.fillStyle = typeof colour === "string" ? colour : rgba(colour, alpha); g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  function blurred(src, px) {
    const c = canvas(src.width, src.height), g = c.getContext("2d");
    g.filter = `blur(${px}px)`; g.drawImage(src, 0, 0); return c;
  }
  // blobby mask of one character: blur then threshold → rounded "piped icing" shape
  function liquidMask(ch) {
    const pad = 34, adv = LQ_PX * ADV_RATIO;
    const c = canvas(adv + pad * 2, LQ_PX * 1.05 + pad * 2), g = c.getContext("2d");
    g.font = `${LQ_PX}px ${FONT}`; g.textBaseline = "alphabetic"; g.fillStyle = "#fff";
    const base = pad + LQ_PX * 0.8;
    g.lineJoin = "round"; g.strokeStyle = "#fff"; g.lineWidth = LQ_PX * 0.1;
    g.strokeText(ch, pad, base); g.fillText(ch, pad, base);
    const b = blurred(c, LQ_PX * 0.06), bg = b.getContext("2d");
    const id = bg.getImageData(0, 0, b.width, b.height), d = id.data;
    for (let i = 3; i < d.length; i += 4) { const a = d[i] / 255; d[i] = 255 * sstep((a - 0.32) / 0.22); d[i - 1] = d[i - 2] = d[i - 3] = 255; }
    bg.putImageData(id, 0, 0);
    return { c: b, pad, base, adv };
  }
  // a piped liquid letter = soft glow pool + dark body layers + lit top (stacked in world y when drawn)
  function liquidSprite(mask, col) {
    const m = mask.c;
    const glow = blurred(tinted(m, col, 1), LQ_PX * 0.12);
    const body = tinted(m, mix(col, [0, 0, 0], 0.6), 1);
    const top = canvas(m.width, m.height), tg = top.getContext("2d");
    tg.drawImage(m, 0, 0); tg.globalCompositeOperation = "source-in";
    const gr = tg.createLinearGradient(0, mask.pad, 0, mask.base + 6);
    gr.addColorStop(0, rgba(mix(col, [255, 255, 255], 0.5), 1)); gr.addColorStop(0.5, rgba(col, 1)); gr.addColorStop(1, rgba(mix(col, [0, 0, 0], 0.2), 1));
    tg.fillStyle = gr; tg.fillRect(0, 0, top.width, top.height);
    tg.globalCompositeOperation = "source-over";
    // bevel highlight: mask minus itself shifted → thin bright rim, like light on a glossy tube
    const hl = canvas(m.width, m.height), hg = hl.getContext("2d");
    hg.drawImage(m, 0, 0); hg.globalCompositeOperation = "destination-out"; hg.drawImage(m, LQ_PX * 0.03, LQ_PX * 0.045);
    tg.globalAlpha = 0.9; tg.drawImage(tinted(hl, "#ffffff"), 0, 0);
    return { glow, body, top };
  }
  function captionSprite(ch, core, glow) {
    const pad = 30, adv = CAP_PX * ADV_RATIO;
    const c = canvas(adv + pad * 2, CAP_PX * 1.05 + pad * 2 + 8), g = c.getContext("2d");
    const base = pad + CAP_PX * 0.8;
    const m = canvas(c.width, c.height), mg = m.getContext("2d");
    mg.font = `${CAP_PX}px ${FONT}`; mg.fillStyle = "#fff"; mg.fillText(ch, pad, base);
    g.globalAlpha = 0.9; g.drawImage(blurred(tinted(m, glow, 1), CAP_PX * 0.09), 0, 0);
    g.globalAlpha = 1;
    const dk = tinted(m, mix(core, [0, 0, 0], 0.6), 1);
    for (let k = 6; k >= 1; k--) g.drawImage(dk, 0, k);
    g.drawImage(tinted(m, core, 1), 0, 0);
    // scanline sheen on the LCD letters
    const sh = canvas(c.width, c.height), sg = sh.getContext("2d");
    sg.drawImage(m, 0, 0); sg.globalCompositeOperation = "source-in";
    const gr = sg.createLinearGradient(0, pad, 0, base);
    gr.addColorStop(0, "rgba(255,255,255,0.45)"); gr.addColorStop(0.5, "rgba(255,255,255,0.08)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    sg.fillStyle = gr; sg.fillRect(0, 0, sh.width, sh.height);
    g.drawImage(sh, 0, 0);
    return { c, pad, base, adv };
  }
  function dotSprite(col, r, soft) {
    const c = canvas(r * 2, r * 2), g = c.getContext("2d");
    const gr = g.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, rgba(mix(col, [255, 255, 255], 0.7), 1)); gr.addColorStop(soft, rgba(col, 0.9)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height); return c;
  }
  function dropSprite(col) {
    const r = LQ_PX * 0.26, pad = 30;
    const m = canvas(r * 2 + pad * 2, r * 2 + pad * 2), mg = m.getContext("2d");
    mg.fillStyle = "#fff"; mg.beginPath(); mg.ellipse(pad + r, pad + r, r, r * 0.92, 0, 0, Math.PI * 2); mg.fill();
    const mask = { c: m, pad, base: pad + r * 2, adv: r * 2 };
    return Object.assign(liquidSprite(mask, col), { pad, base: pad + r * 2, adv: r * 2 });
  }
  let READY = false;
  async function build() {
    try { await document.fonts.load(`${LQ_PX}px ${FONT}`); } catch (e) { /* fall back to monospace */ }
    const g = canvas(10, 10).getContext("2d"); g.font = `100px ${FONT}`;
    ADV_RATIO = g.measureText("M").width / 100 || 0.5;
    const chars = new Set(MV.chars);
    for (const ch of chars) {
      if (ch === " ") continue;
      const mask = liquidMask(ch);
      SPR.lq[ch] = LIQ.map((col) => Object.assign(liquidSprite(mask, col), { pad: mask.pad, base: mask.base, adv: mask.adv }));
      SPR.cap[ch] = captionSprite(ch, CAP.core, CAP.glow);
    }
    SPR.drop = LIQ.map(dropSprite);
    SPR.spark = LIQ.map((col) => dotSprite(col, 16, 0.25));
    SPR.glow = LIQ.map((col) => dotSprite(col, 64, 0.05));
    SPR.pinkGlow = dotSprite(PINK, 64, 0.05);
    SPR.white = dotSprite([255, 240, 250], 64, 0.05);
    SPR.bokeh = (MV.wash || [[255, 40, 150], [150, 70, 255], [50, 150, 255], [255, 130, 40], [255, 40, 90], [90, 255, 160]]).map((col) => {
      const r = 64, c = canvas(r * 2, r * 2), g = c.getContext("2d");
      const gr = g.createRadialGradient(r, r, 0, r, r, r);
      gr.addColorStop(0, rgba(col, 0.22)); gr.addColorStop(0.78, rgba(col, 0.3)); gr.addColorStop(0.9, rgba(mix(col, [255, 255, 255], 0.3), 0.55)); gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height); return c;
    });
    READY = true;
  }

  // ---------- liquid string: every printed glyph has an offset o on the conveyor ----------
  // D(t) = how far the conveyor has moved; glyph i is under the nozzle when D == o_i.
  const LQ_ADV = G.lqH * 0.62;
  const items = [], knots = [];
  {
    let O = 0, prevEnd = null;
    MV.plines.forEach((L, li) => {
      const w0 = L.words[0];
      if (prevEnd !== null) O += Math.max(LQ_ADV * 3, G.vMin * (w0.start - prevEnd));
      L.words.forEach((w, wi) => {
        if (wi > 0) O += LQ_ADV * 0.8;
        const o0 = O;
        for (const ch of w.text.toUpperCase()) { items.push({ o: O, ch, col: L.col, line: li }); O += LQ_ADV; }
        const last = knots.length ? knots[knots.length - 1] : null;
        const ts = last ? Math.max(w.start, last[0] + 0.02) : w.start;
        knots.push([ts, o0]);
        knots.push([Math.max(w.end, ts + 0.12), O]);
      });
      prevEnd = knots[knots.length - 1][0];
    });
  }
  const DR = 100, DN = Math.ceil(MV.duration * DR) + 2;
  const Darr = new Float32Array(DN);
  {
    const raw = new Float32Array(DN);
    let k = 0;
    for (let i = 0; i < DN; i++) {
      const t = i / DR;
      while (k < knots.length - 2 && knots[k + 1][0] <= t) k++;
      let v;
      if (t <= knots[0][0]) v = knots[0][1] - G.vMin * (knots[0][0] - t);
      else if (t >= knots[knots.length - 1][0]) v = knots[knots.length - 1][1] + G.vMin * (t - knots[knots.length - 1][0]);
      else { const [ta, oa] = knots[k], [tb, ob] = knots[k + 1]; v = oa + (ob - oa) * (t - ta) / Math.max(1e-3, tb - ta); }
      raw[i] = v;
    }
    const sig = 0.14 * DR, R = Math.ceil(sig * 3), ker = [];
    let ks = 0; for (let j = -R; j <= R; j++) { const w = Math.exp(-0.5 * (j / sig) ** 2); ker.push(w); ks += w; }
    for (let i = 0; i < DN; i++) {
      let s = 0;
      for (let j = -R; j <= R; j++) { const ii = clamp(i + j, 0, DN - 1); s += raw[ii] * ker[j + R]; }
      Darr[i] = s / ks;
    }
  }
  function Dat(t) { const f = clamp(t * DR, 0, DN - 1), i = Math.floor(f), j = Math.min(DN - 1, i + 1); return lerp(Darr[i], Darr[j], f - i); }
  function timeAtD(d) { // first time the conveyor reaches d
    let lo = 0, hi = DN - 1;
    if (Darr[hi] < d) return Infinity;
    while (lo < hi) { const m = (lo + hi) >> 1; if (Darr[m] >= d) hi = m; else lo = m + 1; }
    return lo / DR;
  }
  // instrumental drops: one liquid blob per beat in long gaps, printed on the beat
  for (const [a, b, col] of MV.dropSpans) {
    for (const bt of MV.beats) {
      if (bt < a || bt > b) continue;
      items.push({ o: Dat(bt), ch: null, col, drop: true });
    }
  }
  items.sort((p, q) => p.o - q.o);
  const RUN = G.xDis - G.xNoz; // conveyor distance nozzle → burst
  items.forEach((it, i) => { it.tDis = timeAtD(it.o + RUN + (it.drop ? 0 : LQ_ADV * 0.5)); it.i = i; });
  const byDis = items.filter((it) => isFinite(it.tDis)).sort((p, q) => p.tDis - q.tDis);
  const KICKS = MV.hits.filter((h) => h[1] >= 0.55);

  // ---------- caption (sung line, green LCD type at the front edge) ----------
  const caps = MV.captions; // [{text, words:[{text,start,end}], show, hide}]
  caps.forEach((c) => {
    const up = c.text.toUpperCase();
    const n = up.length;
    const adv = Math.min(G.capH * 0.5 * 1.0, G.capMaxLen / n);
    c.adv = adv; c.h = adv / 0.5; c.x0 = G.capX - (adv * n) / 2;
    // per character appear time: characters of a word type in quickly from its vocal onset
    c.chars = [];
    let pos = 0;
    const rest = c.text;
    c.words.forEach((w) => {
      const at = rest.indexOf(w.text, pos);
      const p0 = at >= 0 ? at : pos;
      const L = w.text.length, step = Math.min(0.045, Math.max(0.015, (w.end - w.start) * 0.6 / L));
      for (let k = 0; k < L; k++) c.chars.push({ i: p0 + k, ch: up[p0 + k], t: w.start + k * step, w });
      pos = p0 + L;
    });
  });

  // ---------- ambient motes (world space → parallax) ----------
  const MOTES = Array.from({ length: 70 }, (_, i) => ({
    x: lerp(-2200, 2600, rnd(i, 1)), y: lerp(60, 1100, rnd(i, 2)), z: lerp(300, 3200, rnd(i, 3)),
    r: lerp(1.5, 5, rnd(i, 4)), sp: lerp(0.05, 0.25, rnd(i, 5)), ph: rnd(i, 6) * 6.28, c: i % 3,
  }));

  // ---------- drawing ----------
  const A = [0, 0, 0, 0], B = [0, 0, 0, 0], Cc = [0, 0, 0, 0];
  // affine for a sprite on a world plane: origin o, axis u (glyph right) and v (glyph up), sizes in world units
  function planeSprite(spr, ox, oy, oz, ux, uy, uz, vx, vy, vz, wWorld, hWorld, alpha, wPx, hPx, img) {
    proj(ox, oy, oz, A);
    proj(ox + ux * wWorld, oy + uy * wWorld, oz + uz * wWorld, B);
    proj(ox + vx * hWorld, oy + vy * hWorld, oz + vz * hWorld, Cc);
    const a = (B[0] - A[0]) / wPx, b = (B[1] - A[1]) / wPx, c = -(Cc[0] - A[0]) / hPx, d = -(Cc[1] - A[1]) / hPx;
    const e = A[0] - a * spr.pad - c * spr.base, f = A[1] - b * spr.pad - d * spr.base;
    setT(a, b, c, d, e, f);
    ctx.globalAlpha = alpha;
    ctx.drawImage(img || spr.c, 0, 0);
  }
  function reset() { setT(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }

  function drawBackground(t, bass, ch) {
    ctx.fillStyle = "#070406"; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    const glow = (x, y, r, col, a) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    glow(W * (0.52 + 0.04 * Math.sin(t * 0.07)), H * 0.05, 900 * SX, [90, 40, 110], 0.28);
    glow(W * 0.08, H * 0.95, 700 * SX, [150, 15, 35], 0.32 + 0.12 * ch);
    glow(W * 0.98, H * 0.6, 650 * SX, [120, 20, 80], 0.18 + 0.1 * ch);
    // pink haze behind the spectrum's bass peak, pumping with the kick
    proj(G.specX0 + 250, 120, G.zSpec + 60, A);
    glow(A[0], A[1], (520 + 260 * bass) * SX, PINK, 0.1 + 0.22 * bass * (0.6 + 0.4 * ch));
    // motes
    for (const m of MOTES) {
      const y = m.y + Math.sin(t * m.sp + m.ph) * 40, x = m.x + Math.cos(t * m.sp * 0.7 + m.ph) * 60;
      proj(x, y, m.z, A);
      if (A[3] < 50 || A[0] < -50 || A[0] > W + 50 || A[1] < -50 || A[1] > H + 50) continue;
      const s = m.r * A[2] * 3.2;
      ctx.globalAlpha = 0.12 + 0.1 * Math.sin(t * 0.8 + m.ph);
      const spr = m.c === 0 ? SPR.pinkGlow : m.c === 1 ? SPR.glow[4] : SPR.white;
      ctx.drawImage(spr, A[0] - s, A[1] - s, s * 2, s * 2);
    }
    reset();
  }

  function topPath() {
    ctx.beginPath();
    proj(-5000, 0, G.zEdge, A); ctx.moveTo(A[0], A[1]);
    proj(5000, 0, G.zEdge, A); ctx.lineTo(A[0], A[1]);
    proj(5000, 0, 3600, A); ctx.lineTo(A[0], A[1]);
    proj(-5000, 0, 3600, A); ctx.lineTo(A[0], A[1]);
    ctx.closePath();
  }
  function drawTable(t, bass, ch, lqCol) {
    // front face
    const xs = [-5000, 5000];
    ctx.beginPath();
    proj(xs[0], 0, G.zEdge, A); ctx.moveTo(A[0], A[1]);
    proj(xs[1], 0, G.zEdge, A); ctx.lineTo(A[0], A[1]);
    proj(xs[1], -4000, G.zEdge, A); ctx.lineTo(A[0], A[1]);
    proj(xs[0], -4000, G.zEdge, A); ctx.lineTo(A[0], A[1]);
    ctx.closePath();
    proj(0, 0, G.zEdge, A); proj(0, -500, G.zEdge, B);
    let g = ctx.createLinearGradient(0, A[1], 0, B[1]);
    g.addColorStop(0, "#120b10"); g.addColorStop(0.25, "#080507"); g.addColorStop(1, "#030203");
    ctx.fillStyle = g; ctx.fill();
    // top surface
    ctx.beginPath();
    proj(xs[0], 0, G.zEdge, A); ctx.moveTo(A[0], A[1]);
    proj(xs[1], 0, G.zEdge, A); ctx.lineTo(A[0], A[1]);
    proj(xs[1], 0, 3600, A); ctx.lineTo(A[0], A[1]);
    proj(xs[0], 0, 3600, A); ctx.lineTo(A[0], A[1]);
    ctx.closePath();
    proj(0, 0, G.zEdge, A); proj(0, 0, 3600, B);
    g = ctx.createLinearGradient(0, A[1], 0, B[1]);
    g.addColorStop(0, "#161015"); g.addColorStop(0.35, "#0c080b"); g.addColorStop(1, "#070406");
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.globalCompositeOperation = "lighter";
    // gloss pools: pink under the spectrum (bass), liquid colour around the burst zone
    proj(G.specX0 + 260, 0, G.zSpec - 40, A);
    let s = (420 + 300 * bass) * A[2];
    ctx.globalAlpha = 0.18 + 0.4 * bass * (0.5 + 0.5 * ch);
    setT(1, 0, 0, 0.32, 0, A[1] * 0.68); ctx.drawImage(SPR.pinkGlow, A[0] - s, A[1] - s, s * 2, s * 2);
    reset(); ctx.globalCompositeOperation = "lighter";
    proj(G.xDis, 0, G.zLq, A); s = (300 + 140 * bass) * A[2];
    ctx.globalAlpha = 0.22 + 0.25 * bass;
    setT(1, 0, 0, 0.35, 0, A[1] * 0.65); ctx.drawImage(SPR.glow[lqCol], A[0] - s, A[1] - s, s * 2, s * 2);
    reset();
    ctx.restore();
    // front edge highlight
    proj(-1400, 0, G.zEdge, A); proj(2400, 0, G.zEdge, B);
    g = ctx.createLinearGradient(A[0], A[1], B[0], B[1]);
    g.addColorStop(0, "rgba(255,190,220,0)"); g.addColorStop(0.45, `rgba(255,200,225,${0.22 + 0.2 * bass})`); g.addColorStop(1, "rgba(255,190,220,0)");
    ctx.strokeStyle = g; ctx.lineWidth = 2 * SX; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
  }

  function drawSpectrum(t, bass, ch, refl) {
    const r = specRow(t), N = G.specN;
    const hmax = G.specH * (0.75 + 0.35 * ch);
    const batches = 6, per = Math.ceil(N / batches);
    const caps = [];
    ctx.globalCompositeOperation = "lighter";
    for (let pass = 0; pass < 2; pass++) {
      for (let bi = 0; bi < batches; bi++) {
        ctx.beginPath();
        let wsum = 0, cnt = 0;
        for (let k = bi * per; k < Math.min(N, (bi + 1) * per); k++) {
          const u = k / (N - 1), x = lerp(G.specX0, G.specX1, u);
          const fb = u * (NB - 1), i0 = Math.floor(fb), fr = fb - i0;
          const v = lerp(r[i0], r[Math.min(NB - 1, i0 + 1)], fr);
          const h = 4 + Math.pow(v, 1.15) * hmax;
          proj(x, 0, G.zSpec, A);
          proj(x, refl ? -h * 0.85 : h, G.zSpec, B);
          ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]);
          if (pass === 1 && !refl && ch > 0.05 && k % 2 === 0) { caps.push(B[0], B[1], B[2]); }
          wsum += A[2]; cnt++;
        }
        const sc = wsum / Math.max(1, cnt);
        if (refl) {
          ctx.strokeStyle = rgba(PINK, pass === 0 ? 0.05 : 0.16);
          ctx.lineWidth = (pass === 0 ? 7 : 2.4) * sc * 1.1;
        } else {
          ctx.strokeStyle = pass === 0 ? rgba(PINK, 0.11 + 0.08 * bass) : rgba(mix(PINK, [255, 255, 255], 0.12 + 0.2 * bass), 0.92);
          ctx.lineWidth = (pass === 0 ? 8 : 2.4) * sc * 1.1;
        }
        ctx.stroke();
      }
    }
    // white-hot peak caps in the chorus
    for (let i = 0; i < caps.length; i += 3) {
      const s = 3.2 * caps[i + 2] * 2.2;
      ctx.globalAlpha = 0.6 * ch; ctx.drawImage(SPR.white, caps[i] - s, caps[i + 1] - s, s * 2, s * 2);
    }
    reset();
  }

  function liquidState(t) {
    const D = Dat(t);
    const lo = bsearch(items, D - RUN - G.disLen - LQ_ADV * 2, (it) => it.o) + 1;
    const hi = bsearch(items, D, (it) => it.o);
    return { D, lo, hi };
  }
  // Letters lie on the table rotated 180° (glyph right → -x, glyph up → towards the camera), so the
  // order on the conveyor (first printed = furthest right) matches the letter orientation.
  function drawLiquid(t, st, bass) {
    const lift = 0.85, vy = Math.sin(lift), vz = -Math.cos(lift);
    const TH = 20; // thickness of the piped letter (world units)
    for (let i = st.hi; i >= Math.max(0, st.lo); i--) {
      const it = items[i];
      const run = st.D - it.o; // distance travelled since the nozzle
      if (run < 0) continue;
      const grow = sstep(run / (LQ_ADV * 1.1));
      const x = G.xNoz + run;
      let a = 1, sc = 0.3 + 0.7 * grow, lift2 = 0;
      const dis = (x - LQ_ADV * 0.5 - G.xDis) / G.disLen;
      if (dis > 0) { a = 1 - sstep(dis); sc *= 1 + 0.3 * dis; lift2 = 22 * dis; }
      if (a <= 0.01) continue;
      const spr = it.drop ? SPR.drop[it.col] : SPR.lq[it.ch] && SPR.lq[it.ch][it.col];
      if (!spr) continue;
      const wPx = spr.adv, hPx = it.drop ? spr.adv : LQ_PX * 0.8;
      const ww = (it.drop ? LQ_ADV * 0.9 : LQ_ADV) * sc, hh = (it.drop ? LQ_ADV * 0.9 : G.lqH) * sc;
      // kick bounce on freshly printed letters
      const bounce = bass * 6 * (1 - sstep(run / 500));
      const ox = x, oz = G.zLq - vz * hh * 0.5, y0 = lift2;
      ctx.globalCompositeOperation = "lighter";
      planeSprite(spr, ox, y0, oz, -1, 0, 0, 0, vy, vz, ww, hh, a * 0.7, wPx, hPx, spr.glow);
      ctx.globalCompositeOperation = "source-over";
      for (let k = 0; k < 4; k++) planeSprite(spr, ox, y0 + (TH + bounce) * k / 4, oz, -1, 0, 0, 0, vy, vz, ww, hh, a, wPx, hPx, spr.body);
      planeSprite(spr, ox, y0 + TH + bounce, oz, -1, 0, 0, 0, vy, vz, ww, hh, a, wPx, hPx, spr.top);
    }
    reset();
  }

  function currentColour(st) {
    const i = clamp(st.hi, 0, items.length - 1);
    return items.length ? items[i].col : 0;
  }

  function drawNozzle(t, st, col, bass) {
    const tipY = 78, x = G.xNoz, z = G.zLq;
    // printing? conveyor speed
    const sp = (Dat(t + 0.04) - Dat(t - 0.04)) / 0.08;
    const printing = sstep((sp - G.vMin * 1.4) / 120);
    const c = LIQ[col];
    // liquid stream nozzle → table
    if (printing > 0.02) {
      proj(x, tipY, z, A); proj(x + 6, 2, z, B);
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = rgba(c, 0.35 * printing); ctx.lineWidth = 14 * A[2]; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
      ctx.strokeStyle = rgba(mix(c, [255, 255, 255], 0.5), 0.9 * printing); ctx.lineWidth = 4.5 * A[2];
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
      reset();
    }
    // tube: down from the tip, bend, then away to the left out of frame
    const pts = [];
    pts.push([x, tipY + 16, z]);
    pts.push([x, 250, z]);
    for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI / 2; pts.push([x - 130 + 130 * Math.cos(a), 250 + 130 * Math.sin(a), z]); }
    pts.push([x - 900, 380, z]); pts.push([x - 4000, 380, z]);
    const layers = [[46, "#0d0a0d"], [38, "#1d171c"], [20, "#2d252b"], [5, "rgba(160,140,155,0.5)"]];
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    layers.forEach(([w, colr], li) => {
      ctx.strokeStyle = colr;
      for (let k = 0; k < pts.length - 1; k++) {
        const [x0, y0, z0] = pts[k], [x1, y1, z1] = pts[k + 1];
        const off = li >= 2 ? (li === 2 ? 6 : 13) : 0;
        proj(x0 - off * 0.2, y0 + off, z0 - off, A); proj(x1 - off * 0.2, y1 + off, z1 - off, B);
        ctx.lineWidth = w * (A[2] + B[2]) * 0.5;
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
      }
    });
    // nozzle cone + glowing tip
    proj(x, tipY + 30, z, A); proj(x, tipY, z, B);
    ctx.fillStyle = "#151116";
    ctx.beginPath(); ctx.moveTo(A[0] - 15 * A[2], A[1]); ctx.lineTo(A[0] + 15 * A[2], A[1]); ctx.lineTo(B[0] + 5 * B[2], B[1]); ctx.lineTo(B[0] - 5 * B[2], B[1]); ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = "lighter";
    const s = (36 + 26 * printing + 18 * bass) * B[2];
    ctx.globalAlpha = 0.55 + 0.45 * printing; ctx.drawImage(SPR.glow[col], B[0] - s, B[1] - s, s * 2, s * 2);
    // light the tube from below
    proj(x, tipY + 70, z, A); const s2 = 90 * A[2];
    ctx.globalAlpha = 0.25 + 0.3 * printing; ctx.drawImage(SPR.glow[col], A[0] - s2, A[1] - s2, s2 * 2, s2 * 2);
    reset();
  }

  function particlePos(it, j, tau, out) {
    const r1 = rnd(it.i, j * 7 + 1), r2 = rnd(it.i, j * 7 + 2), r3 = rnd(it.i, j * 7 + 3), r4 = rnd(it.i, j * 7 + 4);
    const k = 1.1, e = (1 - Math.exp(-k * tau)) / k;
    const vx = 40 + 300 * r1, vy = 110 + 360 * r2, vz = (r3 - 0.5) * 260;
    const sw = 26 + 40 * r4, om = 2.5 + 4 * r1, ph = r2 * 6.28;
    out[0] = G.xDis + 20 + (r4 - 0.3) * 60 + vx * e + Math.sin(om * tau + ph) * sw * tau;
    out[1] = 14 + r3 * 40 + vy * e - 35 * tau * tau + Math.cos(om * tau * 0.8 + ph) * sw * 0.7 * tau;
    out[2] = G.zLq + (r1 - 0.5) * 40 + vz * e;
    return out;
  }
  const Q = [0, 0, 0], Q2 = [0, 0, 0];
  function drawParticles(t, ch) {
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    let i = bsearch(byDis, t, (it) => it.tDis);
    const n = Math.round(12 + 14 * ch);
    for (; i >= 0 && t - byDis[i].tDis < 2.6; i--) {
      const it = byDis[i];
      const nn = it.drop ? Math.round(n * 0.7) : n, c = LIQ[it.col];
      for (let j = 0; j < nn; j++) {
        const life = 0.9 + 1.5 * rnd(it.i, j * 7 + 5), delay = 0.28 * rnd(it.i, j * 7 + 6);
        const tau = t - it.tDis - delay;
        if (tau <= 0 || tau >= life) continue;
        const fade = Math.pow(1 - tau / life, 1.3) * sstep(tau / 0.05);
        particlePos(it, j, tau, Q); particlePos(it, j, Math.max(0, tau - 0.07), Q2);
        proj(Q[0], Q[1], Q[2], A); proj(Q2[0], Q2[1], Q2[2], B);
        const sz = (2.2 + 3.5 * rnd(it.i, j * 7 + 0)) * A[2];
        ctx.strokeStyle = rgba(c, 0.55 * fade); ctx.lineWidth = sz * 0.9;
        ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(A[0], A[1]); ctx.stroke();
        ctx.globalAlpha = fade;
        const s = sz * 2.4;
        ctx.drawImage(SPR.spark[it.col], A[0] - s, A[1] - s, s * 2, s * 2);
        ctx.globalAlpha = 1;
      }
    }
    // kick bursts from the burst zone (stronger in the chorus)
    let k = bsearch(KICKS, t, (h) => h[0]);
    const col = currentColour(liquidState(t));
    for (; k >= 0 && t - KICKS[k][0] < 1.2; k--) {
      const h = KICKS[k], amt = (0.25 + 0.75 * ch) * h[1];
      const cnt = Math.round(18 * amt);
      const pseudo = { i: 50000 + k };
      for (let j = 0; j < cnt; j++) {
        const life = 0.6 + 0.6 * rnd(pseudo.i, j * 7 + 5), tau = t - h[0];
        if (tau >= life) continue;
        const fade = Math.pow(1 - tau / life, 1.5);
        particlePos(pseudo, j, tau * 1.25, Q);
        proj(Q[0], Q[1], Q[2], A);
        const s = (2 + 3 * rnd(pseudo.i, j)) * A[2] * 2.4;
        ctx.globalAlpha = fade * 0.9;
        ctx.drawImage(SPR.spark[(col + (j % 2)) % LIQ.length], A[0] - s, A[1] - s, s * 2, s * 2);
      }
    }
    reset();
  }

  function drawCaption(t, refl) {
    const z = G.zCap, y0 = G.capY;
    for (const c of caps) {
      if (t < c.show - 0.05 || t > c.hide + 0.05) continue;
      const out = 1 - sstep((t - (c.hide - 0.3)) / 0.3);
      if (out <= 0.01) continue;
      for (const k of c.chars) {
        if (!k.ch || k.ch === " ") continue;
        const age = t - k.t;
        if (age < 0) continue;
        const spr = SPR.cap[k.ch]; if (!spr) continue;
        const ap = sstep(age / 0.1);
        const pop = 1 + 0.28 * (1 - sstep(age / 0.18));
        const x = c.x0 + k.i * c.adv;
        const ww = c.adv * pop, hh = c.h * 0.8 * pop, dx = (c.adv - ww) * 0.5;
        const wPx = spr.adv, hPx = CAP_PX * 0.8;
        if (refl) planeSprite(spr, x + dx, y0 - 4, z, 1, 0, 0, 0, -1, 0, ww, hh, ap * out * 0.16, wPx, hPx);
        else {
          const rise = 10 * (1 - sstep(age / 0.15));
          planeSprite(spr, x + dx, y0 + rise, z, 1, 0, 0, 0, 1, 0, ww, hh, ap * out, wPx, hPx);
          // the word being sung flares white for a moment
          const sing = k.w && t >= k.w.start && t <= k.w.end + 0.15 ? 1 : 0;
          const flare = Math.max(sing * 0.35, 1 - sstep(age / 0.25)) * out;
          if (flare > 0.02) {
            ctx.globalCompositeOperation = "lighter";
            planeSprite(spr, x + dx, y0 + rise, z, 1, 0, 0, 0, 1, 0, ww, hh, flare * 0.5, wPx, hPx);
            ctx.globalCompositeOperation = "source-over";
          }
        }
      }
    }
    reset();
  }


  // ---------- scenery (whole song) and the chorus show ----------
  const DB = MV.beats; // downbeats
  const CH_ON = MV.chorusOnsets || []; // vocal onset of every chorus line
  const DROPS = CH.map((c) => c[0] + 0.35); // first chorus line of each chorus block = the "drop"
  const WASH = MV.wash || [[255, 40, 150], [150, 70, 255], [50, 150, 255], [255, 130, 40], [255, 40, 90], [90, 255, 160]];
  function washAt(t, off = 0) {
    const k = Math.max(0, bsearch(DB, t, (x) => x));
    const u = DB.length ? sstep((t - DB[k]) / 0.3) : 1;
    return mix(WASH[(k + off + WASH.length - 1) % WASH.length], WASH[(k + off) % WASH.length], u);
  }
  function pulseAt(list, t, dur) { // 1 at an event, decaying over dur
    const i = bsearch(list, t, (x) => (Array.isArray(x) ? x[0] : x));
    if (i < 0) return 0;
    const e = Array.isArray(list[i]) ? list[i][0] : list[i];
    return Math.exp(-(t - e) / dur);
  }
  const KICKT = KICKS.map((h) => h[0]);

  const BOKEH = Array.from({ length: 34 }, (_, i) => ({
    x: lerp(-3200, 4200, rnd(i, 11)), y: lerp(150, 2000, rnd(i, 12)), z: lerp(2600, 6500, rnd(i, 13)),
    r: lerp(70, 260, rnd(i, 14)), sp: lerp(0.03, 0.12, rnd(i, 15)), ph: rnd(i, 16) * 6.28, c: i % 6,
  }));
  function drawBokeh(t, bass, ch) {
    ctx.globalCompositeOperation = "lighter";
    for (const b of BOKEH) {
      proj(b.x + Math.sin(t * b.sp + b.ph) * 120, b.y + Math.cos(t * b.sp * 0.8 + b.ph) * 60, b.z, A);
      if (A[3] < 100) continue;
      const s = b.r * A[2] * (1 + 0.08 * bass);
      if (A[0] < -s || A[0] > W + s || A[1] < -s || A[1] > H + s) continue;
      ctx.globalAlpha = (0.16 + 0.06 * Math.sin(t * 0.6 + b.ph)) * (1 + 0.9 * ch) * (0.8 + 0.4 * bass);
      ctx.drawImage(SPR.bokeh[b.c], A[0] - s, A[1] - s, s * 2, s * 2);
    }
    reset();
  }

  // giant circular spectrum in the sky behind the table
  const RING = Object.assign({ x: 650, y: 600, z: 3000, r: 430, n: 144 }, (MV.geometry || {}).ring || {});
  const RA = [0, 0, 0, 0];
  function drawRing(t, bass, ch) {
    const r = specRow(t);
    proj(RING.x, RING.y, RING.z, RA);
    const cx = RA[0], cy = RA[1], sc = RA[2];
    const R = RING.r * sc * (1 + 0.1 * bass + 0.05 * ch), L = 360 * sc * (0.65 + 0.55 * ch);
    const rot = t * 0.06;
    const col = mix(PINK, washAt(t), 0.55 * ch);
    ctx.globalCompositeOperation = "lighter";
    // soft core glow
    const gs = R * 1.7;
    ctx.globalAlpha = 0.14 + 0.25 * bass * (0.5 + ch);
    ctx.drawImage(SPR.pinkGlow, cx - gs, cy - gs, gs * 2, gs * 2);
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (let k = 0; k < RING.n; k++) {
        const u = k / RING.n, m = u < 0.5 ? u * 2 : (1 - u) * 2; // mirrored: bass at top and bottom
        const fb = m * (NB - 1) * 0.85, i0 = Math.floor(fb);
        const v = lerp(r[i0], r[Math.min(NB - 1, i0 + 1)], fb - i0);
        const a = rot + u * Math.PI * 2 - Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
        const l = 6 * sc + Math.pow(v, 1.2) * L;
        ctx.moveTo(cx + ca * R, cy + sa * R); ctx.lineTo(cx + ca * (R + l), cy + sa * (R + l));
      }
      ctx.strokeStyle = pass === 0 ? rgba(col, 0.1 + 0.12 * ch) : rgba(mix(col, [255, 255, 255], 0.15), 0.42 + 0.4 * ch);
      ctx.lineWidth = (pass === 0 ? 9 : 3) * sc * 2.2;
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.97, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(col, 0.32 + 0.3 * ch); ctx.lineWidth = 3 * sc * 2.2; ctx.stroke();
    // shockwaves: kicks in the chorus, a big one on every drop
    const wave = (t0, dur, amp, colr) => {
      const tau = t - t0; if (tau < 0 || tau > dur) return;
      const u = tau / dur, rr = R * (1 + 1.6 * Math.pow(u, 0.6));
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(colr, amp * (1 - u)); ctx.lineWidth = (14 * (1 - u) + 2) * sc * 2.2; ctx.stroke();
    };
    if (ch > 0.05) {
      let k = bsearch(KICKS, t, (h) => h[0]);
      for (; k >= 0 && t - KICKS[k][0] < 0.7; k--) wave(KICKS[k][0], 0.7, 0.5 * ch * KICKS[k][1], col);
    }
    for (const d of DROPS) wave(d, 1.4, 1, [255, 255, 255]);
    reset();
  }

  // concert beams from fixtures above the frame
  const FIX = Array.from({ length: 7 }, (_, i) => ({ x: lerp(-1300, 2500, i / 6), ph: rnd(i, 21) * 6.28, w: 0.35 + 0.3 * rnd(i, 22) }));
  function drawBeams(t, bass, ch) {
    const base = 0.06 + 0.26 * ch;
    if (base < 0.01) return;
    ctx.globalCompositeOperation = "lighter";
    const beat = pulseAt(DB, t, 0.35) * ch;
    FIX.forEach((f, i) => {
      // verse: slow lazy sweep; chorus: wider, faster sweep
      const sw = Math.sin(t * (0.25 + 0.55 * ch) * f.w * 2 + f.ph);
      proj(f.x, 1700, 900, A);
      proj(f.x + sw * (500 + 500 * ch), 0, lerp(-50, 700, rnd(i, 23)) + Math.cos(t * 0.3 + f.ph) * 150, B);
      const dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      const w0 = 3, w1 = (55 + 25 * ch) * B[2] * 2.2;
      const c = ch > 0.05 ? washAt(t, i) : [200, 170, 255];
      const a = base * (0.55 + 0.45 * Math.sin(t * 0.7 + f.ph)) + beat * 0.25;
      const g = ctx.createLinearGradient(A[0], A[1], B[0], B[1]);
      g.addColorStop(0, rgba(c, Math.min(0.8, a * 1.1))); g.addColorStop(0.55, rgba(c, a * 0.3)); g.addColorStop(1, rgba(c, 0.02));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(A[0] + nx * w0, A[1] + ny * w0); ctx.lineTo(B[0] + nx * w1, B[1] + ny * w1);
      ctx.lineTo(B[0] - nx * w1, B[1] - ny * w1); ctx.lineTo(A[0] - nx * w0, A[1] - ny * w0); ctx.closePath(); ctx.fill();
      // pool of light where the beam lands
      const s = w1 * 1.6;
      ctx.globalAlpha = Math.min(0.5, a * 0.6);
      setT(1, 0, 0, 0.3, 0, B[1] * 0.7); ctx.drawImage(SPR.white, B[0] - s, B[1] - s, s * 2, s * 2);
      setT(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
    });
    reset();
  }

  // lasers fanning from behind the spectrum (chorus only)
  function drawLasers(t, bass, ch) {
    if (ch < 0.02) return;
    ctx.globalCompositeOperation = "lighter";
    const src = [[-200, 30, 1500], [1300, 30, 1500]];
    const beat = pulseAt(DB, t, 0.4);
    src.forEach(([x, y, z], si) => {
      proj(x, y, z, A);
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI / 2 + (k - 3) * 0.24 + 0.35 * Math.sin(t * 0.9 + si * 2 + k * 0.15) * (si ? -1 : 1);
        const ex = A[0] + Math.cos(a) * 2400, ey = A[1] + Math.sin(a) * 2400;
        const c = k % 2 ? [90, 255, 120] : washAt(t, si + k);
        const al = ch * (0.25 + 0.4 * beat) * (0.7 + 0.3 * Math.sin(t * 3 + k));
        ctx.strokeStyle = rgba(c, al * 0.18); ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.strokeStyle = rgba(mix(c, [255, 255, 255], 0.4), al); ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(ex, ey); ctx.stroke();
      }
      const s = 60 + 50 * beat;
      ctx.globalAlpha = ch * 0.8; ctx.drawImage(SPR.white, A[0] - s, A[1] - s, s * 2, s * 2); ctx.globalAlpha = 1;
    });
    reset();
  }

  // fireworks in the sky: every other downbeat inside a chorus, and a big one on every drop
  const FW = [];
  DB.forEach((d, i) => { const c = chorusAmtRaw(d); if (c > 0.9 && i % 2 === 0) FW.push({ t: d, i, big: false }); });
  DROPS.forEach((d, i) => { FW.push({ t: d, i: 9000 + i, big: true }); FW.push({ t: d + 0.25, i: 9100 + i, big: true }); });
  FW.sort((a, b) => a.t - b.t);
  function chorusAmtRaw(t) { for (const [a, b] of CH) if (t >= a + 0.2 && t <= b - 0.5) return 1; return 0; }
  function drawFireworks(t) {
    let i = bsearch(FW, t, (f) => f.t);
    ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    for (; i >= 0 && t - FW[i].t < 2.2; i--) {
      const f = FW[i], tau = t - f.t, life = 2.0;
      const cx = lerp(-500, 2200, rnd(f.i, 31)), cy = lerp(650, 1050, rnd(f.i, 32)), cz = lerp(1500, 2500, rnd(f.i, 33));
      const col = WASH[Math.floor(rnd(f.i, 34) * WASH.length)], n = f.big ? 80 : 56, sp = f.big ? 560 : 400;
      const fade = Math.pow(1 - tau / life, 1.6);
      // flash at the centre
      if (tau < 0.25) { proj(cx, cy, cz, A); const s = (f.big ? 260 : 160) * A[2] * 2.2 * (1 - tau / 0.25); ctx.globalAlpha = 0.9; ctx.drawImage(SPR.white, A[0] - s, A[1] - s, s * 2, s * 2); ctx.globalAlpha = 1; }
      for (let j = 0; j < n; j++) {
        const th = rnd(f.i, j * 3 + 1) * Math.PI * 2, ph = Math.acos(2 * rnd(f.i, j * 3 + 2) - 1), v = sp * (0.75 + 0.25 * rnd(f.i, j * 3 + 3));
        const dx = Math.sin(ph) * Math.cos(th), dy = Math.cos(ph), dz = Math.sin(ph) * Math.sin(th);
        const e = (1 - Math.exp(-2.2 * tau)) / 2.2, e2 = (1 - Math.exp(-2.2 * Math.max(0, tau - 0.12))) / 2.2;
        proj(cx + dx * v * e, cy + dy * v * e - 60 * tau * tau, cz + dz * v * e, A);
        proj(cx + dx * v * e2, cy + dy * v * e2 - 60 * Math.max(0, tau - 0.12) ** 2, cz + dz * v * e2, B);
        const tw = 0.75 + 0.25 * Math.sin(tau * 30 + j);
        ctx.strokeStyle = rgba(col, 0.6 * fade * tw); ctx.lineWidth = 2.6 * A[2] * 2.2;
        ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(A[0], A[1]); ctx.stroke();
        const s = 5 * A[2] * 2.2; ctx.globalAlpha = fade * tw;
        ctx.drawImage(SPR.spark[j % LIQ.length], A[0] - s, A[1] - s, s * 2, s * 2); ctx.globalAlpha = 1;
      }
    }
    reset();
  }

  // neon grid on the table; in the chorus a light wave rolls towards the camera on every kick
  function drawGrid(t, bass, ch) {
    ctx.save(); topPath(); ctx.clip();
    ctx.globalCompositeOperation = "lighter";
    const col = mix([150, 60, 200], washAt(t), 0.5 * ch);
    const waves = [];
    if (ch > 0.05) { let k = bsearch(KICKS, t, (h) => h[0]); for (; k >= 0 && t - KICKS[k][0] < 0.6; k--) waves.push([3200 - (t - KICKS[k][0]) / 0.6 * 3400, KICKS[k][1] * ch]); }
    for (let z = -100; z <= 3200; z += 160) {
      let boost = 0; for (const [wz, a] of waves) boost += a * Math.exp(-(((z - wz) / 180) ** 2));
      const far = 1 - z / 3400;
      proj(-4000, 0, z, A); proj(4000, 0, z, B);
      ctx.strokeStyle = rgba(mix(col, [255, 255, 255], 0.3 * boost), (0.05 + 0.04 * ch + 0.5 * boost) * far);
      ctx.lineWidth = 1.2 + 2.5 * boost;
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
    }
    ctx.strokeStyle = rgba(col, 0.05 + 0.04 * ch); ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let x = -3000; x <= 4000; x += 260) { proj(x, 0, G.zEdge, A); proj(x, 0, 3400, B); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); }
    ctx.stroke();
    ctx.restore(); reset();
  }

  // haze band over the horizon + drop / line flashes
  function drawHaze(t, bass, ch) {
    proj(400, 0, 2600, A);
    const c = mix([120, 40, 120], washAt(t), 0.6 * ch);
    const g = ctx.createLinearGradient(0, A[1] - 380, 0, A[1] + 120);
    g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.7, rgba(c, 0.1 + 0.12 * ch + 0.08 * bass)); g.addColorStop(1, rgba(c, 0));
    ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = g; ctx.fillRect(0, A[1] - 380, W, 500); reset();
  }
  function drawFlash(t, ch) {
    let f = 0; for (const d of DROPS) { const tau = t - d; if (tau >= -0.02 && tau < 0.9) f = Math.max(f, Math.exp(-Math.max(0, tau) / 0.18)); }
    const lf = pulseAt(CH_ON, t, 0.22) * 0.35 * ch;
    if (f + lf < 0.01) return;
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.45, W * 0.7);
    g.addColorStop(0, `rgba(255,240,250,${0.42 * f + lf * 0.4})`); g.addColorStop(1, "rgba(255,200,230,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    reset();
  }

  function drawVignette(ch, bass) {
    const g = ctx.createRadialGradient(W / 2, H * 0.48, H * 0.35, W / 2, H * 0.5, H * 1.05);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.72)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  function renderAt(t) {
    if (!READY) return;
    t = clamp(t, 0, MV.duration);
    reset();
    camera(t);
    const bass = bassAt(t), ch = chorusAmt(t);
    const st = liquidState(t), col = currentColour(st);
    drawBackground(t, bass, ch);
    drawBokeh(t, bass, ch);
    drawRing(t, bass, ch);
    drawFireworks(t);
    drawLasers(t, bass, ch);
    drawHaze(t, bass, ch);
    drawTable(t, bass, ch, col);
    drawGrid(t, bass, ch);
    // reflections on the glossy table (clip to below the table top line is implicit: they point down)
    ctx.save(); topPath(); ctx.clip();
    drawSpectrum(t, bass, ch, true);
    ctx.restore();
    drawBeams(t, bass, ch);
    drawSpectrum(t, bass, ch, false);
    drawLiquid(t, st, bass);
    drawNozzle(t, st, col, bass);
    drawParticles(t, ch);
    drawCaption(t, true);
    drawCaption(t, false);
    drawFlash(t, ch);
    drawVignette(ch, bass);
  }

  window.__hf = window.__hf || {};
  window.__hf.buildReady = window.__hf.buildReady || {};
  let lastT = 0;
  const ready = build().then(() => renderAt(lastT));
  window.__hf.buildReady.stage = ready;
  window.addEventListener("hf-seek", (e) => {
    lastT = e.detail.time;
    if (READY) renderAt(lastT);
    else if (e.detail.waitUntil) e.detail.waitUntil(ready.then(() => renderAt(lastT)));
  });
  window.__renderAt = renderAt;
})();
