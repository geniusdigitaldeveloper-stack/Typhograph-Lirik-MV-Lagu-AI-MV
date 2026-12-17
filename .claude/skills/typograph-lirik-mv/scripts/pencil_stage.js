// Pencil look (aesthetic, Islamic, cream paper): a deckled journal card on warm paper with watercolour
// blooms, gold corner ornaments and a faint 8-fold star pattern; every lyric word is handwritten by a
// pencil on its vocal onset (the pencil tip writes the word left to right, graphite dust falls); sketch
// doodles draw themselves in the margins (seagulls, crescent, dome arch, open book, mortarboard, sun);
// brand logo + Jawi calligraphy in the intro/outro. Chorus: keywords in maroon ink, larger, pop + pulse,
// warm gold light beams, gold flash on the drop, star rings, camera shake on real kick/snare hits.
(() => {
  "use strict";
  const F = window.HFC;
  const { MV, W, H, ctx, DPR, clamp, lerp, sstep, ease, easeOut, expoOut, backOut, rnd, rgba, mix, hex, bsearch, noise1 } = F;
  const LK = MV.look || {};
  const LIGHTS = LK.chorusLights !== false; // false: no beams/lasers/flash/rings in the chorus
  const C = {
    paper: hex("#f6efe3"), paper2: hex("#efe3cf"), card: hex("#fffaf1"), maroon: hex("#800000"), wine: hex("#4a000a"),
    red: hex("#a3171f"), gold: hex("#c9a13b"), goldL: hex("#e6c862"), goldD: hex("#8a6d1f"), graphite: hex("#3a3836"),
    sage: hex("#9bb59a"), rule: hex("#b9c6d6"), white: [255, 255, 255],
  };
  const HAND = (s) => `700 ${s}px "Caveat", "Segoe Print", cursive`;
  const HAND6 = (s) => `600 ${s}px "Caveat", "Segoe Print", cursive`;
  const DISP = (s) => `700 ${s}px "Playfair Display", Georgia, serif`;
  const DISPI = (s) => `italic 500 ${s}px "Playfair Display", Georgia, serif`;
  const LORA = (s) => `italic 500 ${s}px "Lora", Georgia, serif`;
  const CX = W / 2, Y0 = 640;
  const PAGE = { x: CX, y: H / 2 + 20, w: 1580, h: 930, r: -0.008 };
  const KW = new Set(MV.keywords);
  const LINES = F.LINES;

  function star(g, x, y, R, r, n, rot = 0) {
    g.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = rot + (i * Math.PI) / n, rr = i % 2 ? r : R;
      i ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
  }

  // ---------- sprites ----------
  const S = {};
  function buildPaper() {
    S.grain = F.sprite(512, 512, DPR, (g) => { // paper grain + fibres (tiled)
      const id = g.getImageData(0, 0, Math.ceil(512 * DPR), Math.ceil(512 * DPR));
      for (let i = 0; i < id.data.length; i += 4) {
        const n = rnd(i, 7) * 255; id.data[i] = 120; id.data[i + 1] = 100; id.data[i + 2] = 70; id.data[i + 3] = n < 210 ? 0 : (n - 210) * 0.5;
      }
      g.putImageData(id, 0, 0);
      g.strokeStyle = "rgba(140,110,70,0.06)"; g.lineWidth = 0.8;
      for (let i = 0; i < 160; i++) {
        const x = rnd(i, 1) * 512, y = rnd(i, 2) * 512, a = rnd(i, 3) * Math.PI, l = 8 + rnd(i, 4) * 30;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 4, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
      }
    });
    S.graphite = F.sprite(256, 256, 1, (g) => { // graphite texture for the handwriting fill
      g.fillStyle = rgba(C.graphite, 1); g.fillRect(0, 0, 256, 256);
      const id = g.getImageData(0, 0, 256, 256);
      for (let i = 0; i < id.data.length; i += 4) {
        const n = rnd(i, 11), v = n < 0.18 ? 70 : n < 0.5 ? 20 : 0;
        id.data[i] += v; id.data[i + 1] += v; id.data[i + 2] += v; id.data[i + 3] = 255 - (n > 0.93 ? 120 : 0);
      }
      g.putImageData(id, 0, 0);
    });
    S.pattern = F.sprite(2200, 1400, DPR * 0.6, (g) => { // faint 8-fold star pattern, faded to the centre
      const T = 120;
      for (let j = 0; j * T < 1400 + T; j++) for (let i = 0; i * T < 2200 + T; i++) {
        star(g, i * T, j * T, T * 0.5, T * 0.27, 8, Math.PI / 8);
        g.strokeStyle = rgba(C.gold, 0.5); g.lineWidth = 1.6; g.stroke();
        star(g, i * T + T / 2, j * T + T / 2, T * 0.18, T * 0.09, 4, Math.PI / 4); g.strokeStyle = rgba(C.maroon, 0.25); g.stroke();
      }
      g.globalCompositeOperation = "destination-out";
      const m = g.createRadialGradient(1100, 700, 300, 1100, 700, 1000);
      m.addColorStop(0, "rgba(0,0,0,1)"); m.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = m; g.fillRect(0, 0, 2200, 1400);
    });
    S.bloom = [C.maroon, C.gold, C.sage, [214, 140, 120]].map((col, ci) => F.sprite(900, 900, DPR * 0.5, (g) => { // watercolour bloom (blobs stay inside the sprite: no hard edge)
      for (let k = 0; k < 14; k++) {
        const x = 450 + (rnd(ci, k) - 0.5) * 220, y = 450 + (rnd(ci, k + 40) - 0.5) * 220, r = 120 + rnd(ci, k + 80) * 140;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, rgba(col, 0.09)); gr.addColorStop(0.8, rgba(col, 0.05)); gr.addColorStop(0.95, rgba(col, 0.09)); gr.addColorStop(1, rgba(col, 0));
        g.fillStyle = gr; g.fillRect(0, 0, 900, 900);
      }
    }));
    S.card = F.sprite(PAGE.w + 80, PAGE.h + 80, DPR * 1.25, (g) => { // journal card: deckled edge, gold frame, ruled lines
      const ox = 40, oy = 40, w = PAGE.w, h = PAGE.h;
      g.save(); g.shadowColor = "rgba(90,50,20,0.22)"; g.shadowBlur = 30; g.shadowOffsetY = 10;
      g.beginPath();
      for (let i = 0; i <= 200; i++) { const u = i / 200; g.lineTo(ox + u * w, oy + (rnd(i, 1) - 0.5) * 3); }
      for (let i = 0; i <= 120; i++) { const u = i / 120; g.lineTo(ox + w + (rnd(i, 2) - 0.5) * 3, oy + u * h); }
      for (let i = 0; i <= 200; i++) { const u = i / 200; g.lineTo(ox + w - u * w, oy + h + (rnd(i, 3) - 0.5) * 3); }
      for (let i = 0; i <= 120; i++) { const u = i / 120; g.lineTo(ox + (rnd(i, 4) - 0.5) * 3, oy + h - u * h); }
      g.closePath(); g.fillStyle = rgba(C.card, 0.96); g.fill(); g.restore();
      // ruled lines + margin
      g.strokeStyle = rgba(C.rule, 0.35); g.lineWidth = 1.2;
      for (let y = oy + 120; y < oy + h - 50; y += 74) { g.beginPath(); g.moveTo(ox + 70, y); g.lineTo(ox + w - 70, y); g.stroke(); }
      g.strokeStyle = rgba(C.maroon, 0.22); g.beginPath(); g.moveTo(ox + 150, oy + 40); g.lineTo(ox + 150, oy + h - 40); g.stroke();
      // gold double frame + corner ornaments
      g.strokeStyle = rgba(C.gold, 0.9); g.lineWidth = 2.5; g.strokeRect(ox + 26, oy + 26, w - 52, h - 52);
      g.lineWidth = 1; g.strokeRect(ox + 36, oy + 36, w - 72, h - 72);
      for (const [cx, cy, sx, sy] of [[ox + 26, oy + 26, 1, 1], [ox + w - 26, oy + 26, -1, 1], [ox + w - 26, oy + h - 26, -1, -1], [ox + 26, oy + h - 26, 1, -1]]) {
        g.save(); g.translate(cx, cy); g.scale(sx, sy);
        g.fillStyle = rgba(C.gold, 0.95); star(g, 0, 0, 22, 10, 8, Math.PI / 8); g.fill();
        g.strokeStyle = rgba(C.gold, 0.85); g.lineWidth = 2;
        for (const [a, b] of [[1, 0], [0, 1]]) { // vine scrolls along both edges
          g.beginPath(); g.moveTo(a * 26, b * 26);
          g.bezierCurveTo(a * 70 + b * 26, b * 70 + a * 26, a * 110 + b * 4, b * 110 + a * 4, a * 150 + b * 18, b * 150 + a * 18); g.stroke();
          g.beginPath(); g.ellipse(a * 90 + b * 24, b * 90 + a * 24, 9, 4, a ? 0.6 : 1.0, 0, Math.PI * 2); g.fillStyle = rgba(C.maroon, 0.55); g.fill();
        }
        g.restore();
      }
      // dome arch (from the logo) watermark in the card
      g.save(); g.translate(ox + w / 2, oy + h / 2 + 60); g.globalAlpha = 0.07;
      domePath(g, 360, 380); g.lineWidth = 26; g.strokeStyle = rgba(C.maroon, 1); g.stroke();
      domePath(g, 250, 270); g.lineWidth = 20; g.strokeStyle = rgba(C.gold, 1); g.stroke();
      g.restore();
    });
    S.dust = F.sprite(32, 32, DPR, (g) => {
      const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "rgba(60,58,56,0.9)"); gr.addColorStop(1, "rgba(60,58,56,0)");
      g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    });
    S.spark = F.sprite(64, 64, DPR, (g) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(255,250,220,1)"); gr.addColorStop(0.3, rgba(C.goldL, 0.7)); gr.addColorStop(1, rgba(C.goldL, 0));
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64); star(g, 32, 32, 30, 3.5, 4); g.fillStyle = "rgba(255,246,205,0.95)"; g.fill();
    });
    S.pencil = F.sprite(560, 60, DPR * 1.2, (g) => { // drawn pointing left: graphite tip at (0, 30)
      const y = 30;
      g.fillStyle = rgba(C.graphite, 1); g.beginPath(); g.moveTo(0, y); g.lineTo(22, y - 5); g.lineTo(22, y + 5); g.closePath(); g.fill();
      g.fillStyle = "#e8c9a0"; g.beginPath(); g.moveTo(22, y - 5); g.lineTo(74, y - 17); g.lineTo(74, y + 17); g.lineTo(22, y + 5); g.closePath(); g.fill();
      g.strokeStyle = "rgba(150,110,70,0.5)"; g.lineWidth = 1; for (const d of [-8, 0, 8]) { g.beginPath(); g.moveTo(40, y + d * 0.6); g.lineTo(74, y + d); g.stroke(); }
      const body = g.createLinearGradient(0, y - 17, 0, y + 17);
      body.addColorStop(0, "#a3171f"); body.addColorStop(0.35, "#c0303a"); body.addColorStop(0.5, "#800000"); body.addColorStop(1, "#4a000a");
      g.fillStyle = body; g.fillRect(74, y - 17, 400, 34);
      g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(74, y - 13, 400, 5);
      g.font = "600 15px Georgia"; g.fillStyle = rgba(C.goldL, 0.95); g.fillText("PERMATA CAMAR", 210, y + 5);
      const ferr = g.createLinearGradient(0, y - 18, 0, y + 18);
      ferr.addColorStop(0, "#8a6d1f"); ferr.addColorStop(0.4, "#f1d57a"); ferr.addColorStop(1, "#8a6d1f");
      g.fillStyle = ferr; g.fillRect(474, y - 18, 40, 36);
      g.strokeStyle = "rgba(90,60,10,0.6)"; for (const x of [482, 494, 506]) { g.beginPath(); g.moveTo(x, y - 18); g.lineTo(x, y + 18); g.stroke(); }
      g.fillStyle = "#e9b7a8"; g.beginPath(); g.moveTo(514, y - 16); g.lineTo(548, y - 16); g.quadraticCurveTo(558, y, 548, y + 16); g.lineTo(514, y + 16); g.closePath(); g.fill();
    });
  }
  function domePath(g, a, h) { // onion arch like the Permata Camar logo (open at the bottom)
    g.beginPath(); g.moveTo(-a, 0); g.lineTo(-a, -h * 0.45);
    g.bezierCurveTo(-a, -h * 0.85, -a * 0.25, -h * 0.9, 0, -h * 1.25);
    g.bezierCurveTo(a * 0.25, -h * 0.9, a, -h * 0.85, a, -h * 0.45); g.lineTo(a, 0);
  }

  // ---------- doodles: polylines that draw themselves ----------
  function arc(cx, cy, r, a0, a1, n = 40, ry = r) { const p = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * ry]); } return p; }
  function bez(p0, p1, p2, p3, n = 30) { const p = []; for (let i = 0; i <= n; i++) { const u = i / n, v = 1 - u; p.push([0, 1].map((k) => v * v * v * p0[k] + 3 * v * v * u * p1[k] + 3 * v * u * u * p2[k] + u * u * u * p3[k])); } return p; }
  const DOODLES = {
    crescent: () => [arc(0, 0, 70, 0.9, 2 * Math.PI - 0.9 + 0, 50).map(([x, y]) => [-x, y]), arc(-28, -6, 56, 1.1, 2 * Math.PI - 1.1, 50).map(([x, y]) => [-x, y]),
      (() => { const p = []; for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 9 : 22; p.push([70 + Math.cos(a) * r, -40 + Math.sin(a) * r]); } return p; })()],
    dome: () => { const o = [], i = []; const d = (a, h, arr) => { arr.push([-a, 60], [-a, 60 - h * 0.45]); arr.push(...bez([-a, 60 - h * 0.45], [-a, 60 - h * 0.85], [-a * 0.25, 60 - h * 0.9], [0, 60 - h * 1.25])); arr.push(...bez([0, 60 - h * 1.25], [a * 0.25, 60 - h * 0.9], [a, 60 - h * 0.85], [a, 60 - h * 0.45])); arr.push([a, 60]); }; d(80, 110, o); d(55, 78, i); return [o, i, [[-100, 62], [100, 62]]]; },
    book: () => [bez([0, 40], [-40, 20], [-80, 28], [-120, 36]), [[-120, 36], [-120, -40]], bez([-120, -40], [-80, -48], [-40, -40], [0, -20]), [[0, -20], [0, 40]],
      bez([0, 40], [40, 20], [80, 28], [120, 36]), [[120, 36], [120, -40]], bez([120, -40], [80, -48], [40, -40], [0, -20]),
      [[-100, -18], [-20, -6]], [[-100, 0], [-20, 10]], [[20, -6], [100, -18]], [[20, 10], [100, 0]]],
    cap: () => [[[-100, -10], [0, -50], [100, -10], [0, 30], [-100, -10]], bez([-60, 6], [-60, 50], [60, 50], [60, 6]), [[0, -10], [80, 10], [80, 60]], arc(80, 66, 6, 0, Math.PI * 2, 16)],
    sun: () => { const p = [arc(0, 0, 38, 0, Math.PI * 2, 50)]; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; p.push([[Math.cos(a) * 52, Math.sin(a) * 52], [Math.cos(a) * (i % 2 ? 70 : 84), Math.sin(a) * (i % 2 ? 70 : 84)]]); } return p; },
    star8: () => { const p = [], q = []; for (let i = 0; i <= 16; i++) { const a = (i * Math.PI) / 8 + Math.PI / 8, r = i % 2 ? 34 : 70; p.push([Math.cos(a) * r, Math.sin(a) * r]); } for (let i = 0; i <= 16; i++) { const a = (i * Math.PI) / 8, r = i % 2 ? 14 : 28; q.push([Math.cos(a) * r, Math.sin(a) * r]); } return [p, q]; },
    gulls: () => [0, 1, 2].map((k) => { const ox = k * 70 - 70, oy = (k % 2) * 30 - 10, s = 1 - k * 0.15; return [...bez([ox - 40 * s, oy], [ox - 28 * s, oy - 22 * s], [ox - 10 * s, oy - 18 * s], [ox, oy]), ...bez([ox, oy], [ox + 10 * s, oy - 18 * s], [ox + 28 * s, oy - 22 * s], [ox + 40 * s, oy])]; }),
    sprig: () => { const p = [bez([0, 80], [10, 20], [-10, -30], [20, -90])]; for (let i = 0; i < 6; i++) { const y = 60 - i * 26, x = 6 - i * 0.5, sd = i % 2 ? 1 : -1; p.push(bez([x, y], [x + sd * 20, y - 20], [x + sd * 44, y - 12], [x + sd * 50, y - 26]), bez([x + sd * 50, y - 26], [x + sd * 34, y - 2], [x + sd * 16, y + 2], [x, y])); } return p; },
  };
  const DOOD = {};
  function buildDoodles() {
    for (const [k, fn] of Object.entries(DOODLES)) {
      const strokes = fn().map((pts) => { let L = 0; const cum = [0]; for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); cum.push(L); } return { pts, L, cum }; });
      DOOD[k] = { strokes, L: strokes.reduce((a, s) => a + s.L, 0) };
    }
  }
  function doodle(name, x, y, s, rot, p, alpha, col, lw = 3) {
    if (alpha <= 0.01 || p <= 0) return;
    const d = DOOD[name]; let left = p * d.L;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s); ctx.globalAlpha *= alpha;
    ctx.strokeStyle = col; ctx.lineWidth = lw / s; ctx.lineCap = "round"; ctx.lineJoin = "round";
    let tip = null;
    for (const st of d.strokes) {
      if (left <= 0) break;
      ctx.beginPath(); ctx.moveTo(st.pts[0][0], st.pts[0][1]);
      for (let i = 1; i < st.pts.length; i++) {
        if (st.cum[i] <= left) ctx.lineTo(st.pts[i][0], st.pts[i][1]);
        else { const u = (left - st.cum[i - 1]) / (st.cum[i] - st.cum[i - 1]); tip = [lerp(st.pts[i - 1][0], st.pts[i][0], u), lerp(st.pts[i - 1][1], st.pts[i][1], u)]; ctx.lineTo(tip[0], tip[1]); break; }
      }
      ctx.stroke(); left -= st.L;
    }
    ctx.restore();
  }
  // margin doodles: one pair per section, drawn on at the section start, kept for the section
  const SPOTS = [[CX - 640, 230, -0.1], [CX + 650, 235, 0.08], [CX - 650, 880, 0.06], [CX + 640, 870, -0.08]];
  const SETS = [["crescent", "sprig"], ["book", "sun"], ["dome", "star8"], ["cap", "gulls"], ["star8", "book"], ["sun", "crescent"]];
  function drawDoodles(t, ch) {
    const secs = MV.sections;
    const si = bsearch(secs, t + 0.3, (s) => s.start);
    for (let k = Math.max(0, si - 1); k <= si; k++) {
      if (k < 0) continue;
      const s0 = secs[k].start - 0.5, s1 = secs[k + 1] ? secs[k + 1].start - 0.5 : MV.duration;
      const a = 1 - sstep((t - s1) / 0.8);
      if (t < s0 || a <= 0) continue;
      const set = SETS[k % SETS.length];
      set.forEach((name, j) => {
        const sp = SPOTS[(k * 2 + j) % 4], p = clamp((t - s0 - j * 0.6) / 2.2, 0, 1);
        doodle(name, sp[0], sp[1], 0.95, sp[2] + Math.sin(t * 0.5 + j) * 0.02, easeOut(p), a * 0.75, rgba(j ? C.maroon : C.graphite, 0.8), 3);
      });
    }
  }
  function drawGulls(t, ch, inst) { // seagulls (camar) gliding across the top, in instrumentals and choruses
    const amt = Math.max(ch, inst);
    if (amt < 0.02) return;
    for (let i = 0; i < 7; i++) {
      const sp = 70 + rnd(i, 1) * 60, span = W + 600;
      const x = ((rnd(i, 2) * span + t * sp) % span) - 300, y = 90 + rnd(i, 3) * 200 + Math.sin(t * 0.6 + i) * 18;
      const s = 0.9 + rnd(i, 4) * 0.7, fl = Math.sin(t * (4 + rnd(i, 5) * 2) + i * 2) * 0.5 + 0.5;
      const wy = lerp(-34, 16, fl) * s;
      ctx.save(); ctx.globalAlpha = amt * 0.8; ctx.strokeStyle = rgba(i % 3 ? C.graphite : C.maroon, 0.85); ctx.lineWidth = 3 * s + 0.6; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(x - 44 * s, y + wy * 0.5); ctx.quadraticCurveTo(x - 20 * s, y + wy, x, y);
      ctx.quadraticCurveTo(x + 20 * s, y + wy, x + 44 * s, y + wy * 0.5); ctx.stroke(); ctx.restore();
    }
  }

  // ---------- lyrics: layout + handwriting ----------
  const LAY = [];
  function writeDur(w, next) { // how long the pencil takes to write a word: its sung length, bounded
    const n = w.text.length;
    return clamp(Math.min(Math.max(w.end - w.start, n * 0.05), (next ?? w.end + 1) - w.start - 0.02), 0.16, 0.95);
  }
  function buildLyrics() {
    const g = F.canvas(10, 10).getContext("2d");
    LINES.forEach((l) => {
      const ch = l.kind === "chorus", size = ch ? 98 : 92;
      const words = l.words.map((w, j) => {
        const kw = ch && KW.has(F.normWord(w.text));
        const sz = kw ? Math.round(size * MV.keywordScale * 0.82) : size;
        g.font = HAND(sz);
        return { ...w, kw, size: sz, w: g.measureText(w.text).width, dur: writeDur(w, l.words[j + 1]?.start) };
      });
      g.font = HAND(size); const sp = g.measureText(" ").width * 1.1;
      const rows = []; let row = { w: 0, ids: [] };
      const gap = (i) => (i > 0 && (words[i].kw || words[i - 1].kw) ? sp * 1.7 : sp);
      words.forEach((wd, i) => { const add = row.ids.length ? gap(i) + wd.w : wd.w; if (row.ids.length && row.w + add > 1240) { rows.push(row); row = { w: 0, ids: [] }; } row.ids.push(i); row.w += add; });
      rows.push(row);
      const LH = size * 1.05;
      rows.forEach((r, ri) => { let x = -r.w / 2; r.ids.forEach((i, k) => { if (k) x += gap(i); words[i].x = x; words[i].y = (ri - (rows.length - 1) / 2) * LH; x += words[i].w; }); });
      LAY.push({ words, h: rows.length * LH });
    });
  }
  function gapFade(i, t) {
    const L = LINES, hide = L[i].end + MV.hold;
    if (!L[i + 1] || L[i + 1].start - F.LEAD > hide) return 1 - sstep((t - hide + 0.6) / 0.6);
    return 1;
  }
  function lineState(i, t) {
    const L = LINES, lead = F.LEAD;
    const s1 = L[i + 1] ? L[i + 1].start - lead : Infinity, s2 = L[i + 2] ? L[i + 2].start - lead : Infinity;
    const p1 = t > s1 ? expoOut((t - s1) / 0.8) : 0, p2 = t > s2 ? easeOut((t - s2) / 0.6) : 0;
    const hNext = L[i + 1] ? LAY[i + 1].h : 0;
    const yPrev = Y0 - (LAY[i].h * 0.78 / 2 + hNext / 2 + 20);
    let y = lerp(Y0, yPrev, p1) - p2 * 60, sc = lerp(1, 0.78, p1), a = lerp(1, 0.42, p1) * (1 - p2);
    a *= gapFade(i, t);
    if (p1 > 0 && L[i + 1]) a *= gapFade(i + 1, t);
    return { y, sc, a };
  }
  // where the pencil tip is at t (world coords), or null when nothing is being written
  function pencilTip(t) {
    const a = F.activeIndex(t);
    if (a < 0) return null;
    const lay = LAY[a], st = lineState(a, t);
    for (let j = lay.words.length - 1; j >= 0; j--) {
      const w = lay.words[j];
      if (t < w.start) continue;
      const u = (t - w.start) / w.dur;
      const next = lay.words[j + 1];
      if (u > 1) { // travel to the next word (or rest after the line)
        if (!next) { const r = clamp((t - w.start - w.dur) / 0.6, 0, 1); return { x: CX + (w.x + w.w + 18) * st.sc, y: st.y + (w.y - w.size * 0.1) * st.sc - r * 40, writing: 0, rest: r, a: st.a }; }
        const v = clamp((t - w.start - w.dur) / Math.max(0.05, next.start - w.start - w.dur), 0, 1);
        return { x: CX + lerp(w.x + w.w, next.x, ease(v)) * st.sc, y: st.y + (lerp(w.y, next.y, ease(v)) - w.size * 0.25 - Math.sin(v * Math.PI) * 24) * st.sc, writing: 0, rest: 0, a: st.a };
      }
      const n = Math.max(2, w.text.length);
      const bob = Math.sin(u * n * Math.PI * 2) * 0.22 + Math.sin(u * n * Math.PI * 4.6) * 0.08;
      return { x: CX + (w.x + w.w * u) * st.sc, y: st.y + (w.y - w.size * (0.28 + bob)) * st.sc, writing: 1, rest: 0, a: st.a, size: w.size };
    }
    return null;
  }
  let GRAPHITE = null;
  function drawLyrics(t, ch) {
    const a = F.activeIndex(t);
    if (a < 0) return;
    if (!GRAPHITE) GRAPHITE = ctx.createPattern(S.graphite, "repeat");
    ctx.save(); ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
    for (let i = Math.max(0, a - 2); i <= a; i++) {
      const st = lineState(i, t);
      if (st.a <= 0.01) continue;
      const lay = LAY[i];
      ctx.save(); ctx.translate(CX, st.y); ctx.scale(st.sc, st.sc);
      for (const w of lay.words) {
        if (t < w.start) continue;
        const u = clamp((t - w.start) / w.dur, 0, 1);
        let sc = 1;
        if (w.kw) { // pop once written, then pulse on the downbeats (anchored at the word's left edge)
          const v = (t - w.start - w.dur) / 0.42;
          sc = (v > 0 && v < 1 ? 1 + 0.12 * Math.sin(v * Math.PI) : 1) * (1 + 0.04 * F.downPulse(t, 7) * ch);
        }
        const bx = w.x, by = w.y + w.size * 0.3;
        ctx.save(); ctx.globalAlpha = st.a;
        ctx.translate(bx, by - w.size * 0.3); ctx.scale(sc, sc); ctx.translate(0, w.size * 0.3);
        if (u < 1) { ctx.beginPath(); ctx.rect(-10, -w.size * 1.2, w.w * u + 10, w.size * 1.8); ctx.clip(); }
        ctx.font = HAND(w.size);
        if (w.kw) { // maroon ink with a gold edge
          ctx.shadowColor = rgba(C.goldL, 0.7); ctx.shadowBlur = 14 * (0.6 + 0.4 * F.downPulse(t, 5) * ch);
          const gg = ctx.createLinearGradient(0, -w.size * 0.7, 0, w.size * 0.1);
          gg.addColorStop(0, rgba(C.red, 1)); gg.addColorStop(1, rgba(C.wine, 1));
          ctx.fillStyle = gg; ctx.fillText(w.text, 0, 0); ctx.shadowBlur = 0;
          ctx.lineWidth = 1.1; ctx.strokeStyle = rgba(C.gold, 0.9); ctx.strokeText(w.text, 0, 0);
        } else {
          ctx.fillStyle = GRAPHITE; ctx.globalAlpha = st.a * 0.92; ctx.fillText(w.text, 0, 0);
          ctx.globalAlpha = st.a * 0.25; ctx.fillText(w.text, 0.8, 0.6); // second pass: pencil pressure
        }
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function drawPencil(t) {
    const tip = pencilTip(t);
    if (!tip || tip.a < 0.3) return;
    // graphite dust
    if (tip.writing) for (let k = 0; k < 6; k++) {
      const age = ((t * 7 + k / 6) % 1), x = tip.x + (rnd(k, Math.floor(t * 7)) - 0.5) * 30, y = tip.y + age * 40;
      ctx.globalAlpha = (1 - age) * 0.35; ctx.drawImage(S.dust, x - 3, y - 3, 6, 6);
    }
    ctx.globalAlpha = 1;
    const lift = tip.writing ? 0 : 14 + tip.rest * 20;
    const ang = -0.62 + Math.sin(t * 9) * 0.02 * tip.writing;
    // shadow
    ctx.save(); ctx.translate(tip.x + 6 + lift * 0.5, tip.y + 6 + lift * 0.4); ctx.rotate(ang); ctx.globalAlpha = 0.13;
    ctx.fillStyle = "#3a2a1a"; ctx.fillRect(10, -12, 520, 26); ctx.restore();
    ctx.save(); ctx.translate(tip.x, tip.y - lift); ctx.rotate(ang);
    ctx.drawImage(S.pencil, 0, -30, 560, 60);
    ctx.restore();
  }

  // ---------- camera ----------
  let camX, camY, camZ, camR, WSTART = [];
  function buildCamera() {
    const kx = [{ t: 0, v: CX, d: 1 }], ky = [{ t: 0, v: H / 2, d: 1 }], kz = [{ t: 0, v: 0.95, d: 1 }], kr = [{ t: 0, v: 0, d: 1 }];
    const VZ = [1.08, 1.16, 1.04, 1.2], CZ = [1.12, 1.22, 1.08, 1.26], RR = [0.006, -0.014, 0.012, -0.008];
    let vi = 0, ci = 0;
    LINES.forEach((l, i) => {
      const ch = l.kind === "chorus", n = ch ? ci++ : vi++;
      kz.push({ t: l.start - 0.5, v: (ch ? CZ : VZ)[n % 4], d: 1.2 });
      kr.push({ t: l.start - 0.5, v: RR[(n + i) % 4], d: 1.3 });
      for (const w of LAY[i].words) {
        kx.push({ t: w.start - 0.1, v: CX + (w.x + w.w / 2) * 0.42, d: 0.7 });
        ky.push({ t: w.start - 0.1, v: H / 2 + (Y0 - H / 2) * 0.65 + w.y * 0.4, d: 0.7 });
      }
      const next = LINES[i + 1];
      if (!next || next.start - l.end > 1.6) { kz.push({ t: l.end + 0.3, v: (ch ? CZ : VZ)[n % 4] - 0.08, d: 1.3 }); kx.push({ t: l.end + 0.3, v: CX, d: 1.5 }); }
    });
    for (const [a, b] of MV.gaps) {
      if (b - a < 4) continue;
      kz.push({ t: a + 1.2, v: 0.94, d: 2.5 }); ky.push({ t: a + 1.2, v: H / 2, d: 2.5 });
      for (let t = a + 2; t < b - 2; t += 5) kx.push({ t, v: CX + Math.sin(t * 0.6) * 60, d: 4.5 });
    }
    camX = F.track(kx); camY = F.track(ky); camZ = F.track(kz); camR = F.track(kr);
    WSTART = LINES.flatMap((l) => l.words.map((w) => w.start)).sort((a, b) => a - b);
  }
  function cam(t) {
    if (LK.camera === "static") return { x: CX, y: H / 2, z: LK.camZoom ?? 1, r: 0 }; // locked-off frame
    const ch = F.chorusAmt(t), sh = F.shake(t, ch);
    const ws = WSTART[bsearch(WSTART, t, (x) => x)] ?? -9;
    const bump = t >= ws ? 0.014 * Math.exp(-(t - ws) * 6) : 0;
    return { x: camX(t) + noise1(t * 0.6, 4) * 6 + sh.x, y: camY(t) + noise1(t * 0.6, 5) * 5 + sh.y,
      z: camZ(t) * (1 + bump + 0.028 * F.downPulse(t, 8) * ch), r: camR(t) + noise1(t * 0.4, 6) * 0.004 + sh.r };
  }
  function applyCam(c, depth) {
    const z = 1 + (c.z - 1) * depth, r = c.r * depth, cx = CX + (c.x - CX) * depth, cy = H / 2 + (c.y - H / 2) * depth;
    const a = z * Math.cos(r), b = z * Math.sin(r);
    F.setT(a, b, -b, a, W / 2 - (a * cx - b * cy), H / 2 - (b * cx + a * cy));
  }

  // ---------- intro / outro brand cards (decoration) ----------
  let LOGO = null, CALLI = null;
  function brandCard(t, t0, t1, writeTitle) {
    const a = sstep((t - t0) / 1.0) * (1 - sstep((t - t1 + 1) / 1));
    if (a <= 0.01) return;
    ctx.save(); ctx.globalAlpha = a;
    // the logo's dome is sketched in pencil first, then the colour logo fades in over it
    const p = clamp((t - t0) / 2.2, 0, 1);
    doodle("dome", CX, 400, 1.55, 0, easeOut(p), 1 - sstep((t - t0 - 2.4) / 0.8), rgba(C.graphite, 0.8), 3);
    const lg = sstep((t - t0 - 1.6) / 1.0);
    if (LOGO && lg > 0) { const s = 330 * lerp(0.94, 1, easeOut(lg)); ctx.globalAlpha = a * lg; ctx.drawImage(LOGO, CX - s / 2, 395 - s * 0.62, s, s); }
    ctx.globalAlpha = a;
    // title handwritten
    const words = writeTitle;
    let x0 = 0; ctx.font = DISP(64); ctx.letterSpacing = "6px"; const tw = ctx.measureText(words[0]).width; ctx.letterSpacing = "0px";
    const tp = clamp((t - t0 - 2.2) / 1.4, 0, 1);
    ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
    if (tp > 0) {
      ctx.save(); ctx.beginPath(); ctx.rect(CX - tw / 2 - 10, 560, (tw + 20) * tp, 120); ctx.clip();
      ctx.fillStyle = rgba(C.maroon, 1); ctx.letterSpacing = "6px"; ctx.fillText(words[0], CX - tw / 2, 640); ctx.restore();
    }
    ctx.font = HAND(88); const sw = ctx.measureText(words[1]).width;
    const sp2 = clamp((t - t0 - 3.4) / 1.3, 0, 1);
    if (sp2 > 0) {
      ctx.save(); ctx.beginPath(); ctx.rect(CX - sw / 2 - 10, 650, (sw + 20) * sp2, 140); ctx.clip();
      const gg = ctx.createLinearGradient(0, 680, 0, 740); gg.addColorStop(0, rgba(C.goldL, 1)); gg.addColorStop(1, rgba(C.goldD, 1));
      ctx.fillStyle = gg; ctx.fillText(words[1], CX - sw / 2, 740); ctx.restore();
    }
    const cp = sstep((t - t0 - 4.4) / 1.2);
    if (CALLI && cp > 0) { const w = 760, h = w * CALLI.naturalHeight / CALLI.naturalWidth; ctx.globalAlpha = a * cp * 0.85; ctx.drawImage(CALLI, CX - w / 2, 790, w, h); }
    ctx.restore();
    return x0;
  }
  const QUOTE = MV.look.quote || "";
  function quoteCard(t, t0, t1) { // site tagline written in pencil during a long instrumental
    const a = sstep((t - t0) / 0.6) * (1 - sstep((t - t1 + 0.8) / 0.8));
    if (a <= 0.01 || !QUOTE) return;
    ctx.save(); ctx.globalAlpha = a; ctx.font = LORA(50); ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    const w = ctx.measureText(QUOTE).width, p = clamp((t - t0) / 3.2, 0, 1);
    ctx.beginPath(); ctx.rect(CX - w / 2 - 10, 540, (w + 20) * p, 160); ctx.clip();
    ctx.fillStyle = rgba(C.maroon, 0.9); ctx.fillText(QUOTE, CX - w / 2, 640);
    ctx.restore();
    doodle("star8", CX, 545, 0.4, t * 0.2, clamp((t - t0) / 1.5, 0, 1), a * 0.9, rgba(C.gold, 1), 3);
  }

  // ---------- frame ----------
  function drawPaper(t, c, ch) {
    F.resetT();
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, rgba(C.paper, 1)); g.addColorStop(1, rgba(mix(C.paper2, [238, 214, 178], ch * 0.4), 1));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    applyCam(c, 0.35);
    ctx.globalAlpha = 0.55 + 0.15 * ch;
    ctx.drawImage(S.pattern, CX - 1100, H / 2 - 700, 2200, 1400);
    ctx.globalAlpha = 1;
    // watercolour blooms breathing slowly
    const bass = F.bassAt(t);
    const BL = [[260, 220, 0, 1.6], [W - 240, 260, 1, 1.4], [W - 300, H - 200, 2, 1.5], [300, H - 220, 3, 1.3], [CX, -40, 1, 1.8]];
    BL.forEach(([x, y, k, s], i) => {
      const sc = s * (1 + 0.04 * Math.sin(t * 0.3 + i) + bass * 0.05 + ch * 0.15);
      ctx.globalAlpha = 0.8 + ch * 0.2; ctx.drawImage(S.bloom[k], x - 450 * sc, y - 450 * sc, 900 * sc, 900 * sc);
    });
    ctx.globalAlpha = 1;
  }
  function drawGrain() {
    F.resetT(); ctx.globalAlpha = 0.6;
    for (let y = 0; y < H; y += 512) for (let x = 0; x < W; x += 512) ctx.drawImage(S.grain, x, y, 512, 512);
    ctx.globalAlpha = 1;
  }
  function drawChorusLights(t, ch) {
    if (ch < 0.01) return;
    F.resetT();
    const bi = F.barIndex(t), pal = [C.goldL, [255, 238, 200], [240, 170, 150], [255, 214, 140]];
    ctx.save(); ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = rgba(pal[bi % 4], 0.14 * ch); ctx.fillRect(0, 0, W, H);
    { // sunburst from above the text
      const n = 22, rot = t * 0.12, R = 1500, pulse = 0.6 + 0.4 * F.beatPulse(t, 5);
      ctx.save(); ctx.translate(CX, 160); ctx.rotate(rot);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, g = ctx.createRadialGradient(0, 0, 30, 0, 0, R);
        g.addColorStop(0, rgba(i % 2 ? C.goldL : [255, 236, 210], 0.42 * ch * pulse)); g.addColorStop(1, rgba(C.goldL, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, a - 0.055, a + 0.055); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    for (let k = 0; k < 5; k++) {
      const ang = Math.sin(t * (0.6 + k * 0.13) + k * 1.7) * 0.6 + (k - 2) * 0.15;
      F.beam(CX + (k - 2) * 260, -80, ang, H * 1.4, 170, pal[(bi + k) % 4], 0.45 * ch * (0.75 + 0.5 * F.beatPulse(t, 6)));
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.lineCap = "round";
    for (let k = 0; k < 6; k++) {
      const side = k % 2 ? 1 : -1, ox = side > 0 ? W + 20 : -20, spread = 0.35 + 0.5 * Math.abs(Math.sin(t * 0.7 + k));
      const col = k % 3 ? C.gold : C.red;
      ctx.shadowColor = rgba(col, 1); ctx.shadowBlur = 12;
      ctx.strokeStyle = rgba(mix(col, [255, 255, 255], 0.3), 0.6 * ch * (0.55 + 0.45 * F.hitPulse(t))); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(ox, H + 20); ctx.lineTo(ox - side * Math.sin(spread) * 2300, H + 20 - Math.cos(spread) * 2300); ctx.stroke();
      ctx.shadowBlur = 0;
    }
    // gold foil sparkles
    for (let i = 0; i < 40; i++) {
      const x = rnd(i, 1) * W, y = ((rnd(i, 2) * H + t * (20 + rnd(i, 3) * 30)) % H), s = 10 + rnd(i, 4) * 22;
      ctx.globalAlpha = ch * (0.3 + 0.7 * Math.abs(Math.sin(t * 2 + i))); ctx.drawImage(S.spark, x - s / 2, y - s / 2, s, s);
    }
    ctx.restore();
    const fl = F.flashAt(t) * ch;
    if (fl > 0.01) {
      const g = ctx.createRadialGradient(CX, Y0, 0, CX, Y0, W * 0.75);
      g.addColorStop(0, `rgba(255,250,232,${0.85 * fl})`); g.addColorStop(1, `rgba(255,236,190,${0.25 * fl})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
  }
  function drawRings(t, ch) {
    const d = F.ringAt(t);
    if (d > 1.4 || ch < 0.05) return;
    const p = d / 1.4;
    ctx.save(); ctx.translate(CX, Y0 - 30);
    for (let k = 0; k < 2; k++) {
      const q = clamp(p - k * 0.15, 0, 1); if (q <= 0) continue;
      const R = 80 + easeOut(q) * 900;
      star(ctx, 0, 0, R, R * 0.8, 8, Math.PI / 8 + q * 0.3);
      ctx.strokeStyle = rgba(k ? C.maroon : C.gold, (1 - q) * 0.45 * ch); ctx.lineWidth = 5 * (1 - q) + 1; ctx.stroke();
    }
    ctx.restore();
  }
  function cornerLogo(t) {
    if (!LOGO) return;
    const vis = 1 - F.instrumentalAmt(t) * 0.0; // always on, but quiet
    F.resetT(); ctx.globalAlpha = 0.9 * vis; ctx.drawImage(LOGO, W - 150, 26, 120, 120); ctx.globalAlpha = 1;
  }

  function draw(t) {
    const ch = F.chorusAmt(t), c = cam(t), inst = F.instrumentalAmt(t);
    drawPaper(t, c, ch);
    applyCam(c, 0.9);
    ctx.save(); ctx.translate(PAGE.x, PAGE.y); ctx.rotate(PAGE.r);
    ctx.drawImage(S.card, -PAGE.w / 2 - 40, -PAGE.h / 2 - 40, PAGE.w + 80, PAGE.h + 80);
    ctx.restore();
    applyCam(c, 1);
    drawDoodles(t, ch);
    if (LIGHTS) drawRings(t, ch);
    const g0 = MV.gaps[0];
    let introEnd = 0;
    if (g0 && g0[0] === 0 && g0[1] > 6) { introEnd = Math.min(g0[1] - 0.3, 11); brandCard(t, 0.4, introEnd, MV.look.cardTitle || ["PERMATA CAMAR", "Nadi Kejayaan"]); }
    const gl = MV.gaps[MV.gaps.length - 1];
    if (gl && gl[1] >= MV.duration - 0.1 && gl[1] - gl[0] > 7) brandCard(t, gl[0] + 0.8, MV.duration - 0.2, MV.look.cardTitle || ["PERMATA CAMAR", "Nadi Kejayaan"]);
    MV.gaps.forEach(([a, b], gi) => { if (gi > 0 && b < MV.duration - 0.1 && b - a > 9) quoteCard(t, a + 1.5, b - 0.8); });
    if (LIGHTS) drawChorusLights(t, ch);
    applyCam(c, 1);
    drawLyrics(t, ch);
    drawPencil(t);
    applyCam(c, 1.2);
    drawGulls(t, ch, inst);
    drawGrain();
    cornerLogo(t);
    if (LK.rim !== false) F.rim(t, { colors: [C.gold, C.goldL, C.gold], blend: "source-over", level: LK.rim ?? 0.8, band: 100 });
    F.resetT();
    const v = ctx.createRadialGradient(CX, H / 2, H * 0.5, CX, H / 2, W * 0.75);
    v.addColorStop(0, "rgba(90,40,10,0)"); v.addColorStop(1, `rgba(90,40,10,${0.2 + (LIGHTS ? ch * 0.22 : 0)})`);
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }

  async function build() {
    buildPaper(); buildDoodles(); buildLyrics(); buildCamera();
    const load = async (id) => { const im = document.getElementById(id); if (!im) return null; try { await im.decode(); } catch (e) { return null; } return im; };
    LOGO = await load("img-logo"); CALLI = await load("img-calli");
  }
  F.start({ build, draw });
})();
