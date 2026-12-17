// Shared runtime for the canvas looks (islamic, pencil): one <canvas> drawn as a pure function of
// timeline time t (HyperFrames hf-seek protocol). Data comes from window.MV (build_canvas_mv.mjs) and
// window.SPECTRUM (make_spectrum.py). A stage script calls HFC.start({build, draw}).
(() => {
  "use strict";
  const MV = window.MV, SP = window.SPECTRUM;
  const W = MV.W, H = MV.H;
  const cv = document.getElementById("stage");
  const DPR = window.devicePixelRatio || 1; // render --resolution 4k → 2: keep the canvas sharp
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  const ctx = cv.getContext("2d");

  // ---------- maths ----------
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const ease = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const easeOut = (t) => { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); };
  const expoOut = (t) => { t = clamp(t, 0, 1); return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); };
  const backOut = (t, s = 1.7) => { const u = clamp(t, 0, 1); if (u <= 0) return 0; t = u - 1; return t * t * ((s + 1) * t + s) + 1; };
  function hash(n) {
    n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4;
    n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296;
  }
  const rnd = (i, k) => hash((i * 7919 + k * 104729 + 17) | 0);
  const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const mix = (c, d, t) => [lerp(c[0], d[0], t), lerp(c[1], d[1], t), lerp(c[2], d[2], t)];
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  function bsearch(arr, t, key) { // last index with key(arr[i]) <= t, -1 if none
    let lo = 0, hi = arr.length - 1, r = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (key(arr[m]) <= t) { r = m; lo = m + 1; } else hi = m - 1; }
    return r;
  }
  const noise1 = (t, seed) => // smooth handheld noise: sum of incommensurate sines
    Math.sin(t * 0.53 + seed) * 0.5 + Math.sin(t * 1.31 + seed * 2.1) * 0.3 + Math.sin(t * 2.77 + seed * 3.7) * 0.2;

  // ---------- canvases ----------
  function canvas(w, h) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  // offscreen sprite drawn in logical px at scale k (DPR * extra zoom headroom)
  function sprite(w, h, k, fn) {
    const c = canvas(w * k, h * k), g = c.getContext("2d");
    g.scale(k, k); fn(g); c.lw = w; c.lh = h; return c;
  }
  const setT = (a, b, c, d, e, f) => ctx.setTransform(a * DPR, b * DPR, c * DPR, d * DPR, e * DPR, f * DPR);
  const resetT = () => setT(1, 0, 0, 1, 0, 0);

  // ---------- audio ----------
  const b64 = (s) => { const bin = atob(s); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; };
  const SPEC = SP ? b64(SP.data) : null, BASS = SP ? b64(SP.bass) : null;
  const NB = SP ? SP.bands : 0, NF = SP ? SP.frames : 0, SFPS = SP ? SP.fps : 50;
  const row = new Float32Array(NB || 1);
  function specRow(t) {
    if (!SPEC) return row;
    const f = clamp(t * SFPS, 0, NF - 1), i = Math.floor(f), j = Math.min(NF - 1, i + 1), u = f - i;
    for (let b = 0; b < NB; b++) row[b] = lerp(SPEC[i * NB + b], SPEC[j * NB + b], u) / 255;
    return row;
  }
  function bassAt(t) {
    if (!BASS) return 0;
    const f = clamp(t * SFPS, 0, NF - 1), i = Math.floor(f), j = Math.min(NF - 1, i + 1);
    return lerp(BASS[i], BASS[j], f - i) / 255;
  }

  // ---------- song structure ----------
  const LINES = MV.lines, DB = MV.downbeats, BEATS = MV.beats;
  const HITS = MV.hits.filter((h) => Math.max(h[1], h[2] * 0.85) >= 0.42); // [t, kick, snare, loud, type]
  function chorusAmt(t) { // 0..1, quick in on the drop, slower out
    let a = 0;
    for (const [s, e] of MV.chorus) a = Math.max(a, Math.min(sstep((t - s) / 0.25), 1 - sstep((t - e) / 1.6)));
    return a;
  }
  function chorusIndex(t) { for (let i = 0; i < MV.chorus.length; i++) if (t >= MV.chorus[i][0] && t <= MV.chorus[i][1] + 1.6) return i; return -1; }
  function sincePrev(arr, t) { const i = bsearch(arr, t, (x) => x); return i < 0 ? 1e9 : t - arr[i]; }
  const beatPulse = (t, k = 9) => Math.exp(-sincePrev(BEATS, t) * k);
  const downPulse = (t, k = 6) => Math.exp(-sincePrev(DB, t) * k);
  function barIndex(t) { return Math.max(0, bsearch(DB, t, (x) => x)); }
  function hitPulse(t, k = 10) { // strongest decaying hit (kick/snare) in the last 0.4 s
    let v = 0, i = bsearch(HITS, t, (h) => h[0]);
    for (; i >= 0 && t - HITS[i][0] < 0.4; i--) v = Math.max(v, Math.max(HITS[i][1], HITS[i][2] * 0.85) * Math.exp(-(t - HITS[i][0]) * k));
    return v;
  }
  // camera shake on real drum hits, chorus only: jolt → bounce → settle within 0.18 s
  function shake(t, amt) {
    const out = { x: 0, y: 0, r: 0 };
    if (amt <= 0.001) return out;
    let i = bsearch(HITS, t, (h) => h[0]);
    for (; i >= 0 && t - HITS[i][0] < 0.2; i--) {
      const h = HITS[i], dt = t - h[0], s = Math.max(h[1], h[2] * 0.85);
      const env = Math.exp(-dt * 24) * Math.cos(dt * 52);
      const a = rnd(i, 3) * Math.PI * 2;
      out.x += Math.cos(a) * s * 13 * env; out.y += Math.sin(a) * s * 10 * env + h[1] * 7 * env;
      out.r += (rnd(i, 5) - 0.5) * s * 0.012 * env;
    }
    out.x *= amt; out.y *= amt; out.r *= amt;
    return out;
  }
  // flashes: the first downbeat of every chorus ("drop") and the onset of each chorus line
  const DROPS = MV.chorus.map((c) => c[0] + 0.35);
  const CH_ONSETS = LINES.filter((l) => l.kind === "chorus").map((l) => l.start);
  const flashAt = (t) => Math.exp(-sincePrev(DROPS, t) * 3.2);
  const ringAt = (t) => sincePrev(CH_ONSETS, t);

  // which lyric line is "active" at t (lines appear LEAD s before their first word)
  const LEAD = MV.lead || 0.35;
  const activeIndex = (t) => bsearch(LINES, t, (l) => l.start - LEAD);
  // instrumental: no lyric visible (long gap between lines, intro, outro)
  function lyricVisible(t) {
    const i = activeIndex(t);
    if (i < 0) return false;
    const l = LINES[i], next = LINES[i + 1];
    const hide = next ? Math.min(next.start - LEAD, l.end + (MV.hold || 3)) : l.end + (MV.hold || 3);
    return t < hide;
  }
  function instrumentalAmt(t) { // 0 while singing, ramps to 1 in long gaps
    let a = 1;
    for (const l of LINES) {
      const s = l.start - 1.2, e = l.end + 2.5;
      if (t > s - 2 && t < e + 2) a = Math.min(a, Math.max(sstep((s - t) / 1.5), sstep((t - e) / 1.5)));
    }
    return a;
  }

  // ---------- camera: keyed tracks, each key eases from wherever the previous one had got to ----------
  function track(keys) { // keys: [{t, v, d}] sorted; v: number
    keys.sort((a, b) => a.t - b.t);
    let cur = keys.length ? keys[0].v : 0, prevKey = null;
    for (const k of keys) {
      if (prevKey) { const u = ease((k.t - prevKey.t) / prevKey.d); cur = lerp(prevKey.from, prevKey.v, u); }
      k.from = cur; prevKey = k;
    }
    return (t) => {
      const i = bsearch(keys, t, (k) => k.t);
      if (i < 0) return keys.length ? keys[0].v : 0;
      const k = keys[i];
      return lerp(k.from, k.v, ease((t - k.t) / k.d));
    };
  }

  // ---------- text ----------
  const normWord = (w) => w.toLowerCase().normalize("NFKD").replace(/[^a-z0-9-]/g, "");
  function layoutWords(g, words, font, maxW, space) { // → rows [{w, words:[{i, x, w}]}]
    g.font = font;
    const sp = space ?? g.measureText(" ").width;
    const rows = []; let row = { w: 0, words: [] };
    words.forEach((wd, i) => {
      const ww = g.measureText(wd.text).width;
      const add = row.words.length ? sp + ww : ww;
      if (row.words.length && row.w + add > maxW) { rows.push(row); row = { w: 0, words: [] }; }
      row.words.push({ i, x: row.words.length ? row.w + sp : 0, w: ww });
      row.w += row.words.length > 1 ? sp + ww : ww;
    });
    if (row.words.length) rows.push(row);
    // balance two rows: move words down while the first row is much longer
    if (rows.length === 2) {
      while (rows[0].words.length > 1) {
        const last = rows[0].words[rows[0].words.length - 1];
        const w0 = rows[0].w - last.w - sp, w1 = rows[1].w + sp + last.w;
        if (w1 >= w0 || w1 > maxW) break;
        rows[0].words.pop(); rows[0].w = w0;
        rows[1].words.unshift(last);
        let x = 0; rows[1].words.forEach((q) => { q.x = x; x += q.w + sp; }); rows[1].w = x - sp;
      }
    }
    return rows;
  }

  // ---------- light effects shared by the looks ----------
  // frame-edge light for the whole song: thin line + soft band on the 4 edges, two comets circling
  function rim(t, o) {
    const ch = chorusAmt(t), lvl = (o.level ?? 0.85) * lerp(0.85, 1, ch);
    const band = o.band ?? 120, pulse = downPulse(t, 5) * 0.6 + hitPulse(t) * 0.5 * ch;
    resetT();
    ctx.save();
    ctx.globalCompositeOperation = o.blend || "lighter";
    const cols = o.colors;
    // soft band on each edge
    const edges = [[0, 0, W, 0, 0, band], [0, H, W, H, 0, -band], [0, 0, 0, H, band, 0], [W, 0, W, H, -band, 0]];
    for (const [x0, y0, x1, y1, dx, dy] of edges) {
      const gr = ctx.createLinearGradient(x0, y0, x0 + dx, y0 + dy);
      gr.addColorStop(0, rgba(cols[0], 0.32 * lvl * (0.7 + pulse)));
      gr.addColorStop(1, rgba(cols[0], 0));
      ctx.fillStyle = gr;
      ctx.fillRect(Math.min(x0, x0 + dx), Math.min(y0, y0 + dy), Math.max(Math.abs(dx), x1 - x0), Math.max(Math.abs(dy), y1 - y0));
    }
    ctx.lineWidth = o.line ?? 5;
    ctx.strokeStyle = rgba(cols[0], 0.55 * lvl * (0.8 + pulse * 0.6));
    ctx.strokeRect(2.5, 2.5, W - 5, H - 5);
    // comets
    const per = 2 * (W + H), bar = (MV.bpm ? 240 / MV.bpm : 2);
    const speed = lerp(0.25, 0.5, ch) / bar; // quarter (verse) / half (chorus) of the frame per bar
    const base = t * speed * per * 0.25;
    for (let k = 0; k < 2; k++) {
      const pos = (base + k * per / 2) % per;
      const col = cols[1 + k] || cols[0];
      for (let j = 0; j < 26; j++) {
        const p = ((pos - j * 9) % per + per) % per;
        const [x, y] = perimeter(p);
        const a = (1 - j / 26) * lvl, r = (j === 0 ? 9 : 7) * (1 - j / 40);
        const gr = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
        gr.addColorStop(0, rgba(j < 2 ? [255, 255, 255] : col, a));
        gr.addColorStop(0.3, rgba(col, a * 0.6));
        gr.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = gr; ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
      }
    }
    // corner glints (all four in the chorus, alternating otherwise)
    const bi = barIndex(t), corners = [[0, 0], [W, 0], [W, H], [0, H]];
    corners.forEach(([x, y], ci) => {
      const on = ch > 0.5 ? 1 : (bi % 4 === ci ? 1 : 0.25);
      const a = (0.25 + 0.75 * pulse) * on * lvl;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, 260);
      gr.addColorStop(0, rgba(cols[0], 0.45 * a)); gr.addColorStop(1, rgba(cols[0], 0));
      ctx.fillStyle = gr; ctx.fillRect(x - 260, y - 260, 520, 520);
    });
    ctx.restore();
    function perimeter(p) {
      if (p < W) return [p, 3];
      if (p < W + H) return [W - 3, p - W];
      if (p < 2 * W + H) return [W - (p - W - H), H - 3];
      return [3, H - (p - 2 * W - H)];
    }
  }
  // stage light cone from (x,y) pointing at angle a (rad, 0 = down), length L, half-width w
  function beam(x, y, a, L, w, col, alpha) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(a);
    const gr = ctx.createLinearGradient(0, 0, 0, L);
    gr.addColorStop(0, rgba(col, alpha)); gr.addColorStop(0.55, rgba(col, alpha * 0.35)); gr.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(-w * 0.06, 0); ctx.lineTo(w * 0.06, 0); ctx.lineTo(w, L); ctx.lineTo(-w, L); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // ---------- run ----------
  window.HFC = {
    MV, W, H, DPR, ctx, cv,
    clamp, lerp, sstep, ease, easeOut, expoOut, backOut, hash, rnd, rgba, mix, hex, bsearch, noise1,
    canvas, sprite, setT, resetT, specRow, bassAt, NB,
    LINES, DB, BEATS, HITS, chorusAmt, chorusIndex, beatPulse, downPulse, barIndex, hitPulse, shake,
    flashAt, ringAt, sincePrev, activeIndex, lyricVisible, instrumentalAmt, LEAD,
    track, normWord, layoutWords, rim, beam,
    start({ build, draw }) {
      let READY = false, lastT = 0;
      const render = (t) => { resetT(); ctx.clearRect(0, 0, W, H); draw(t); };
      const ready = (async () => {
        try { await Promise.all((MV.fonts || []).map((f) => document.fonts.load(f))); } catch (e) { /* fallback fonts */ }
        await build();
        READY = true;
      })().then(() => render(lastT));
      window.__hf = window.__hf || {};
      window.__hf.buildReady = window.__hf.buildReady || {};
      window.__hf.buildReady.stage = ready;
      window.addEventListener("hf-seek", (e) => {
        lastT = e.detail.time;
        if (READY) render(lastT);
        else if (e.detail.waitUntil) e.detail.waitUntil(ready.then(() => render(lastT)));
      });
      window.__renderAt = render;
    },
  };
})();
