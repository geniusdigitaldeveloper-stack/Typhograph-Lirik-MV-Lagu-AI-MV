// Islamic look (bright, locked-off camera): a morning panorama — soft sky with drifting clouds and birds,
// a slowly turning geometric mandala (girih) as a halo behind a white mosque (onion dome, side domes,
// minarets, arcade, mashrabiya windows), date palms swaying, a reflecting pool that mirrors the mosque,
// zellige tile ledge in front. Lyrics in an elegant serif appear word by word on the vocal onsets in the sky.
// "Jangan mengumpat": faceless figures whisper, a thorny dark cloud drifts to the one they talk about, a red
// stamp "JANGAN MENGUMPAT" breaks it, the three make peace (gold heart) — large in instrumentals with
// Al-Hujurat 49:12 / Luqman 31:18 captions, small on the ledge during verses.
// Chorus: keywords pop, the pool's fountains dance to the real kick/snare, the mandala turns faster.
// No stage lights: no frame light, beams, lasers or flashes (look.rim / look.chorusLights default off).
(() => {
  "use strict";
  const F = window.HFC;
  const { MV, W, H, ctx, DPR, clamp, lerp, sstep, easeOut, expoOut, backOut, rnd, rgba, mix, hex, bsearch } = F;
  const LK = MV.look || {};
  const C = {
    sky0: hex("#bfdcea"), sky1: hex("#e3eff2"), sky2: hex("#fbf1de"), sky3: hex("#f6dcb0"),
    ivory: hex("#fffaf0"), cream: hex("#f5ead3"), sand: hex("#e8d4ac"), stone: hex("#e6dccb"),
    gold: hex("#c39235"), goldL: hex("#ebc76c"), goldD: hex("#8a6220"),
    teal: hex("#1f8484"), tealD: hex("#145a5c"), tealL: hex("#7cc4bf"), ink: hex("#163533"),
    water: hex("#8fc3cf"), palm: hex("#4f7a4a"), palmD: hex("#365a36"), trunk: hex("#9b7a4f"),
    red: hex("#c0392b"), smoke: hex("#4b4453"), skin: hex("#e7c6a5"),
    fig: [hex("#2f7d72"), hex("#b9727e"), hex("#5c6f99"), hex("#9a7a44"), hex("#7a5c8e")],
  };
  const SERIF = (s, it) => `${it ? "italic 600" : "700"} ${s}px "Cormorant Garamond", Georgia, serif`;
  const CAPS = (s) => `400 ${s}px "Marcellus", Georgia, serif`;
  const ARAB = (s, w = 700) => `${w} ${s}px "Amiri", "Noto Naskh Arabic", serif`;
  const CX = W / 2, Y0 = 300;          // lyric centre (in the sky)
  const HOR = 900, LEDGE = 992;        // mosque base / pool top, front tile ledge top
  const DOME = { y: 690, top: 468 };   // main dome base and tip
  const KW = new Set(MV.keywords);
  const LINES = F.LINES;

  // ---------- geometry helpers ----------
  function star(g, x, y, R, r, n, rot = 0) {
    g.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = rot + (i * Math.PI) / n, rr = i % 2 ? r : R;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.closePath();
  }
  function starPoly(g, x, y, R, n, k, rot = 0) { // {n/k} star polygon
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = rot + ((i * k) % n) * (Math.PI * 2) / n;
      const px = x + Math.cos(a) * R, py = y + Math.sin(a) * R;
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
  }
  function onion(g, cx, base, hw, h) { // onion dome outline, base half-width hw, height h
    g.beginPath(); g.moveTo(cx - hw, base);
    g.bezierCurveTo(cx - hw * 1.28, base - h * 0.45, cx - hw * 0.5, base - h * 0.72, cx, base - h);
    g.bezierCurveTo(cx + hw * 0.5, base - h * 0.72, cx + hw * 1.28, base - h * 0.45, cx + hw, base);
    g.closePath();
  }
  function pointedArch(g, x, base, w, h) { // pointed (Islamic) arch opening
    const r = w / 2;
    g.beginPath(); g.moveTo(x - r, base); g.lineTo(x - r, base - h + r * 1.1);
    g.quadraticCurveTo(x - r, base - h + r * 0.1, x, base - h);
    g.quadraticCurveTo(x + r, base - h + r * 0.1, x + r, base - h + r * 1.1);
    g.lineTo(x + r, base); g.closePath();
  }

  // ---------- sprites (built once) ----------
  const S = {};
  function buildMandala() { // 12-fold girih rosette, white + gold lines
    const R = 470;
    S.mandala = F.sprite(R * 2, R * 2, DPR * 0.9, (g) => {
      g.translate(R, R); g.lineJoin = "round";
      for (let ring = 0; ring < 5; ring++) {
        const rr = 90 + ring * 88, n = ring % 2 ? 24 : 12, k = ring % 2 ? 7 : 5;
        starPoly(g, 0, 0, rr, n, k, ring * 0.13);
        g.strokeStyle = rgba(ring % 2 ? C.gold : C.ivory, ring % 2 ? 0.55 : 0.95); g.lineWidth = ring % 2 ? 1.6 : 2.4; g.stroke();
        g.beginPath(); g.arc(0, 0, rr + 20, 0, Math.PI * 2); g.strokeStyle = rgba(C.gold, 0.35); g.lineWidth = 1.2; g.stroke();
      }
      for (let i = 0; i < 24; i++) { // petals on the rim
        const a = (i / 24) * Math.PI * 2;
        g.save(); g.rotate(a); g.translate(0, -440);
        g.beginPath(); g.moveTo(0, -22); g.quadraticCurveTo(14, 0, 0, 22); g.quadraticCurveTo(-14, 0, 0, -22);
        g.fillStyle = rgba(i % 2 ? C.goldL : C.ivory, 0.8); g.fill(); g.restore();
      }
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; star(g, Math.cos(a) * 200, Math.sin(a) * 200, 16, 7, 8); g.fillStyle = rgba(C.goldL, 0.7); g.fill(); }
    });
  }
  function buildClouds() {
    S.cloud = [0, 1, 2].map((ci) => F.sprite(640, 260, DPR * 0.5, (g) => {
      for (let k = 0; k < 16; k++) {
        const x = 120 + rnd(ci, k) * 400, y = 150 - Math.sin((x - 100) / 440 * Math.PI) * 60 + (rnd(ci, k + 9) - 0.5) * 30, r = 50 + rnd(ci, k + 20) * 60;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, "rgba(255,255,255,0.9)"); gr.addColorStop(0.6, "rgba(255,255,255,0.55)"); gr.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }));
  }
  function buildCity() { // pale distant domes/minarets on the horizon (aerial haze)
    const draw = (g, base, col, seed) => {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, base);
      let x = 0, i = 0;
      while (x < W) {
        const kind = rnd(i, seed), w = 120 + rnd(i, seed + 1) * 200;
        if (kind < 0.45) {
          const dh = 40 + rnd(i, seed + 2) * 60, b = base - 20 - rnd(i, seed + 3) * 40;
          g.lineTo(x, b); g.lineTo(x + w * 0.15, b);
          g.bezierCurveTo(x + w * 0.12, b - dh, x + w * 0.42, b - dh * 1.05, x + w * 0.5, b - dh * 1.3);
          g.bezierCurveTo(x + w * 0.58, b - dh * 1.05, x + w * 0.88, b - dh, x + w * 0.85, b); g.lineTo(x + w, b);
        } else if (kind < 0.65) {
          const mh = 120 + rnd(i, seed + 4) * 120, mw = 16, b = base - 15, m = x + w / 2;
          g.lineTo(x, b); g.lineTo(m - mw / 2, b); g.lineTo(m - mw / 2, b - mh); g.lineTo(m, b - mh - 40); g.lineTo(m + mw / 2, b - mh); g.lineTo(m + mw / 2, b); g.lineTo(x + w, b);
        } else { const b = base - 25 - rnd(i, seed + 6) * 30; g.lineTo(x, b); g.lineTo(x + w, b); }
        x += w; i++;
      }
      g.lineTo(W, base); g.lineTo(W, base + 10); g.lineTo(0, base + 10); g.closePath(); g.fill();
    };
    S.city = F.sprite(W, HOR + 10, DPR * 0.6, (g) => { draw(g, HOR, rgba(mix(C.sky1, C.water, 0.35), 0.75), 31); draw(g, HOR, rgba(mix(C.sand, C.sky1, 0.45), 0.6), 47); });
  }
  function buildMosque() { // full-frame transparent sprite, world coordinates
    S.mosque = F.sprite(W, H, DPR, (g) => {
      g.lineJoin = "round";
      const white = (y0, y1) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, rgba(C.ivory, 1)); gr.addColorStop(1, rgba(C.stone, 1)); return gr; };
      const trim = (w = 2) => { g.strokeStyle = rgba(C.gold, 0.9); g.lineWidth = w; };
      // minarets
      for (const sx of [-1, 1]) {
        const x = CX + sx * 600, top = 360, w = 44;
        g.fillStyle = white(top, HOR); g.fillRect(x - w / 2, top + 60, w, HOR - top - 60);
        for (const by of [top + 190, top + 330]) { // balconies
          g.fillStyle = rgba(C.ivory, 1); g.fillRect(x - w * 0.85, by, w * 1.7, 14);
          trim(1.5); g.strokeRect(x - w * 0.85, by, w * 1.7, 14);
          for (let k = -2; k <= 2; k++) { g.beginPath(); g.arc(x + k * 9, by + 14, 4, 0, Math.PI); g.stroke(); }
        }
        g.fillStyle = rgba(C.ivory, 1); g.fillRect(x - w * 0.7, top + 40, w * 1.4, 22);
        onion(g, x, top + 42, w * 0.62, 70); g.fillStyle = white(top - 30, top + 40); g.fill(); trim(2); g.stroke();
        g.strokeStyle = rgba(C.goldD, 1); g.lineWidth = 3; g.beginPath(); g.moveTo(x, top - 28); g.lineTo(x, top - 54); g.stroke();
        g.beginPath(); g.arc(x, top - 62, 9, 0.7, Math.PI * 2 - 0.7); g.stroke();
        g.fillStyle = rgba(C.teal, 0.85);
        for (let y = top + 90; y < HOR - 40; y += 95) { pointedArch(g, x, y + 40, 14, 40); g.fill(); }
      }
      // side wings with small domes
      for (const sx of [-1, 1]) {
        const x0 = CX + sx * 300, ww = 300, top = 770;
        g.fillStyle = white(top, HOR); g.fillRect(x0 - ww / 2, top, ww, HOR - top);
        onion(g, x0, top, 78, 120); g.fillStyle = white(top - 120, top); g.fill(); trim(2.5); g.stroke();
        g.fillStyle = rgba(C.ivory, 1); g.fillRect(x0 - 84, top - 6, 168, 10);
        g.strokeStyle = rgba(C.goldD, 1); g.lineWidth = 2.5; g.beginPath(); g.moveTo(x0, top - 120); g.lineTo(x0, top - 146); g.stroke();
        g.beginPath(); g.arc(x0, top - 152, 7, 0.7, Math.PI * 2 - 0.7); g.stroke();
      }
      // main hall
      const hx0 = CX - 470, hx1 = CX + 470, ht = 740;
      g.fillStyle = white(ht, HOR); g.fillRect(hx0, ht, hx1 - hx0, HOR - ht);
      // crenellations
      g.fillStyle = rgba(C.ivory, 1);
      for (let x = hx0; x < hx1; x += 28) { g.beginPath(); g.moveTo(x + 4, ht); g.lineTo(x + 4, ht - 10); g.lineTo(x + 14, ht - 18); g.lineTo(x + 24, ht - 10); g.lineTo(x + 24, ht); g.fill(); }
      // frieze: gold lines + star chain
      g.fillStyle = rgba(C.gold, 0.9); g.fillRect(hx0, ht + 6, hx1 - hx0, 3); g.fillRect(hx0, ht + 30, hx1 - hx0, 2);
      for (let x = hx0 + 18; x < hx1; x += 36) { star(g, x, ht + 19, 8, 3.6, 8, Math.PI / 8); g.fillStyle = rgba(C.teal, 0.9); g.fill(); }
      // arcade: pointed arches with a mashrabiya lattice
      for (let i = 0; i < 11; i++) {
        const x = hx0 + 45 + i * 87, big = i === 5;
        const aw = big ? 92 : 60, ah = big ? 120 : 92;
        pointedArch(g, x, HOR, aw + 14, ah + 10); g.fillStyle = rgba(C.ivory, 1); g.fill(); trim(1.6); g.stroke();
        pointedArch(g, x, HOR, aw, ah);
        const sh = g.createLinearGradient(0, HOR - ah, 0, HOR); sh.addColorStop(0, rgba(C.tealD, 0.95)); sh.addColorStop(1, rgba(C.teal, 0.8));
        g.fillStyle = sh; g.fill();
        g.save(); pointedArch(g, x, HOR, aw, ah); g.clip(); // lattice
        g.strokeStyle = rgba(C.goldL, 0.55); g.lineWidth = 1.2;
        for (let yy = HOR - ah; yy < HOR; yy += 16) for (let xx = x - aw / 2; xx < x + aw / 2; xx += 16) { star(g, xx + 8, yy + 8, 7, 3.4, 4, Math.PI / 4); g.stroke(); }
        g.restore();
      }
      // drum with windows
      const dw = 210, dt = 640;
      g.fillStyle = white(dt, ht); g.fillRect(CX - dw, dt, dw * 2, ht - dt);
      g.fillStyle = rgba(C.gold, 0.9); g.fillRect(CX - dw, dt, dw * 2, 4); g.fillRect(CX - dw - 10, ht - 8, dw * 2 + 20, 8);
      for (let i = -3; i <= 3; i++) { pointedArch(g, CX + i * 56, ht - 18, 26, 62); g.fillStyle = rgba(C.tealD, 0.9); g.fill(); trim(1.4); g.stroke(); }
      // main onion dome with gold ribs and band
      onion(g, CX, DOME.y - 50, 228, DOME.y - 50 - DOME.top);
      const dg = g.createLinearGradient(CX - 260, 0, CX + 260, 0);
      dg.addColorStop(0, rgba(C.stone, 1)); dg.addColorStop(0.42, rgba(C.ivory, 1)); dg.addColorStop(1, rgba(mix(C.stone, C.sand, 0.4), 1));
      g.fillStyle = dg; g.fill(); trim(3); g.stroke();
      g.save(); onion(g, CX, DOME.y - 50, 228, DOME.y - 50 - DOME.top); g.clip();
      g.strokeStyle = rgba(C.gold, 0.35); g.lineWidth = 2;
      for (let k = -4; k <= 4; k++) { g.beginPath(); g.moveTo(CX + k * 52, DOME.y - 50); g.quadraticCurveTo(CX + k * 70, DOME.y - 170, CX, DOME.top); g.stroke(); }
      g.fillStyle = rgba(C.gold, 0.85); g.fillRect(CX - 300, DOME.y - 86, 600, 10);
      for (let x = CX - 280; x < CX + 290; x += 30) { star(g, x, DOME.y - 81, 6, 2.6, 8); g.fillStyle = rgba(C.ivory, 0.95); g.fill(); }
      g.restore();
      g.fillStyle = rgba(C.ivory, 1); g.fillRect(CX - dw - 6, DOME.y - 54, dw * 2 + 12, 12); trim(1.5); g.strokeRect(CX - dw - 6, DOME.y - 54, dw * 2 + 12, 12);
      // finial + crescent
      g.strokeStyle = rgba(C.goldD, 1); g.lineWidth = 4; g.beginPath(); g.moveTo(CX, DOME.top + 2); g.lineTo(CX, DOME.top - 40); g.stroke();
      for (const yy of [DOME.top - 12, DOME.top - 26]) { g.beginPath(); g.arc(CX, yy, 6, 0, Math.PI * 2); g.fillStyle = rgba(C.gold, 1); g.fill(); }
      g.beginPath(); g.arc(CX, DOME.top - 58, 17, 0, Math.PI * 2); g.arc(CX + 8, DOME.top - 63, 14, 0, Math.PI * 2, true); g.fillStyle = rgba(C.gold, 1); g.fill("evenodd");
      // grand portal (iwan) over the central arch
      const px = CX, pw = 150, ph = 200;
      g.fillStyle = rgba(C.ivory, 1); g.fillRect(px - pw / 2 - 18, HOR - ph - 40, pw + 36, ph + 40);
      trim(2); g.strokeRect(px - pw / 2 - 18, HOR - ph - 40, pw + 36, ph + 40);
      pointedArch(g, px, HOR, pw, ph); const pg = g.createLinearGradient(0, HOR - ph, 0, HOR); pg.addColorStop(0, rgba(C.tealD, 1)); pg.addColorStop(1, rgba(C.teal, 0.9)); g.fillStyle = pg; g.fill();
      g.save(); pointedArch(g, px, HOR, pw, ph); g.clip(); // muqarnas hint
      g.strokeStyle = rgba(C.goldL, 0.7); g.lineWidth = 1.4;
      for (let r = 0; r < 4; r++) for (let k = -r; k <= r; k++) { g.beginPath(); g.arc(px + k * 22, HOR - ph + 26 + r * 20, 11, 0, Math.PI); g.stroke(); }
      starPoly(g, px, HOR - 70, 34, 8, 3); g.stroke();
      g.restore();
      // base plinth
      g.fillStyle = rgba(mix(C.stone, C.sand, 0.5), 1); g.fillRect(CX - 860, HOR - 10, 1720, 12);
    });
  }
  function buildLedge() { // zellige tile ledge in front of the pool
    const h = H - LEDGE;
    S.ledge = F.sprite(W, h, DPR, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, rgba(C.ivory, 1)); gr.addColorStop(1, rgba(C.cream, 1));
      g.fillStyle = gr; g.fillRect(0, 0, W, h);
      g.fillStyle = rgba(C.gold, 1); g.fillRect(0, 0, W, 5); g.fillStyle = rgba(C.goldD, 0.5); g.fillRect(0, 5, W, 2);
      const T = 64, y0 = 18;
      for (let x = -T / 2; x < W + T; x += T) {
        star(g, x, y0 + T / 2, T * 0.46, T * 0.25, 8, Math.PI / 8); g.fillStyle = rgba(C.teal, 0.9); g.fill();
        star(g, x, y0 + T / 2, T * 0.22, T * 0.11, 8); g.fillStyle = rgba(C.goldL, 1); g.fill();
        star(g, x + T / 2, y0 + T / 2, T * 0.18, T * 0.09, 4, Math.PI / 4); g.fillStyle = rgba(C.tealL, 0.9); g.fill();
      }
      g.fillStyle = rgba(C.gold, 0.8); g.fillRect(0, y0 + T + 4, W, 2);
    });
  }
  function buildSpark() {
    S.spark = F.sprite(64, 64, DPR, (g) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(255,250,220,1)"); gr.addColorStop(0.25, rgba(C.goldL, 0.8)); gr.addColorStop(1, rgba(C.goldL, 0));
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    });
  }

  // ---------- lyrics layout ----------
  const LAY = [];
  function buildLyrics() {
    const g = F.canvas(10, 10).getContext("2d");
    for (const l of LINES) {
      const ch = l.kind === "chorus", size = ch ? 82 : 76;
      const words = l.words.map((w) => {
        const kw = ch && KW.has(F.normWord(w.text));
        const sz = kw ? size * MV.keywordScale : size;
        g.font = SERIF(sz); return { ...w, kw, size: sz, w: g.measureText(w.text).width };
      });
      g.font = SERIF(size);
      const sp = g.measureText(" ").width;
      const rows = []; let row = { w: 0, ids: [] };
      words.forEach((wd, i) => {
        const add = row.ids.length ? sp + wd.w : wd.w;
        if (row.ids.length && row.w + add > 1240) { rows.push(row); row = { w: 0, ids: [] }; }
        row.ids.push(i); row.w += add;
      });
      rows.push(row);
      const LH = size * 1.16;
      rows.forEach((r, ri) => {
        let x = -r.w / 2;
        for (const i of r.ids) { words[i].x = x + words[i].w / 2; words[i].y = (ri - (rows.length - 1) / 2) * LH; x += words[i].w + sp; }
      });
      LAY.push({ words, h: rows.length * LH, size });
    }
  }
  function gapFade(i, t) {
    const L = LINES, hide = L[i].end + MV.hold;
    if (!L[i + 1] || L[i + 1].start - F.LEAD > hide) return 1 - sstep((t - hide + 0.6) / 0.6);
    return 1;
  }
  function lineState(i, t) { // active line at Y0, previous line above it, smaller and faded
    const L = LINES, lead = F.LEAD;
    const s1 = L[i + 1] ? L[i + 1].start - lead : Infinity, s2 = L[i + 2] ? L[i + 2].start - lead : Infinity;
    const p1 = t > s1 ? expoOut((t - s1) / 0.75) : 0, p2 = t > s2 ? easeOut((t - s2) / 0.6) : 0;
    const hNext = L[i + 1] ? LAY[i + 1].h : 0;
    const yPrev = Y0 - (LAY[i].h * 0.8 / 2 + hNext / 2 + 22);
    let y = lerp(Y0, yPrev, p1) - p2 * 60, sc = lerp(1, 0.8, p1), a = lerp(1, 0.42, p1) * (1 - p2);
    a *= gapFade(i, t);
    if (p1 > 0 && L[i + 1]) a *= gapFade(i + 1, t);
    return { y, sc, a };
  }

  // ---------- people (faceless) ----------
  // o: {type "m"|"f", col, lean, arm (0 down → 1 hand cupped at mouth), bow (head droop), face (±1), sway}
  function figure(x, y, s, o) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = rgba(C.ink, 0.12); ctx.beginPath(); ctx.ellipse(0, 2, 40, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(o.lean || 0);
    const col = o.col, cd = mix(col, [20, 30, 30], 0.32), face = o.face || 1;
    // feet
    ctx.fillStyle = rgba(mix(C.ink, col, 0.3), 1);
    ctx.beginPath(); ctx.ellipse(-12, -2, 11, 5, 0, 0, Math.PI * 2); ctx.ellipse(12, -2, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
    // robe (gradient, slight flare)
    const rg = ctx.createLinearGradient(-30, 0, 30, 0); rg.addColorStop(0, rgba(mix(col, [255, 255, 255], 0.12), 1)); rg.addColorStop(1, rgba(cd, 1));
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.moveTo(-31, -4); ctx.lineTo(-24, -98); ctx.quadraticCurveTo(-22, -116, 0, -118);
    ctx.quadraticCurveTo(22, -116, 24, -98); ctx.lineTo(31, -4); ctx.quadraticCurveTo(0, 2, -31, -4); ctx.fill();
    if (o.type === "m") { // sampin band (Malay men's sarong) + collar
      ctx.fillStyle = rgba(mix(col, C.gold, 0.55), 1); ctx.fillRect(-27, -62, 54, 16);
      ctx.strokeStyle = rgba(C.goldL, 0.8); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-27, -54); ctx.lineTo(27, -54); ctx.stroke();
    }
    // head (droops with bow)
    ctx.save(); ctx.translate(0, -118); ctx.rotate((o.bow || 0) * face * 0.5); ctx.translate(face * 3, -18 - (o.bow || 0) * -6);
    if (o.type === "f") { // tudung over head and shoulders, oval face
      ctx.fillStyle = rgba(cd, 1);
      ctx.beginPath(); ctx.moveTo(-30, 30); ctx.quadraticCurveTo(-30, -26, 0, -26); ctx.quadraticCurveTo(30, -26, 30, 30); ctx.quadraticCurveTo(0, 42, -30, 30); ctx.fill();
      ctx.beginPath(); ctx.ellipse(face * 3, 2, 11.5, 15, 0, 0, Math.PI * 2); ctx.fillStyle = rgba(C.skin, 1); ctx.fill();
    } else { // head + kopiah
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fillStyle = rgba(C.skin, 1); ctx.fill();
      ctx.fillStyle = rgba(mix(C.ink, col, 0.25), 1);
      ctx.beginPath(); ctx.moveTo(-16, -8); ctx.lineTo(16, -8); ctx.lineTo(14, -24); ctx.lineTo(-14, -24); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // arm: down at the side → hand cupped at the mouth (whisper) / reaching out (arm < 0)
    const sd = face, arm = o.arm || 0;
    let ex, ey, hx, hy;
    if (arm >= 0) { ex = lerp(sd * 30, sd * 36, arm); ey = lerp(-72, -100, arm); hx = lerp(sd * 28, sd * 20, arm); hy = lerp(-42, -132, arm); }
    else { const r = -arm; ex = lerp(sd * 30, sd * 46, r); ey = lerp(-72, -86, r); hx = lerp(sd * 28, sd * 74, r); hy = lerp(-42, -84, r); }
    ctx.strokeStyle = rgba(cd, 1); ctx.lineWidth = 10; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(sd * 18, -104); ctx.lineTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.fillStyle = rgba(C.skin, 1); ctx.beginPath(); ctx.arc(hx, hy, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function thornCloud(x, y, s, p, seed, t) { // dark gossip cloud with thorns + scribbles
    if (p <= 0.01) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(s * (0.6 + 0.4 * p), s * (0.6 + 0.4 * p)); ctx.globalAlpha *= p;
    ctx.beginPath();
    const n = 18;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, r = (i % 2 ? 58 : 82) + Math.sin(t * 3 + i + seed) * 4;
      const px = Math.cos(a) * r * 1.35, py = Math.sin(a) * r * 0.8;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    const gr = ctx.createRadialGradient(0, 0, 10, 0, 0, 110); gr.addColorStop(0, rgba(C.smoke, 0.92)); gr.addColorStop(1, rgba(mix(C.smoke, C.ink, 0.4), 0.85));
    ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = rgba(C.red, 0.85); ctx.lineWidth = 4; ctx.lineCap = "round";
    for (let r = 0; r < 2; r++) { // angry scribbles
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) { const px = -56 + i * 9.5, py = -10 + r * 22 + (i % 2 ? -9 : 9) * (0.6 + rnd(seed + r, i) * 0.6); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.stroke();
    }
    ctx.restore();
  }
  function heart(x, y, r, a) {
    ctx.save(); ctx.translate(x, y); ctx.globalAlpha *= a;
    const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 3); gl.addColorStop(0, rgba(C.goldL, 0.55)); gl.addColorStop(1, rgba(C.goldL, 0));
    ctx.fillStyle = gl; ctx.fillRect(-r * 3, -r * 3, r * 6, r * 6);
    ctx.beginPath(); ctx.moveTo(0, r * 0.9);
    ctx.bezierCurveTo(-r * 1.4, -r * 0.1, -r * 0.7, -r * 1.1, 0, -r * 0.45);
    ctx.bezierCurveTo(r * 0.7, -r * 1.1, r * 1.4, -r * 0.1, 0, r * 0.9);
    const hg = ctx.createLinearGradient(0, -r, 0, r); hg.addColorStop(0, rgba(C.goldL, 1)); hg.addColorStop(1, rgba(C.gold, 1));
    ctx.fillStyle = hg; ctx.fill(); ctx.strokeStyle = rgba(C.goldD, 0.9); ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  }
  function stamp(x, y, s, p, gone) { // red circle-slash + "JANGAN MENGUMPAT" banner
    if (p <= 0 || gone >= 1) return;
    const k = backOut(clamp(p, 0, 1), 2.4);
    ctx.save(); ctx.translate(x, y); ctx.scale(s * lerp(1.5, 1, k), s * lerp(1.5, 1, k)); ctx.globalAlpha *= clamp(p * 2, 0, 1) * (1 - gone);
    const R = 92;
    ctx.strokeStyle = rgba(C.red, 0.95); ctx.lineWidth = 14; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-R * 0.68, -R * 0.68); ctx.lineTo(R * 0.68, R * 0.68); ctx.stroke();
    // banner
    ctx.translate(0, R + 50); ctx.rotate(-0.04);
    ctx.font = CAPS(40); ctx.letterSpacing = "4px"; const tw = ctx.measureText("JANGAN MENGUMPAT").width;
    ctx.fillStyle = rgba(C.red, 0.95);
    ctx.beginPath(); ctx.moveTo(-tw / 2 - 34, -32); ctx.lineTo(tw / 2 + 34, -32); ctx.lineTo(tw / 2 + 18, 0); ctx.lineTo(tw / 2 + 34, 32); ctx.lineTo(-tw / 2 - 34, 32); ctx.lineTo(-tw / 2 - 18, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,250,240,1)"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("JANGAN MENGUMPAT", 2, 2);
    ctx.letterSpacing = "0px";
    ctx.restore();
  }
  // one 9 s act: A whispers to B about C → thorny cloud drifts to C (sad) → stamp → cloud breaks → peace
  const ACT = 9;
  function gossip(x, y, s, tau, alpha, seed, t, small) {
    if (alpha <= 0.01 || tau < 0 || tau > ACT) return;
    const fade = sstep(tau / 0.6) * (1 - sstep((tau - (ACT - 0.6)) / 0.6)) * alpha;
    if (fade <= 0.01) return;
    ctx.save(); ctx.globalAlpha = fade;
    const whisper = sstep((tau - 0.5) / 0.6) * (1 - sstep((tau - 4.6) / 0.6));
    const cloudP = sstep((tau - 1.0) / 1.2) * (1 - sstep((tau - 4.8) / 0.5));
    const drift = easeOut((tau - 1.4) / 2.4);
    const sad = sstep((tau - 2.2) / 0.8) * (1 - sstep((tau - 6.0) / 0.8));
    const peace = sstep((tau - 5.4) / 0.9);
    const cols = [C.fig[seed % 5], C.fig[(seed + 2) % 5], C.fig[(seed + 4) % 5]];
    const types = seed % 2 ? ["m", "m", "f"] : ["f", "f", "m"];
    const ax = x - 150 * s, bx = x - 70 * s, cx = x + 170 * s - peace * 50 * s;
    figure(ax + peace * 30 * s, y, s, { type: types[0], col: cols[0], lean: 0.14 * whisper, arm: whisper - peace * 0.8, face: 1 });
    figure(bx + peace * 30 * s, y, s, { type: types[1], col: cols[1], lean: -0.04 * whisper, arm: 0, face: 1 });
    figure(cx, y, s * 0.98, { type: types[2], col: cols[2], bow: 0.5 * sad, face: -1, lean: 0.04 * sad, arm: -peace * 0.7 });
    // tear on C while sad
    if (sad > 0.2) {
      const ty = y - 128 * s + ((tau * 40) % 30) * s;
      ctx.fillStyle = rgba(C.tealL, 0.9 * sad); ctx.beginPath(); ctx.ellipse(cx - 10 * s, ty, 3.5 * s, 5.5 * s, 0, 0, Math.PI * 2); ctx.fill();
    }
    // thorny cloud from the whisperers' heads toward C
    const clx = lerp(x - 110 * s, cx - 10 * s, drift), cly = y - 360 * s - Math.sin(drift * Math.PI) * 30 * s;
    const burst = sstep((tau - 4.5) / 0.5);
    if (burst < 1) { ctx.save(); ctx.globalAlpha *= 1 - burst; thornCloud(clx, cly, s * (small ? 0.75 : 1), cloudP, seed, t); ctx.restore(); }
    if (burst > 0 && burst < 1) for (let k = 0; k < 12; k++) { // fragments
      const a = (k / 12) * Math.PI * 2 + rnd(seed, k), d = burst * 140 * s;
      ctx.fillStyle = rgba(k % 3 ? C.smoke : C.red, 0.7 * (1 - burst));
      ctx.beginPath(); ctx.arc(clx + Math.cos(a) * d, cly + Math.sin(a) * d * 0.7, 9 * s * (1 - burst), 0, Math.PI * 2); ctx.fill();
    }
    stamp(clx, cly, s * (small ? 0.62 : 0.9), (tau - 3.5) / 0.55, sstep((tau - 5.2) / 0.5));
    // peace: gold heart between them, sparkles
    if (peace > 0) {
      const hx = (bx + cx) / 2 + 10 * s, hy = y - 270 * s - peace * 20 * s;
      heart(hx, hy, Math.max(0.5, 34 * s * backOut(peace)), peace * (1 - sstep((tau - 8.3) / 0.6)));
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 + tau, d = 70 * s + peace * 40 * s;
        const z = 10 * s + rnd(seed, k) * 14 * s;
        ctx.globalAlpha = fade * peace * (0.4 + 0.6 * Math.abs(Math.sin(tau * 3 + k)));
        ctx.drawImage(S.spark, hx + Math.cos(a) * d - z / 2, hy + Math.sin(a) * d * 0.6 - z / 2, z, z);
      }
    }
    ctx.restore();
  }

  // ---------- captions / title (decorations, not lyrics) ----------
  const CAPTIONS = [
    { ar: "وَلَا يَغْتَب بَّعْضُكُم بَعْضًا", ms: "« Dan janganlah sebahagian kamu mengumpat sebahagian yang lain »", ref: "Al-Hujurat : 12" },
    { ar: "وَلَا تَمْشِ فِي الْأَرْضِ مَرَحًا", ms: "« Dan janganlah engkau berjalan di muka bumi dengan angkuh »", ref: "Luqman : 18" },
  ];
  function caption(cp, y, a) {
    if (a <= 0.01) return;
    ctx.save(); ctx.globalAlpha = a; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(255,255,255,0.95)"; ctx.shadowBlur = 18;
    ctx.direction = "rtl"; ctx.font = ARAB(78); ctx.fillStyle = rgba(C.goldD, 1);
    ctx.fillText(cp.ar, CX, y); ctx.direction = "ltr";
    ctx.font = SERIF(36, true); ctx.fillStyle = rgba(C.ink, 0.92); ctx.fillText(cp.ms, CX, y + 84);
    ctx.font = CAPS(24); ctx.letterSpacing = "6px"; ctx.fillStyle = rgba(C.teal, 0.95); ctx.fillText(cp.ref.toUpperCase(), CX, y + 128);
    ctx.restore();
  }
  function titleCard(t, t0, t1) {
    const a = sstep((t - t0) / 1.2) * (1 - sstep((t - t1 + 1) / 1));
    if (a <= 0.01) return;
    const p = expoOut((t - t0) / 2.2);
    ctx.save(); ctx.globalAlpha = a; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.translate(CX, Y0 - 20); ctx.scale(lerp(0.9, 1, p), lerp(0.9, 1, p));
    ctx.direction = "rtl"; ctx.font = ARAB(160);
    const gg = ctx.createLinearGradient(0, -90, 0, 90); gg.addColorStop(0, rgba(C.goldL, 1)); gg.addColorStop(1, rgba(C.goldD, 1));
    ctx.fillStyle = gg; ctx.shadowColor = "rgba(255,255,255,0.9)"; ctx.shadowBlur = 26;
    ctx.fillText("لَا تَكَبُّر", 0, -30); ctx.direction = "ltr";
    ctx.font = CAPS(66); ctx.letterSpacing = "22px"; ctx.fillStyle = rgba(C.ink, 1);
    ctx.fillText((MV.title || "").toUpperCase(), 11, 118);
    ctx.letterSpacing = "0px"; ctx.shadowBlur = 0;
    const lw = 330 * sstep((t - t0 - 0.6) / 1.2);
    ctx.strokeStyle = rgba(C.gold, 1); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-lw, 176); ctx.lineTo(-40, 176); ctx.moveTo(40, 176); ctx.lineTo(lw, 176); ctx.stroke();
    star(ctx, 0, 176, 18, 8, 8, Math.PI / 8); ctx.fillStyle = rgba(C.gold, 1); ctx.fill();
    ctx.restore();
  }

  // ---------- frame layers (static camera: everything drawn in screen space) ----------
  function drawSky(t) {
    const g = ctx.createLinearGradient(0, 0, 0, HOR);
    g.addColorStop(0, rgba(C.sky0, 1)); g.addColorStop(0.35, rgba(C.sky1, 1)); g.addColorStop(0.75, rgba(C.sky2, 1)); g.addColorStop(1, rgba(C.sky3, 1));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, HOR);
    const sun = ctx.createRadialGradient(CX, DOME.top, 0, CX, DOME.top, 760); // soft morning glow behind the dome
    sun.addColorStop(0, `rgba(255,250,232,${0.9 + F.bassAt(t) * 0.1})`); sun.addColorStop(0.45, "rgba(255,240,205,0.35)"); sun.addColorStop(1, "rgba(255,240,205,0)");
    ctx.fillStyle = sun; ctx.fillRect(0, 0, W, HOR);
  }
  function drawMandala(t, ch) {
    const sp = F.specRow(t), bass = F.bassAt(t);
    ctx.save(); ctx.translate(CX, DOME.top + 40);
    ctx.save(); ctx.rotate(t * (0.02 + ch * 0.03)); ctx.globalAlpha = 0.55;
    const m = S.mandala; ctx.drawImage(m, -m.lw / 2, -m.lh / 2, m.lw, m.lh); ctx.restore();
    // FFT petals around the halo
    const n = 72, r0 = 490;
    ctx.rotate(-t * 0.015); ctx.lineCap = "round";
    for (let i = 0; i < n; i++) {
      const b = i < n / 2 ? i : n - 1 - i, v = sp[Math.floor(b * F.NB / (n / 2))] || 0;
      const a = (i / n) * Math.PI * 2, len = 8 + v * (46 + ch * 30);
      ctx.strokeStyle = rgba(i % 2 ? C.gold : C.ivory, 0.55 + bass * 0.2); ctx.lineWidth = i % 2 ? 2.5 : 3.5;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * (r0 + len), Math.sin(a) * (r0 + len)); ctx.stroke();
    }
    ctx.restore();
  }
  const CLOUDS = [[0, 140, 7, 1.1, 0], [1, 230, 11, 0.9, 1], [2, 90, 5, 1.3, 2], [0, 330, 9, 0.8, 3], [1, 60, 14, 1.0, 4], [2, 260, 6, 1.15, 5]];
  function drawClouds(t) {
    CLOUDS.forEach(([k, y, v, s, i]) => {
      const span = W + 900, x = ((rnd(i, 7) * span + t * v) % span) - 640 * s;
      ctx.globalAlpha = 0.75; ctx.drawImage(S.cloud[k], x, y - 130 * s, 640 * s, 260 * s);
    });
    ctx.globalAlpha = 1;
  }
  function drawBirds(t, ch) { // a flock crosses every ~16 s (more often in the chorus)
    const per = 16, n = Math.floor(t / per);
    for (let f = n - 1; f <= n; f++) {
      const u = (t - f * per) / 14; if (u < 0 || u > 1) continue;
      const dir = rnd(f, 3) > 0.5 ? 1 : -1, y0 = 120 + rnd(f, 4) * 140;
      const x0 = dir > 0 ? lerp(-200, W + 200, u) : lerp(W + 200, -200, u);
      for (let b = 0; b < 7; b++) {
        const row = Math.ceil(b / 2), side = b % 2 ? 1 : -1;
        const bx = x0 - dir * row * 46, by = y0 + (b ? side * row * 26 : 0) + Math.sin(t * 1.3 + b) * 6;
        const flap = Math.sin(t * (7 + b * 0.4) + b * 1.3), s = 1 - row * 0.08;
        ctx.strokeStyle = rgba(C.ink, 0.6); ctx.lineWidth = 3 * s; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.beginPath(); ctx.moveTo(bx - 18 * s, by - flap * 10 * s); ctx.quadraticCurveTo(bx - 8 * s, by - 6 * s, bx, by); ctx.quadraticCurveTo(bx + 8 * s, by - 6 * s, bx + 18 * s, by - flap * 10 * s); ctx.stroke();
      }
    }
  }
  function palm(x, base, h, lean, t, seed, flip) {
    ctx.save(); ctx.translate(x, base); ctx.scale(flip ? -1 : 1, 1);
    const sway = Math.sin(t * 0.8 + seed) * 0.025 + Math.sin(t * 1.9 + seed) * 0.01;
    const tx = lean * h + sway * h, ty = -h, cx1 = lean * h * 0.2;
    // trunk: tapered, gently curved, with ring marks
    const P = (u) => { const v = 1 - u; return [2 * v * u * cx1 + u * u * tx, ty * u]; };
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) { const u = i / 20, [px, py] = P(u); ctx.lineTo(px - lerp(17, 9, u), py); }
    for (let i = 20; i >= 0; i--) { const u = i / 20, [px, py] = P(u); ctx.lineTo(px + lerp(17, 9, u), py); }
    ctx.closePath();
    const tg = ctx.createLinearGradient(-18, 0, 18, 0); tg.addColorStop(0, rgba(mix(C.trunk, C.goldD, 0.45), 1)); tg.addColorStop(0.45, rgba(mix(C.trunk, C.sand, 0.35), 1)); tg.addColorStop(1, rgba(mix(C.trunk, C.goldD, 0.6), 1));
    ctx.fillStyle = tg; ctx.fill();
    ctx.strokeStyle = rgba(C.goldD, 0.45); ctx.lineWidth = 2;
    for (let i = 1; i < 30; i++) { const u = i / 30, [px, py] = P(u), w = lerp(17, 9, u); ctx.beginPath(); ctx.moveTo(px - w, py); ctx.quadraticCurveTo(px, py + 6, px + w, py); ctx.stroke(); }
    // fronds: feather-shaped leaves fanning out and drooping
    const fr = [];
    for (let k = 0; k < 13; k++) {
      const a0 = -Math.PI / 2 + (k - 6) * 0.27 + Math.sin(t * 1.1 + k * 0.7 + seed) * 0.04, L = 190 + rnd(seed, k) * 60;
      const droop = 0.35 + 0.5 * Math.abs(k - 6) / 6;
      fr.push([a0, L, droop, k]);
    }
    fr.sort((p, q) => Math.abs(q[3] - 6) - Math.abs(p[3] - 6)); // outer (drooping) fronds behind
    for (const [a0, L, droop, k] of fr) {
      const ex = tx + Math.cos(a0) * L, ey = ty + Math.sin(a0) * L * 0.55 + L * droop;
      const mx = tx + Math.cos(a0) * L * 0.6, my = ty + Math.sin(a0) * L * 0.75 - 6;
      const Q = (u) => { const v = 1 - u; return [v * v * tx + 2 * v * u * mx + u * u * ex, v * v * ty + 2 * v * u * my + u * u * ey]; };
      const left = [], right = [];
      for (let i = 0; i <= 16; i++) {
        const u = i / 16, [qx, qy] = Q(u), [rx, ry] = Q(Math.min(1, u + 0.02));
        const dl = Math.hypot(rx - qx, ry - qy) || 1, nx = -(ry - qy) / dl, ny = (rx - qx) / dl;
        const w = 30 * Math.sin(Math.pow(u, 0.8) * Math.PI) * (i % 2 ? 0.75 : 1); // serrated edge
        left.push([qx + nx * w, qy + ny * w + w * 0.35]); right.push([qx - nx * w, qy - ny * w + w * 0.35]);
      }
      ctx.beginPath(); left.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
      ctx.closePath();
      const lg = ctx.createLinearGradient(tx, ty, ex, ey); lg.addColorStop(0, rgba(C.palmD, 1)); lg.addColorStop(1, rgba(mix(C.palm, C.tealL, 0.25), 1));
      ctx.fillStyle = lg; ctx.fill();
      ctx.strokeStyle = rgba(mix(C.palmD, C.ink, 0.3), 0.7); ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
      ctx.strokeStyle = rgba(C.palmD, 0.5); ctx.lineWidth = 1.4;
      for (let i = 2; i < 15; i++) { const [qx, qy] = Q(i / 16); ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(left[i][0], left[i][1]); ctx.moveTo(qx, qy); ctx.lineTo(right[i][0], right[i][1]); ctx.stroke(); }
    }
    // dates
    for (let d = 0; d < 9; d++) { ctx.fillStyle = rgba(d % 2 ? C.goldD : mix(C.goldD, C.red, 0.3), 1); ctx.beginPath(); ctx.ellipse(tx - 12 + (d % 3) * 11, ty + 16 + Math.floor(d / 3) * 10, 5, 6.5, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  function drawPool(t, ch) {
    const PH = LEDGE - HOR, m = S.mosque, k = m.width / m.lw;
    // water body
    const wg = ctx.createLinearGradient(0, HOR, 0, LEDGE);
    wg.addColorStop(0, rgba(mix(C.water, C.sky2, 0.35), 1)); wg.addColorStop(1, rgba(mix(C.water, C.teal, 0.35), 1));
    ctx.fillStyle = wg; ctx.fillRect(0, HOR, W, PH);
    // mirrored mosque with ripple (rows shifted sideways)
    ctx.save(); ctx.beginPath(); ctx.rect(0, HOR, W, PH); ctx.clip();
    for (let y = 0; y < PH; y += 3) {
      const off = Math.sin(y * 0.18 - t * 2.2) * (1.5 + y * 0.05) * (1 + F.bassAt(t) * 0.6);
      const sy = HOR - y - 3;
      ctx.globalAlpha = 0.42 * (1 - y / PH * 0.6);
      ctx.drawImage(m, 0, sy * k, m.width, 3 * k, off, HOR + y, W, 3);
    }
    ctx.restore(); ctx.globalAlpha = 1;
    // glints
    for (let i = 0; i < 40; i++) {
      const x = (rnd(i, 1) * W + t * 12 * (rnd(i, 2) - 0.5)) % W, y = HOR + 6 + rnd(i, 3) * (PH - 12);
      const a = Math.max(0, Math.sin(t * (1.5 + rnd(i, 4) * 2) + i)) * 0.6;
      ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.lineTo(x + 14, y); ctx.stroke();
    }
    drawFountains(t, ch);
  }
  // fountains: low bubbling in verses, dancing to kick/snare in the chorus
  const JETS = [-780, -520, -260, 0, 260, 520, 780];
  function drawFountains(t, ch) {
    const hp = F.hitPulse(t), bp = F.beatPulse(t, 5);
    JETS.forEach((dx, j) => {
      const x = CX + dx, base = HOR + 40;
      const wave = 0.5 + 0.5 * Math.sin(t * 2.4 + j * 0.9);
      const hgt = 14 + 10 * wave + ch * (90 + 170 * (j % 2 ? hp : bp) + 60 * wave);
      const g = ctx.createLinearGradient(0, base - hgt, 0, base);
      g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.25, "rgba(255,255,255,0.85)"); g.addColorStop(1, "rgba(220,240,245,0.5)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - 10, base); ctx.quadraticCurveTo(x - 4, base - hgt * 0.6, x, base - hgt); ctx.quadraticCurveTo(x + 4, base - hgt * 0.6, x + 10, base); ctx.closePath(); ctx.fill();
      for (let d = 0; d < 14; d++) { // spray droplets falling back
        const u = ((t * 0.9 + rnd(j, d)) % 1), side = d % 2 ? 1 : -1;
        const px = x + side * u * (18 + hgt * 0.18), py = base - hgt * (1 - u * u) * 0.95;
        ctx.fillStyle = `rgba(255,255,255,${0.75 * (1 - u)})`; ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = 1.5; // ring where it hits the water
      ctx.beginPath(); ctx.ellipse(x, base, 16 + wave * 8 + ch * 10, 4, 0, 0, Math.PI * 2); ctx.stroke();
    });
  }
  function drawDust(t) {
    for (let i = 0; i < 40; i++) {
      const sp = 10 + rnd(i, 1) * 18, x0 = rnd(i, 2) * (W + 200) - 100;
      const y = ((rnd(i, 3) * (H + 200) - t * sp) % (H + 200) + H + 200) % (H + 200) - 100;
      const x = x0 + Math.sin(t * 0.5 + i) * 30, s = 6 + rnd(i, 4) * 12;
      ctx.globalAlpha = (0.25 + 0.5 * Math.abs(Math.sin(t * (1 + rnd(i, 5) * 2) + i))) * 0.6;
      ctx.drawImage(S.spark, x - s / 2, y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  }
  function drawSection(t) {
    const si = bsearch(MV.sections, t + 0.5, (s) => s.start);
    if (si < 0 || !F.lyricVisible(t)) return;
    const name = MV.sections[si].name.toUpperCase();
    ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = CAPS(22); ctx.letterSpacing = "8px";
    const w = ctx.measureText(name).width;
    ctx.fillStyle = rgba(C.goldD, 0.95); ctx.fillText(name, CX + 4, 82);
    ctx.strokeStyle = rgba(C.gold, 0.8); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(CX - w / 2 - 110, 82); ctx.lineTo(CX - w / 2 - 24, 82); ctx.moveTo(CX + w / 2 + 24, 82); ctx.lineTo(CX + w / 2 + 110, 82); ctx.stroke();
    star(ctx, CX - w / 2 - 14, 82, 7, 3, 8); ctx.fillStyle = rgba(C.gold, 1); ctx.fill();
    star(ctx, CX + w / 2 + 14, 82, 7, 3, 8); ctx.fill();
    ctx.restore();
  }
  function drawLyrics(t, ch) {
    const a = F.activeIndex(t);
    if (a < 0) return;
    ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    for (let i = Math.max(0, a - 2); i <= a; i++) {
      const st = lineState(i, t);
      if (st.a <= 0.01) continue;
      const lay = LAY[i];
      ctx.save(); ctx.translate(CX, st.y); ctx.scale(st.sc, st.sc);
      lay.words.forEach((w, j) => {
        const p = (t - (w.start - 0.08)) / 0.45;
        if (p <= 0) return;
        const nextS = lay.words[j + 1] ? lay.words[j + 1].start : LINES[i].end;
        const singing = i === a && t >= w.start && t < Math.max(nextS, w.end) ? 1 : 0;
        const e = expoOut(p);
        let dy = (1 - e) * 20, sc = lerp(0.94, 1, e);
        if (w.kw) { sc = lerp(1.4, 1, backOut(clamp(p * 1.3, 0, 1), 2.2)) * (1 + 0.05 * F.downPulse(t, 7) * ch); dy = 0; }
        ctx.save(); ctx.translate(w.x, w.y + w.size * 0.33 + dy); ctx.scale(sc, sc); ctx.globalAlpha = clamp(p * 1.6, 0, 1) * st.a;
        ctx.font = SERIF(w.size);
        ctx.shadowColor = "rgba(255,255,255,0.95)"; ctx.shadowBlur = 20;
        if (w.kw) {
          const gg = ctx.createLinearGradient(0, -w.size * 0.8, 0, w.size * 0.1);
          gg.addColorStop(0, rgba(C.goldL, 1)); gg.addColorStop(1, rgba(C.goldD, 1));
          ctx.fillStyle = gg;
        } else ctx.fillStyle = rgba(singing ? mix(C.ink, C.teal, 0.6) : C.ink, 1);
        ctx.fillText(w.text, 0, 0);
        if (w.kw) { ctx.shadowBlur = 0; ctx.lineWidth = 1.2; ctx.strokeStyle = rgba(C.goldD, 0.9); ctx.strokeText(w.text, 0, 0); }
        ctx.shadowBlur = 0;
        if (singing) { // gold underline on the sung word
          const u = clamp((t - w.start) / Math.max(0.2, nextS - w.start), 0, 1), bw = w.w * lerp(0.3, 1, easeOut(u * 2));
          const bg = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
          bg.addColorStop(0, rgba(C.gold, 0)); bg.addColorStop(0.5, rgba(C.gold, 0.95)); bg.addColorStop(1, rgba(C.gold, 0));
          ctx.fillStyle = bg; ctx.fillRect(-bw / 2, w.size * 0.18, bw, 4);
        }
        ctx.restore();
      });
      ctx.restore();
    }
    ctx.restore();
  }
  // big act in instrumental gaps (with captions), small acts on the ledge corners during verses
  function drawGossip(t, ch) {
    for (let gi = 0; gi < MV.gaps.length; gi++) {
      const [a, b] = MV.gaps[gi];
      const intro = gi === 0 && a < 40, outro = b >= MV.duration - 0.1;
      const t0 = intro ? a + 8.2 : a + 1.2, cyc = ACT + 0.4;
      if (b - t0 < ACT || t < t0 - 0.2 || t > b) continue;
      const c = Math.floor((t - t0) / cyc), tau = t - t0 - c * cyc;
      if (t0 + c * cyc + ACT > b + 0.3) continue;
      gossip(CX + 10, 1040, 1.25, tau, 1, gi + c, t, false);
      caption(CAPTIONS[(gi + c) % 2], 200, sstep(tau / 0.8) * (1 - sstep((tau - (ACT - 0.6)) / 0.6)));
      if (outro) break;
    }
    const k = 1 - ch; // small act while verses / pre-chorus / bridge play (not in the chorus)
    if (k < 0.05 || !F.lyricVisible(t)) return;
    const per = 10, slot = Math.floor(t / per), tau = t - slot * per, side = slot % 2 ? 1 : -1;
    ctx.save(); ctx.globalAlpha = k;
    gossip(CX + side * 560, 1050, 0.62, tau, 1, slot, t, true);
    ctx.restore();
  }

  function draw(t) {
    const ch = F.chorusAmt(t);
    F.resetT();
    drawSky(t);
    drawMandala(t, ch);
    drawClouds(t);
    drawBirds(t, ch);
    ctx.drawImage(S.city, 0, 0, W, HOR + 10);
    ctx.drawImage(S.mosque, 0, 0, W, H);
    drawPool(t, ch);
    palm(130, LEDGE + 8, 470, 0.12, t, 1, false); palm(W - 130, LEDGE + 8, 500, 0.1, t, 2, true);
    ctx.drawImage(S.ledge, 0, LEDGE, W, H - LEDGE);
    drawSection(t);
    const g0 = MV.gaps[0];
    if (g0 && g0[0] < 40) titleCard(t, g0[0] + 0.6, Math.min(g0[1] - 0.4, g0[0] + 8.0));
    const gl = MV.gaps[MV.gaps.length - 1];
    if (gl && gl[1] >= MV.duration - 0.1 && gl[1] - gl[0] > 9) titleCard(t, gl[0] + 1.0, MV.duration - 0.3);
    drawGossip(t, ch);
    drawLyrics(t, ch);
    drawDust(t);
    if (LK.rim === true || typeof LK.rim === "number") F.rim(t, { colors: [C.gold, C.goldL, C.teal], blend: "source-over", level: LK.rim === true ? 0.85 : LK.rim, band: 110 });
    const v = ctx.createRadialGradient(CX, H / 2, H * 0.5, CX, H / 2, W * 0.75); // soft warm vignette
    v.addColorStop(0, "rgba(120,80,30,0)"); v.addColorStop(1, "rgba(110,70,30,0.16)");
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }

  async function build() { buildMandala(); buildClouds(); buildCity(); buildMosque(); buildLedge(); buildSpark(); buildLyrics(); }
  F.start({ build, draw });
})();
