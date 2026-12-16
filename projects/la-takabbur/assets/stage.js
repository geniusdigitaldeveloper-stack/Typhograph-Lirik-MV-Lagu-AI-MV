// Islamic look (bright): ivory sky, slowly turning 8-fold star pattern, a mosque skyline, a gold mihrab arch
// that frames the lyrics, hanging lanterns, a rosette driven by the real FFT, gold dust; lyrics in an
// elegant serif that appear word by word on the vocal onsets. Faceless silhouette figures act out
// "don't backbite" (gossip bubbles crossed out) in the side niches and, large, in the instrumentals,
// with Al-Hujurat 49:12 / Luqman 31:18 as captions. Chorus: golden god-rays, light lines, flash on the
// drop, star rings on each chorus line, camera shake on real kick/snare hits. Gold frame light all song.
(() => {
  "use strict";
  const F = window.HFC;
  const { MV, W, H, ctx, DPR, clamp, lerp, sstep, ease, easeOut, expoOut, backOut, rnd, rgba, mix, hex, bsearch, noise1 } = F;
  const LK = MV.look || {};
  const C = {
    ivory: hex("#fbf6ea"), cream: hex("#f5ead3"), sand: hex("#e8d4ac"), gold: hex("#c39235"), goldL: hex("#ebc76c"),
    goldD: hex("#8a6220"), emerald: hex("#1d6b56"), teal: hex("#1f8484"), tealL: hex("#7cc4bf"), ink: hex("#163533"),
    rose: hex("#c2566a"), red: hex("#c0392b"), white: [255, 255, 255],
    fig: [hex("#2f7d72"), hex("#b9727e"), hex("#5c6f99"), hex("#9a7a44")],
  };
  const SERIF = (s, it) => `${it ? "italic 600" : "700"} ${s}px "Cormorant Garamond", Georgia, serif`;
  const CAPS = (s) => `400 ${s}px "Marcellus", Georgia, serif`;
  const ARAB = (s, w = 700) => `${w} ${s}px "Amiri", "Noto Naskh Arabic", serif`;
  const CX = W / 2, Y0 = 640; // lyric centre (inside the arch)
  const ARCH = { a: 700, spring: 470, apex: 70, bottom: H + 60 };
  const AM = 260; // arch sprite margin
  const KW = new Set(MV.keywords);
  const LINES = F.LINES;

  // ---------- geometry helpers ----------
  function star(g, x, y, R, r, n, rot = 0) { // n-point star polygon path
    g.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = rot + (i * Math.PI) / n, rr = i % 2 ? r : R;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.closePath();
  }
  function starPoly(g, x, y, R, n, k, rot = 0) { // {n/k} star polygon (interlaced look)
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = rot + ((i * k) % n) * (Math.PI * 2) / n;
      const px = x + Math.cos(a) * R, py = y + Math.sin(a) * R;
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
  }
  function archPath(g, off = 0, a = ARCH.a, top = ARCH.apex, keep = false) {
    const s = ARCH.spring, A = a - off, ap = top + off * 1.25, b = ARCH.bottom;
    if (!keep) g.beginPath();
    g.moveTo(CX - A, b); g.lineTo(CX - A, s);
    g.bezierCurveTo(CX - A, s - (s - ap) * 0.78, CX - A * 0.16, ap + 110, CX, ap);
    g.bezierCurveTo(CX + A * 0.16, ap + 110, CX + A, s - (s - ap) * 0.78, CX + A, s);
    g.lineTo(CX + A, b);
  }
  function archPoints(off, step) { // points along the arch curve (left column top → apex → right column top)
    const s = ARCH.spring, A = ARCH.a - off, ap = ARCH.apex + off * 1.25, pts = [];
    const bz = (p0, p1, p2, p3, u) => { const v = 1 - u; return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3; };
    const segs = [[[CX - A, s], [CX - A, s - (s - ap) * 0.78], [CX - A * 0.16, ap + 110], [CX, ap]],
      [[CX, ap], [CX + A * 0.16, ap + 110], [CX + A, s - (s - ap) * 0.78], [CX + A, s]]];
    let acc = 0, last = null;
    for (const sg of segs) for (let i = 0; i <= 400; i++) {
      const u = i / 400, x = bz(sg[0][0], sg[1][0], sg[2][0], sg[3][0], u), y = bz(sg[0][1], sg[1][1], sg[2][1], sg[3][1], u);
      if (last) acc += Math.hypot(x - last[0], y - last[1]);
      if (!last || acc >= step) { pts.push([x, y]); acc = 0; }
      last = [x, y];
    }
    return pts;
  }

  // ---------- sprites (built once) ----------
  const S = {};
  function buildPattern() { // 8-fold star-and-cross pattern, gold lines + faint teal stars
    const PW = 2700, T = 150, k = DPR * 0.7;
    S.pattern = F.sprite(PW, PW, k, (g) => {
      g.lineJoin = "round";
      for (let j = -1; j * T < PW + T; j++) for (let i = -1; i * T < PW + T; i++) {
        const x = i * T, y = j * T;
        star(g, x, y, T * 0.5, T * 0.27, 8, Math.PI / 8);
        g.fillStyle = (i + j) % 2 ? rgba(C.teal, 0.05) : rgba(C.goldL, 0.07); g.fill();
        g.strokeStyle = rgba(C.gold, 0.55); g.lineWidth = 2.2; g.stroke();
        starPoly(g, x, y, T * 0.5, 8, 3, Math.PI / 8);
        g.strokeStyle = rgba(C.goldD, 0.28); g.lineWidth = 1.2; g.stroke();
        // cross between the stars
        star(g, x + T / 2, y + T / 2, T * 0.2, T * 0.1, 4, Math.PI / 4);
        g.strokeStyle = rgba(C.teal, 0.35); g.lineWidth = 1.6; g.stroke();
      }
    });
  }
  function buildSkyline() {
    const SW = W * 1.5;
    const draw = (g, hgt, col, seed) => {
      g.fillStyle = col;
      g.beginPath(); g.moveTo(0, hgt);
      let x = 0, i = 0;
      while (x < SW) {
        const kind = rnd(i, seed) ;
        const w = 140 + rnd(i, seed + 1) * 220;
        if (kind < 0.45) { // dome on a drum
          const dh = 60 + rnd(i, seed + 2) * 90, base = hgt - 40 - rnd(i, seed + 3) * 60;
          g.lineTo(x, base); g.lineTo(x + w * 0.12, base);
          g.bezierCurveTo(x + w * 0.1, base - dh * 0.9, x + w * 0.42, base - dh * 1.05, x + w * 0.5, base - dh * 1.25);
          g.bezierCurveTo(x + w * 0.58, base - dh * 1.05, x + w * 0.9, base - dh * 0.9, x + w * 0.88, base);
          g.lineTo(x + w, base);
        } else if (kind < 0.7) { // minaret
          const mh = 180 + rnd(i, seed + 4) * 200, mw = 26 + rnd(i, seed + 5) * 14, base = hgt - 30;
          g.lineTo(x, base); g.lineTo(x + w * 0.5 - mw / 2, base); g.lineTo(x + w * 0.5 - mw / 2, base - mh);
          g.lineTo(x + w * 0.5 - mw * 0.9, base - mh); g.lineTo(x + w * 0.5 - mw * 0.9, base - mh - 10);
          g.lineTo(x + w * 0.5 - mw * 0.45, base - mh - 10); g.lineTo(x + w * 0.5, base - mh - 70);
          g.lineTo(x + w * 0.5 + mw * 0.45, base - mh - 10); g.lineTo(x + w * 0.5 + mw * 0.9, base - mh - 10);
          g.lineTo(x + w * 0.5 + mw * 0.9, base - mh); g.lineTo(x + w * 0.5 + mw / 2, base - mh);
          g.lineTo(x + w * 0.5 + mw / 2, base); g.lineTo(x + w, base);
        } else { // flat roof with small arches
          const base = hgt - 50 - rnd(i, seed + 6) * 50;
          g.lineTo(x, base); g.lineTo(x + w, base);
        }
        x += w; i++;
      }
      g.lineTo(SW, hgt); g.lineTo(SW, hgt + 400); g.lineTo(0, hgt + 400); g.closePath(); g.fill();
    };
    S.skyFar = F.sprite(SW, 520, DPR * 0.6, (g) => draw(g, 460, rgba(C.sand, 0.55), 11));
    S.skyNear = F.sprite(SW, 520, DPR * 0.6, (g) => draw(g, 500, rgba(mix(C.sand, C.gold, 0.35), 0.45), 23));
  }
  function arabesque(g, x, y, sc, flip) { // spiral vine with leaves in a spandrel
    g.save(); g.translate(x, y); g.scale(flip ? -sc : sc, sc);
    g.strokeStyle = rgba(C.gold, 0.85); g.lineWidth = 3; g.lineCap = "round";
    const spiral = (cx, cy, r0, turns, dir) => {
      g.beginPath();
      for (let i = 0; i <= 120; i++) {
        const u = i / 120, a = dir * u * turns * Math.PI * 2, r = r0 * (1 - u * 0.85);
        const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
        i ? g.lineTo(px, py) : g.moveTo(px, py);
        if (i % 20 === 10) { // leaf
          g.save(); g.translate(px, py); g.rotate(a + dir * 1.2);
          g.fillStyle = rgba(i % 40 === 10 ? C.teal : C.gold, 0.7);
          g.beginPath(); g.ellipse(0, -10, 5, 12, 0, 0, Math.PI * 2); g.fill(); g.restore();
        }
      }
      g.stroke();
    };
    spiral(0, 0, 90, 1.6, 1); spiral(150, 60, 60, 1.4, -1); spiral(60, 150, 50, 1.3, 1);
    g.fillStyle = rgba(C.goldL, 0.9); star(g, 0, 0, 16, 7, 8); g.fill();
    g.restore();
  }
  function buildArch() {
    const k = DPR * 1.3;
    S.arch = F.sprite(W + 2 * AM, H + AM, k, (g) => {
      g.translate(AM, AM * 0.5);
      // frosted inside so the lyrics read over the pattern
      archPath(g, 46); g.closePath();
      const fr = g.createLinearGradient(0, ARCH.apex, 0, H);
      fr.addColorStop(0, "rgba(255,251,241,0.86)"); fr.addColorStop(0.55, "rgba(255,249,236,0.8)"); fr.addColorStop(1, "rgba(250,239,214,0.86)");
      g.fillStyle = fr; g.fill();
      // band between the outer and inner lines: teal with gold stars
      g.save(); archPath(g, 0); g.closePath(); archPath(g, 40, ARCH.a, ARCH.apex, true); g.closePath(); g.fillStyle = rgba(C.teal, 0.16); g.fill("evenodd"); g.restore();
      g.lineJoin = "round";
      archPath(g, 0); g.strokeStyle = rgba(C.goldD, 0.95); g.lineWidth = 7; g.stroke();
      archPath(g, 0); g.strokeStyle = rgba(C.goldL, 0.9); g.lineWidth = 2.5; g.stroke();
      archPath(g, 40); g.strokeStyle = rgba(C.gold, 0.95); g.lineWidth = 3; g.stroke();
      archPath(g, 52); g.strokeStyle = rgba(C.gold, 0.55); g.lineWidth = 1.5; g.stroke();
      for (const [x, y] of archPoints(20, 46)) { star(g, x, y, 10, 4.5, 8); g.fillStyle = rgba(C.goldD, 0.9); g.fill(); }
      // scalloped (muqarnas-like) inner edge under the apex
      const pts = archPoints(60, 38);
      pts.forEach(([x, y], i) => {
        if (y > ARCH.spring - 40) return;
        g.beginPath(); g.arc(x, y + 6, 13, 0, Math.PI); g.strokeStyle = rgba(C.gold, 0.6); g.lineWidth = 1.6; g.stroke();
      });
      // columns
      for (const sx of [-1, 1]) {
        const x = CX + sx * ARCH.a;
        const cg = g.createLinearGradient(x - 26, 0, x + 26, 0);
        cg.addColorStop(0, rgba(C.goldD, 1)); cg.addColorStop(0.45, rgba(C.goldL, 1)); cg.addColorStop(1, rgba(C.goldD, 1));
        g.fillStyle = cg; g.fillRect(x - 20, ARCH.spring, 40, H - ARCH.spring);
        g.fillRect(x - 34, ARCH.spring - 6, 68, 20); g.fillRect(x - 30, ARCH.spring + 14, 60, 8);
        g.fillStyle = rgba(C.teal, 0.8);
        for (let y = ARCH.spring + 60; y < H; y += 90) { star(g, x, y, 11, 5, 8); g.fill(); }
      }
      // keystone medallion
      g.save(); g.translate(CX, ARCH.apex + 4);
      star(g, 0, 0, 40, 26, 16); g.fillStyle = rgba(C.goldL, 1); g.fill(); g.strokeStyle = rgba(C.goldD, 1); g.lineWidth = 2; g.stroke();
      star(g, 0, 0, 22, 11, 8, Math.PI / 8); g.fillStyle = rgba(C.teal, 1); g.fill();
      g.restore();
      // spandrel arabesques
      arabesque(g, 120, 120, 1.15, false); arabesque(g, W - 120, 120, 1.15, true);
      // floor frieze
      const fy = H - 64;
      g.fillStyle = rgba(C.teal, 0.85); g.fillRect(-AM, fy, W + 2 * AM, 80 + AM);
      g.fillStyle = rgba(C.goldL, 1); g.fillRect(-AM, fy, W + 2 * AM, 4); g.fillRect(-AM, fy + 14, W + 2 * AM, 1.5);
      for (let x = 30 - AM; x < W + AM; x += 60) { star(g, x, fy + 40, 15, 7, 8, Math.PI / 8); g.fillStyle = rgba(C.goldL, 0.95); g.fill(); }
    });
  }
  function buildLantern() {
    const k = DPR * 1.4;
    S.lantern = F.sprite(120, 260, k, (g) => {
      const x = 60;
      g.strokeStyle = rgba(C.goldD, 1); g.fillStyle = rgba(C.gold, 1); g.lineWidth = 2;
      // cap
      g.beginPath(); g.arc(x, 14, 8, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(x - 10, 26); g.lineTo(x + 10, 26); g.lineTo(x + 34, 64); g.lineTo(x - 34, 64); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(x, 22); g.lineTo(x, 30); g.stroke();
      // body with glowing panels
      const bodyTop = 64, bodyBot = 180;
      const glow = g.createLinearGradient(0, bodyTop, 0, bodyBot);
      glow.addColorStop(0, "rgba(255,236,170,1)"); glow.addColorStop(1, "rgba(255,196,96,1)");
      g.fillStyle = glow;
      g.beginPath(); g.moveTo(x - 34, bodyTop); g.lineTo(x + 34, bodyTop); g.lineTo(x + 26, bodyBot); g.lineTo(x - 26, bodyBot); g.closePath(); g.fill();
      g.strokeStyle = rgba(C.goldD, 1); g.lineWidth = 3; g.stroke();
      // lattice
      g.lineWidth = 1.6; g.strokeStyle = rgba(C.goldD, 0.9);
      for (const px of [-17, 0, 17]) { g.beginPath(); g.moveTo(x + px * 1.0, bodyTop); g.lineTo(x + px * 0.78, bodyBot); g.stroke(); }
      for (let y = bodyTop + 20; y < bodyBot; y += 30) {
        const u = (y - bodyTop) / (bodyBot - bodyTop), hw = lerp(34, 26, u);
        star(g, x, y + 6, 9, 4, 8); g.stroke();
        g.beginPath(); g.moveTo(x - hw, y + 20); g.lineTo(x + hw, y + 20); g.stroke();
      }
      // base + finial
      g.fillStyle = rgba(C.gold, 1);
      g.beginPath(); g.moveTo(x - 28, bodyBot); g.lineTo(x + 28, bodyBot); g.lineTo(x + 12, bodyBot + 22); g.lineTo(x - 12, bodyBot + 22); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(x - 6, bodyBot + 22); g.lineTo(x + 6, bodyBot + 22); g.lineTo(x, bodyBot + 66); g.closePath(); g.fill();
    });
    S.spark = F.sprite(64, 64, DPR, (g) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(255,250,220,1)"); gr.addColorStop(0.25, rgba(C.goldL, 0.8)); gr.addColorStop(1, rgba(C.goldL, 0));
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      star(g, 32, 32, 30, 4, 4); g.fillStyle = "rgba(255,248,215,0.9)"; g.fill();
    });
  }

  // ---------- lyrics layout ----------
  const LAY = [];
  function buildLyrics() {
    const g = F.canvas(10, 10).getContext("2d");
    for (const l of LINES) {
      const ch = l.kind === "chorus", size = ch ? 84 : 78;
      const words = l.words.map((w) => {
        const kw = ch && KW.has(F.normWord(w.text));
        const sz = kw ? size * MV.keywordScale : size;
        g.font = SERIF(sz); return { ...w, kw, size: sz, w: g.measureText(w.text).width };
      });
      g.font = SERIF(size);
      const sp = g.measureText(" ").width;
      // wrap with each word's own width
      const rows = []; let row = { w: 0, ids: [] };
      words.forEach((wd, i) => {
        const add = row.ids.length ? sp + wd.w : wd.w;
        if (row.ids.length && row.w + add > 1180) { rows.push(row); row = { w: 0, ids: [] }; }
        row.ids.push(i); row.w += add;
      });
      rows.push(row);
      const LH = size * 1.18;
      rows.forEach((r, ri) => {
        let x = -r.w / 2;
        for (const i of r.ids) { words[i].x = x + words[i].w / 2; words[i].y = (ri - (rows.length - 1) / 2) * LH; x += words[i].w + sp; }
      });
      LAY.push({ words, h: rows.length * LH, size });
    }
  }
  function gapFade(i, t) { // a line followed by a long gap fades out MV.hold s after it ends
    const L = LINES, hide = L[i].end + MV.hold;
    if (!L[i + 1] || L[i + 1].start - F.LEAD > hide) return 1 - sstep((t - hide + 0.6) / 0.6);
    return 1;
  }
  // line i: y centre, scale, alpha at t (active slot → previous slot → gone)
  function lineState(i, t) {
    const L = LINES, lead = F.LEAD;
    const s1 = L[i + 1] ? L[i + 1].start - lead : Infinity, s2 = L[i + 2] ? L[i + 2].start - lead : Infinity;
    const p1 = t > s1 ? expoOut((t - s1) / 0.75) : 0, p2 = t > s2 ? easeOut((t - s2) / 0.6) : 0;
    const hNext = L[i + 1] ? LAY[i + 1].h : 0;
    const yPrev = Y0 - (LAY[i].h * 0.8 / 2 + hNext / 2 + 26);
    let y = lerp(Y0, yPrev, p1) - p2 * 70, sc = lerp(1, 0.8, p1), a = lerp(1, 0.42, p1) * (1 - p2);
    a *= gapFade(i, t);
    if (p1 > 0 && L[i + 1]) a *= gapFade(i + 1, t); // the line after it faded out: go too
    return { y, sc, a };
  }

  // ---------- camera ----------
  let camX, camY, camZ, camR;
  function buildCamera() {
    const kx = [{ t: 0, v: CX, d: 1 }], ky = [{ t: 0, v: H / 2, d: 1 }], kz = [{ t: 0, v: 0.97, d: 1 }], kr = [{ t: 0, v: 0, d: 1 }];
    const VZ = [1.04, 1.12, 1.0, 1.15], CZ = [1.1, 1.18, 1.06, 1.22], RR = [0, -0.012, 0.01, -0.007];
    let vi = 0, ci = 0;
    LINES.forEach((l, i) => {
      const ch = l.kind === "chorus", n = ch ? ci++ : vi++;
      kz.push({ t: l.start - 0.5, v: (ch ? CZ : VZ)[n % 4], d: 1.1 });
      kr.push({ t: l.start - 0.5, v: RR[(n + i) % 4] * (ch ? 1.4 : 1), d: 1.2 });
      for (const w of LAY[i].words) {
        kx.push({ t: w.start - 0.12, v: CX + w.x * 0.38, d: 0.6 });
        ky.push({ t: w.start - 0.12, v: H / 2 + (Y0 - H / 2) * 0.6 + w.y * 0.4, d: 0.6 });
      }
      const next = LINES[i + 1];
      if (!next || next.start - l.end > 1.6) { kz.push({ t: l.end + 0.2, v: (ch ? CZ : VZ)[n % 4] - 0.07, d: 1.2 }); kx.push({ t: l.end + 0.2, v: CX, d: 1.4 }); }
    });
    for (const [a, b] of MV.gaps) { // wide, slow drift in instrumentals
      if (b - a < 4) continue;
      kz.push({ t: a + 1.5, v: 0.96, d: 2.5 }); ky.push({ t: a + 1.5, v: H / 2, d: 2.5 });
      for (let t = a + 2; t < b - 2; t += 5) kx.push({ t, v: CX + Math.sin(t * 0.7) * 70, d: 4.5 });
    }
    camX = F.track(kx); camY = F.track(ky); camZ = F.track(kz); camR = F.track(kr);
  }
  let WSTART = [];
  function cam(t) {
    const ch = F.chorusAmt(t), sh = F.shake(t, ch);
    const ws = WSTART[bsearch(WSTART, t, (x) => x)] ?? -9;
    const bump = 0.016 * Math.exp(-Math.max(0, t - ws) * 6) * (t >= ws ? 1 : 0);
    const punch = 0.03 * F.downPulse(t, 8) * ch;
    return {
      x: camX(t) + noise1(t * 0.7, 1) * 7 + sh.x, y: camY(t) + noise1(t * 0.7, 2) * 5 + sh.y,
      z: camZ(t) * (1 + bump + punch), r: camR(t) + noise1(t * 0.45, 3) * 0.004 + sh.r,
    };
  }
  function applyCam(c, depth) { // parallax: depth 0 = fixed, 1 = world
    const z = 1 + (c.z - 1) * depth, r = c.r * depth;
    const cx = CX + (c.x - CX) * depth, cy = H / 2 + (c.y - H / 2) * depth;
    const a = z * Math.cos(r), b = z * Math.sin(r);
    F.setT(a, b, -b, a, W / 2 - (a * cx - b * cy), H / 2 - (b * cx + a * cy));
  }

  // ---------- gossip vignette ("jangan mengumpat") ----------
  function figure(x, y, s, type, lean, arm, col, alpha, side) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(lean); ctx.scale(s, s); ctx.globalAlpha *= alpha;
    const c = rgba(col, 1), cd = rgba(mix(col, [20, 30, 30], 0.35), 1);
    // robe
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(-32, 0); ctx.lineTo(-24, -98); ctx.quadraticCurveTo(-22, -118, 0, -120);
    ctx.quadraticCurveTo(22, -118, 24, -98); ctx.lineTo(32, 0); ctx.closePath(); ctx.fill();
    if (type === "f") { // tudung drape over head and shoulders, faceless oval
      ctx.beginPath(); ctx.moveTo(-30, -84); ctx.quadraticCurveTo(-30, -160, 0, -160); ctx.quadraticCurveTo(30, -160, 30, -84);
      ctx.quadraticCurveTo(0, -70, -30, -84); ctx.fillStyle = cd; ctx.fill();
      ctx.beginPath(); ctx.ellipse(side * 3, -128, 11, 15, 0, 0, Math.PI * 2); ctx.fillStyle = rgba(mix(C.cream, col, 0.15), 1); ctx.fill();
    } else { // head + songkok
      ctx.beginPath(); ctx.arc(0, -138, 17, 0, Math.PI * 2); ctx.fillStyle = rgba(mix(C.sand, col, 0.2), 1); ctx.fill();
      ctx.fillStyle = cd; ctx.beginPath(); ctx.moveTo(-15, -148); ctx.lineTo(15, -148); ctx.lineTo(13, -162); ctx.lineTo(-13, -162); ctx.closePath(); ctx.fill();
    }
    // arm: down at the side → hand cupped at the mouth
    const sx = side * 20, sy = -104, hx = lerp(side * 28, side * 16, arm), hy = lerp(-44, -128, arm), ex = lerp(side * 30, side * 34, arm), ey = lerp(-74, -100, arm);
    ctx.strokeStyle = cd; ctx.lineWidth = 9; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.restore();
  }
  function bubble(x, y, s, p, seed, tail) {
    if (p <= 0) return;
    const sc = backOut(p) * s;
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.fillStyle = "rgba(255,255,255,0.97)"; ctx.strokeStyle = rgba(C.ink, 0.85); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, 54, 34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tail * 14, 28); ctx.lineTo(tail * 30, 52); ctx.lineTo(tail * 30 - tail * 2, 26); ctx.fillStyle = "rgba(255,255,255,0.97)"; ctx.fill();
    ctx.beginPath(); ctx.moveTo(tail * 14, 30); ctx.lineTo(tail * 30, 52); ctx.lineTo(tail * 28, 30); ctx.stroke();
    // scribble = gossip
    ctx.strokeStyle = rgba(C.red, 0.9); ctx.lineWidth = 3.5; ctx.beginPath();
    for (let i = 0; i <= 12; i++) { const px = -34 + i * 5.7, py = (i % 2 ? -9 : 9) * (0.6 + rnd(seed, i) * 0.6) - 4; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-26, 14); ctx.lineTo(24, 14); ctx.strokeStyle = rgba(C.ink, 0.5); ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
  }
  // one 7 s act: two/three people gossip → red "no" sign → bubbles burst → they turn kind (gold star)
  function gossip(x, y, s, tau, alpha, seed) {
    if (alpha <= 0.01 || tau < 0 || tau > 7.2) return;
    const fade = sstep(tau / 0.6) * (1 - sstep((tau - 6.4) / 0.8)) * alpha;
    if (fade <= 0.01) return;
    ctx.save(); ctx.globalAlpha = fade;
    const whisper = sstep((tau - 0.6) / 0.6) * (1 - sstep((tau - 4.2) / 0.7));
    const third = seed % 2 === 0;
    const cA = C.fig[seed % 4], cB = C.fig[(seed + 1) % 4], cC = C.fig[(seed + 2) % 4];
    // ground shadow
    ctx.fillStyle = rgba(C.ink, 0.1); ctx.beginPath(); ctx.ellipse(x, y + 4 * s, 150 * s, 14 * s, 0, 0, Math.PI * 2); ctx.fill();
    figure(x - 52 * s, y, s, seed % 3 === 0 ? "m" : "f", 0.16 * whisper, whisper, cA, 1, 1);
    figure(x + 52 * s, y, s, seed % 3 === 0 ? "f" : "m", -0.07 * whisper, 0.25 * whisper, cB, 1, -1);
    if (third) figure(x + 150 * s, y, s * 0.92, "m", -0.2 * whisper, 0, cC, 1, -1);
    // bubbles
    const burst = sstep((tau - 4.0) / 0.5);
    const bs = [[x - 70 * s, y - 230 * s, 0.9, 1], [x + 40 * s, y - 275 * s, 0.75, 1.9], [x + 140 * s, y - 225 * s, 0.7, 2.6]];
    bs.forEach(([bx, by, sz, t0], i) => {
      if (!third && i === 2) return;
      const p = sstep((tau - t0) / 0.35);
      if (burst < 1) { ctx.save(); ctx.globalAlpha *= 1 - burst; bubble(bx, by - burst * 20 * s, s * sz * (1 + burst * 0.3), p, seed * 7 + i, i === 0 ? 1 : -1); ctx.restore(); }
      if (burst > 0 && burst < 1 && p > 0) for (let k = 0; k < 8; k++) { // fragments
        const a = (k / 8) * Math.PI * 2 + rnd(seed, k), d = burst * 90 * s;
        ctx.fillStyle = rgba(k % 2 ? C.red : C.ink, 0.6 * (1 - burst));
        ctx.beginPath(); ctx.arc(bx + Math.cos(a) * d, by + Math.sin(a) * d, 5 * s * (1 - burst), 0, Math.PI * 2); ctx.fill();
      }
    });
    // red prohibition sign over the bubbles
    const sign = sstep((tau - 2.9) / 0.6), gone = sstep((tau - 4.3) / 0.5);
    if (sign > 0 && gone < 1) {
      const sx = x + 20 * s, sy = y - 245 * s, R = 120 * s;
      ctx.save(); ctx.globalAlpha *= 1 - gone; ctx.strokeStyle = rgba(C.red, 0.92); ctx.lineWidth = 13 * s; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(sx, sy, R, -Math.PI / 2, -Math.PI / 2 + sign * Math.PI * 2); ctx.stroke();
      const sl = sstep((tau - 3.4) / 0.3);
      if (sl > 0) { ctx.beginPath(); ctx.moveTo(sx - R * 0.7, sy - R * 0.7); ctx.lineTo(sx - R * 0.7 + R * 1.4 * sl, sy - R * 0.7 + R * 1.4 * sl); ctx.stroke(); }
      ctx.restore();
    }
    // kindness: gold star between them
    const kind = sstep((tau - 4.6) / 0.6);
    if (kind > 0) {
      const ky = y - 220 * s, r = Math.max(0.5, 34 * s * backOut(kind));
      const gr = ctx.createRadialGradient(x, ky, 0, x, ky, r * 3);
      gr.addColorStop(0, rgba(C.goldL, 0.55 * kind)); gr.addColorStop(1, rgba(C.goldL, 0));
      ctx.fillStyle = gr; ctx.fillRect(x - r * 3, ky - r * 3, r * 6, r * 6);
      star(ctx, x, ky, r, r * 0.55, 8, Math.PI / 8 + kind * 0.6); ctx.fillStyle = rgba(C.gold, 0.95); ctx.fill();
      star(ctx, x, ky, r * 0.5, r * 0.25, 8, Math.PI / 8); ctx.fillStyle = rgba(C.ivory, 0.95); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- captions (decorations, not lyrics) ----------
  const CAPTIONS = [
    { ar: "وَلَا يَغْتَب بَّعْضُكُم بَعْضًا", ms: "« Dan janganlah sebahagian kamu mengumpat sebahagian yang lain »", ref: "Al-Hujurat : 12" },
    { ar: "وَلَا تَمْشِ فِي الْأَرْضِ مَرَحًا", ms: "« Dan janganlah engkau berjalan di muka bumi dengan angkuh »", ref: "Luqman : 18" },
  ];
  function caption(cp, y, a) {
    if (a <= 0.01) return;
    ctx.save(); ctx.globalAlpha = a; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.direction = "rtl"; ctx.font = ARAB(72); ctx.fillStyle = rgba(C.goldD, 1);
    ctx.shadowColor = rgba(C.ivory, 1); ctx.shadowBlur = 16;
    ctx.fillText(cp.ar, CX, y); ctx.direction = "ltr";
    ctx.font = SERIF(34, true); ctx.fillStyle = rgba(C.ink, 0.9); ctx.fillText(cp.ms, CX, y + 78);
    ctx.font = CAPS(24); ctx.letterSpacing = "6px"; ctx.fillStyle = rgba(C.teal, 0.95); ctx.fillText(cp.ref.toUpperCase(), CX, y + 122);
    ctx.restore();
  }
  function titleCard(t, t0, t1) {
    const a = sstep((t - t0) / 1.2) * (1 - sstep((t - t1 + 1) / 1));
    if (a <= 0.01) return;
    const p = expoOut((t - t0) / 2.2);
    ctx.save(); ctx.globalAlpha = a; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.translate(CX, 610); ctx.scale(lerp(0.9, 1, p), lerp(0.9, 1, p));
    ctx.direction = "rtl"; ctx.font = ARAB(170);
    const gg = ctx.createLinearGradient(0, -90, 0, 90); gg.addColorStop(0, rgba(C.goldL, 1)); gg.addColorStop(1, rgba(C.goldD, 1));
    ctx.fillStyle = gg; ctx.shadowColor = rgba(C.gold, 0.45); ctx.shadowBlur = 30;
    ctx.fillText("لَا تَكَبُّر", 0, -40); ctx.direction = "ltr"; ctx.shadowBlur = 0;
    ctx.font = CAPS(70); ctx.letterSpacing = "22px"; ctx.fillStyle = rgba(C.ink, 1);
    ctx.fillText((MV.title || "").toUpperCase(), 11, 120);
    ctx.letterSpacing = "0px";
    const lw = 340 * sstep((t - t0 - 0.6) / 1.2);
    ctx.strokeStyle = rgba(C.gold, 1); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-lw, 182); ctx.lineTo(-40, 182); ctx.moveTo(40, 182); ctx.lineTo(lw, 182); ctx.stroke();
    star(ctx, 0, 182, 18, 8, 8, Math.PI / 8); ctx.fillStyle = rgba(C.gold, 1); ctx.fill();
    ctx.restore();
  }

  // ---------- frame layers ----------
  function drawSky(t, ch, c) {
    F.resetT();
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, rgba(mix(C.ivory, [252, 226, 176], ch * 0.85), 1));
    g.addColorStop(0.55, rgba(mix(C.cream, [232, 178, 104], ch * 0.75), 1));
    g.addColorStop(1, rgba(mix(C.sand, [176, 112, 52], ch * 0.7), 1));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const sx = CX + (c.x - CX) * -0.1, sun = ctx.createRadialGradient(sx, -40, 0, sx, -40, 900);
    sun.addColorStop(0, rgba([255, 248, 225], 0.95)); sun.addColorStop(0.4, rgba([255, 236, 190], 0.35 + F.bassAt(t) * 0.15)); sun.addColorStop(1, "rgba(255,236,190,0)");
    ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
  }
  function drawPattern(t, c, ch) {
    applyCam(c, 0.3);
    ctx.save();
    ctx.translate(CX, H / 2); ctx.rotate(t * 0.012); ctx.scale(1 + ch * 0.04, 1 + ch * 0.04);
    ctx.globalAlpha = 0.5 + ch * 0.15;
    ctx.drawImage(S.pattern, -S.pattern.lw / 2, -S.pattern.lh / 2, S.pattern.lw, S.pattern.lh);
    ctx.restore();
  }
  function drawWindowSkyline(c) {
    ctx.save(); archPath(ctx, 46); ctx.closePath(); ctx.clip();
    ctx.globalAlpha = 0.5; ctx.drawImage(S.skyFar, CX - S.skyFar.lw / 2 + (c.x - CX) * 0.25, H - 520, S.skyFar.lw, S.skyFar.lh);
    ctx.globalAlpha = 0.42; ctx.drawImage(S.skyNear, CX - S.skyNear.lw / 2 + 120 + (c.x - CX) * 0.12, H - 470, S.skyNear.lw, S.skyNear.lh);
    ctx.restore();
  }
  function drawSkyline(c) {
    applyCam(c, 0.45); ctx.drawImage(S.skyFar, CX - S.skyFar.lw / 2 - 80, H - 470, S.skyFar.lw, S.skyFar.lh);
    applyCam(c, 0.62); ctx.drawImage(S.skyNear, CX - S.skyNear.lw / 2 + 120, H - 430, S.skyNear.lw, S.skyNear.lh);
  }
  function drawRosette(t, ch) { // FFT-driven 16-fold rosette under the apex, section name in its heart
    const sp = F.specRow(t), x = CX, y = 285, bass = F.bassAt(t);
    const r0 = 62 + ch * 6, rot = t * 0.06;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.lineCap = "round";
    const n = 96;
    for (let i = 0; i < n; i++) {
      const b = i < n / 2 ? i : n - 1 - i, v = sp[Math.floor(b * F.NB / (n / 2))] || 0;
      const len = 10 + v * (58 + ch * 50), a = (i / n) * Math.PI * 2;
      ctx.strokeStyle = rgba(i % 2 ? C.teal : C.gold, 0.85); ctx.lineWidth = i % 2 ? 2.4 : 3.4;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * (r0 + len), Math.sin(a) * (r0 + len)); ctx.stroke();
    }
    ctx.rotate(-rot * 2);
    star(ctx, 0, 0, r0 - 4, (r0 - 4) * 0.72, 16); ctx.fillStyle = rgba(C.ivory, 0.95); ctx.fill();
    ctx.strokeStyle = rgba(C.gold, 1); ctx.lineWidth = 2.5; ctx.stroke();
    starPoly(ctx, 0, 0, r0 - 14, 8, 3); ctx.strokeStyle = rgba(C.teal, 0.6); ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
    // glow pulse
    const gl = ctx.createRadialGradient(x, y, r0 * 0.5, x, y, r0 * 2.6);
    gl.addColorStop(0, rgba(C.goldL, 0.18 + bass * 0.25 * (0.5 + ch))); gl.addColorStop(1, rgba(C.goldL, 0));
    ctx.fillStyle = gl; ctx.fillRect(x - r0 * 3, y - r0 * 3, r0 * 6, r0 * 6);
    // section name
    const si = bsearch(MV.sections, t + 0.5, (s) => s.start);
    if (si >= 0 && F.lyricVisible(t)) {
      const name = MV.sections[si].name.toUpperCase();
      ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = CAPS(name.length > 9 ? 15 : 19); ctx.letterSpacing = "3px";
      ctx.fillStyle = rgba(C.goldD, 1); ctx.fillText(name, x + 1.5, y); ctx.restore();
    }
  }
  const LANTERNS = [[140, 250, 0.9], [360, 150, 0.75], [W - 360, 150, 0.75], [W - 140, 250, 0.9]];
  function drawLanterns(t, ch) {
    const bass = F.bassAt(t), hp = F.hitPulse(t) * ch;
    LANTERNS.forEach(([x, len, sc], i) => {
      const sw = 0.05 * Math.sin(t * (0.9 + i * 0.13) + i * 1.7) + hp * 0.04 * (i % 2 ? 1 : -1);
      ctx.save(); ctx.translate(x, -20); ctx.rotate(sw);
      ctx.strokeStyle = rgba(C.goldD, 0.9); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, len); ctx.stroke();
      const gy = len + 120 * sc, gr = 150 * sc * (1 + bass * 0.35 + ch * 0.3);
      const g = ctx.createRadialGradient(0, gy, 0, 0, gy, gr);
      g.addColorStop(0, `rgba(255,226,150,${0.55 + bass * 0.3})`); g.addColorStop(1, "rgba(255,226,150,0)");
      ctx.fillStyle = g; ctx.fillRect(-gr, gy - gr, gr * 2, gr * 2);
      ctx.drawImage(S.lantern, -60 * sc, len, 120 * sc, 260 * sc);
      ctx.restore();
    });
  }
  function drawDust(t, ch) {
    for (let i = 0; i < 70; i++) {
      const sp = 14 + rnd(i, 1) * 26, x0 = rnd(i, 2) * (W + 200) - 100;
      const y = ((rnd(i, 3) * (H + 200) - t * sp * (1 + ch * 0.8)) % (H + 200) + H + 200) % (H + 200) - 100;
      const x = x0 + Math.sin(t * 0.5 + i) * 30, s = 6 + rnd(i, 4) * 16 * (1 + ch * 0.4);
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * (1 + rnd(i, 5) * 2) + i));
      ctx.globalAlpha = tw * (0.5 + ch * 0.4); ctx.drawImage(S.spark, x - s / 2, y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  }
  function drawLyrics(t, ch) {
    const a = F.activeIndex(t);
    if (a < 0) return;
    ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    for (let i = Math.max(0, a - 2); i <= a; i++) {
      const st = lineState(i, t);
      if (st.a <= 0.01) continue;
      const lay = LAY[i], kind = LINES[i].kind;
      ctx.save(); ctx.translate(CX, st.y); ctx.scale(st.sc, st.sc);
      lay.words.forEach((w, j) => {
        const p = (t - (w.start - 0.08)) / 0.45;
        if (p <= 0) return;
        const nextS = lay.words[j + 1] ? lay.words[j + 1].start : LINES[i].end;
        const singing = i === a && t >= w.start && t < Math.max(nextS, w.end) ? 1 : 0;
        const e = expoOut(p);
        let dy = (1 - e) * 22, sc = lerp(0.94, 1, e);
        if (w.kw) { sc = lerp(1.4, 1, backOut(clamp(p * 1.3, 0, 1), 2.2)) * (1 + 0.05 * F.downPulse(t, 7) * ch); dy = 0; }
        const alpha = clamp(p * 1.6, 0, 1) * st.a;
        ctx.save(); ctx.translate(w.x, w.y + w.size * 0.33 + dy); ctx.scale(sc, sc); ctx.globalAlpha = alpha;
        ctx.font = SERIF(w.size);
        // glow plate for legibility
        ctx.shadowColor = rgba(C.ivory, 1); ctx.shadowBlur = 22;
        if (w.kw) {
          const gg = ctx.createLinearGradient(0, -w.size * 0.8, 0, w.size * 0.1);
          gg.addColorStop(0, rgba(C.goldL, 1)); gg.addColorStop(1, rgba(C.goldD, 1));
          ctx.fillStyle = gg;
        } else ctx.fillStyle = rgba(singing ? mix(C.ink, C.teal, 0.6) : C.ink, 1);
        ctx.fillText(w.text, 0, 0);
        if (w.kw) { ctx.shadowBlur = 0; ctx.lineWidth = 1.2; ctx.strokeStyle = rgba(C.goldD, 0.9); ctx.strokeText(w.text, 0, 0); }
        ctx.shadowBlur = 0;
        if (singing && kind !== "x") { // gold light bar under the sung word
          const u = clamp((t - w.start) / Math.max(0.2, nextS - w.start), 0, 1);
          const bw = w.w * lerp(0.3, 1, easeOut(u * 2));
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
  function drawSunburst(t, ch) {
    if (ch < 0.01) return;
    const n = 24, rot = t * 0.15 + F.downPulse(t, 4) * 0.05, R = 1400, pulse = 0.6 + 0.4 * F.beatPulse(t, 5);
    ctx.save(); ctx.translate(CX, 285); ctx.rotate(rot);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, w = 0.06;
      const g = ctx.createRadialGradient(0, 0, 40, 0, 0, R);
      g.addColorStop(0, rgba(i % 2 ? C.goldL : [255, 250, 230], 0.5 * ch * pulse)); g.addColorStop(1, rgba(C.goldL, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, a - w, a + w); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  function drawRings(t, ch) { // 8-point star rings from the lyric centre on each chorus line onset
    const d = F.ringAt(t);
    if (d > 1.4 || ch < 0.05) return;
    const p = d / 1.4;
    ctx.save(); ctx.translate(CX, Y0 - 30);
    for (let k = 0; k < 2; k++) {
      const q = clamp(p - k * 0.15, 0, 1); if (q <= 0) continue;
      const R = 80 + easeOut(q) * 900;
      star(ctx, 0, 0, R, R * 0.8, 8, Math.PI / 8 + q * 0.3);
      ctx.strokeStyle = rgba(k ? C.teal : C.gold, (1 - q) * 0.55 * ch); ctx.lineWidth = 5 * (1 - q) + 1; ctx.stroke();
    }
    ctx.restore();
  }
  function drawChorusLights(t, ch) {
    if (ch < 0.01) return;
    F.resetT();
    const bi = F.barIndex(t), pal = [C.goldL, [255, 250, 230], C.tealL, [255, 214, 160]];
    ctx.save(); ctx.globalCompositeOperation = "screen";
    // wash: colour of light changes every bar
    ctx.fillStyle = rgba(pal[bi % 4], 0.12 * ch); ctx.fillRect(0, 0, W, H);
    // god-rays from the top (through the dome)
    for (let k = 0; k < 6; k++) {
      const ang = Math.sin(t * (0.7 + k * 0.11) + k * 1.3) * 0.55 + (k - 2.5) * 0.12;
      F.beam(CX + (k - 2.5) * 120, -60, ang, H * 1.35, 150 + k * 10, pal[(bi + k) % 4], 0.5 * ch * (0.75 + 0.5 * F.beatPulse(t, 6)));
    }
    ctx.globalCompositeOperation = "source-over";
    // light lines ("lasers") from the bottom corners
    ctx.lineCap = "round";
    for (let k = 0; k < 8; k++) {
      const side = k % 2 ? 1 : -1, ox = side > 0 ? W + 20 : -20;
      const spread = 0.3 + 0.55 * Math.abs(Math.sin(t * 0.8 + k * 0.9));
      const L = 2300, a = 0.7 * ch * (0.55 + 0.45 * F.hitPulse(t));
      const col = k % 3 ? C.gold : C.teal;
      ctx.shadowColor = rgba(col, 1); ctx.shadowBlur = 14;
      ctx.strokeStyle = rgba(mix(col, [255, 255, 255], 0.35), a); ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(ox, H + 20); ctx.lineTo(ox - side * Math.sin(spread) * L, H + 20 - Math.cos(spread) * L); ctx.stroke();
      ctx.shadowBlur = 0;
    }
    ctx.restore();
    // flash on the drop (white-gold bloom)
    const fl = F.flashAt(t) * ch;
    if (fl > 0.01) {
      const g = ctx.createRadialGradient(CX, Y0, 0, CX, Y0, W * 0.75);
      g.addColorStop(0, `rgba(255,252,240,${0.85 * fl})`); g.addColorStop(1, `rgba(255,240,200,${0.25 * fl})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
  }

  // which gossip act plays now: big in instrumental gaps, small in the side niches while verses play
  function drawGossip(t, c, ch) {
    for (let gi = 0; gi < MV.gaps.length; gi++) {
      const [a, b] = MV.gaps[gi];
      const intro = gi === 0 && a < 40, outro = b >= MV.duration - 0.1;
      const t0 = intro ? Math.min(a + 8.2, b - 7.5) : a + 1.2;
      if (b - t0 < 7 || t < t0 - 0.2 || t > b) continue;
      const cyc = Math.floor((t - t0) / 7.4);
      const tau = t - t0 - cyc * 7.4;
      if (t0 + cyc * 7.4 + 7.2 > b + 0.3) continue;
      applyCam(c, 1);
      gossip(CX - 40, 1000, 1.2, tau, 1, gi + cyc);
      caption(CAPTIONS[(gi + cyc) % 2], 455, sstep(tau / 0.8) * (1 - sstep((tau - 6.6) / 0.6)));
      if (outro) break;
    }
    // small act inside the arch, under the lyrics (verses / pre-chorus / bridge, not chorus)
    const k = 1 - ch;
    if (k < 0.05 || !F.lyricVisible(t)) return;
    const slot = Math.floor(t / 8), tau = t - slot * 8;
    const side = slot % 2 ? 1 : -1;
    applyCam(c, 1);
    ctx.save(); ctx.globalAlpha = k;
    gossip(CX + side * 440, 1006, 0.6, tau, 1, slot);
    ctx.restore();
  }

  function draw(t) {
    const ch = F.chorusAmt(t), c = cam(t);
    drawSky(t, ch, c);
    drawPattern(t, c, ch);
    drawSkyline(c);
    applyCam(c, 1);
    ctx.drawImage(S.arch, -AM, -AM * 0.5, W + 2 * AM, H + AM);
    drawWindowSkyline(c);
    drawSunburst(t, ch);
    drawRosette(t, ch);
    drawRings(t, ch);
    drawGossip(t, c, ch);
    applyCam(c, 1);
    const g0 = MV.gaps[0];
    if (g0 && g0[0] < 40) titleCard(t, g0[0] + 0.6, Math.min(g0[1] - 0.4, g0[0] + 8.0));
    const gl = MV.gaps[MV.gaps.length - 1];
    if (gl && gl[1] >= MV.duration - 0.1 && gl[1] - gl[0] > 9) titleCard(t, gl[0] + 1.0, MV.duration - 0.3);
    drawLyrics(t, ch);
    applyCam(c, 1.12);
    drawLanterns(t, ch);
    applyCam(c, 1.25);
    drawDust(t, ch);
    drawChorusLights(t, ch);
    F.rim(t, { colors: [C.gold, C.goldL, C.teal], blend: "source-over", level: LK.rim ?? 0.85, band: 110 });
    // warm vignette
    F.resetT();
    const v = ctx.createRadialGradient(CX, H / 2, H * 0.45, CX, H / 2, W * 0.72);
    v.addColorStop(0, "rgba(120,80,30,0)"); v.addColorStop(1, `rgba(110,60,20,${0.22 + ch * 0.25})`);
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }

  async function build() {
    buildPattern(); buildSkyline(); buildArch(); buildLantern(); buildLyrics(); buildCamera();
    WSTART = LINES.flatMap((l) => l.words.map((w) => w.start)).sort((a, b) => a - b);
  }
  F.start({ build, draw });
})();
