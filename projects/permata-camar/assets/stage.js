// Painted look (aesthetic, locked-off camera, no stage lights): full-frame illustrations (look.scenes) that
// cross-fade at section changes, with living overlays — gold dust, falling petals, gliding birds, water
// glints — and the lyrics over the empty sky of each picture:
//   look.lyrics.mode "serif"  : elegant serif words that rise in on their vocal onsets (La Takabbur)
//   look.lyrics.mode "script" : handwritten in gold ink, each word drawn left→right while it is sung, a
//                               gold nib glint at the writing point (Permata Camar)
// Decorations (never lyrics): title card, a red "JANGAN MENGUMPAT" seal, Quran captions, brand card
// (logo + title + calligraphy) and a tagline, each with its own time window in look.
(() => {
  "use strict";
  const F = window.HFC;
  const { MV, W, H, ctx, DPR, clamp, lerp, sstep, ease, easeOut, expoOut, backOut, rnd, rgba, mix, hex, bsearch } = F;
  const LK = MV.look || {};
  const LY = Object.assign({ mode: "serif", y: 210, size: 76, ink: "#173a3c", ink2: "#1f6e6c", kw: ["#e7c46a", "#9a6b1c"], kwEdge: "#7a5214", mist: 0.42 }, LK.lyrics || {});
  const FX = Object.assign({ dust: true, petals: "chorus", birds: true, glints: {} }, LK.fx || {});
  const C = { gold: hex("#c79a3a"), goldL: hex("#f1d58a"), goldD: hex("#8a6220"), red: hex("#b3262d"), maroon: hex("#800000"),
    ink: hex(LY.ink), ink2: hex(LY.ink2), cream: hex("#fff8ec"), rose: hex("#e8a3a8"), roseD: hex("#c56f7d"), white: [255, 255, 255] };
  const SERIF = (s, it) => `${it ? "italic 600" : "700"} ${s}px "Cormorant Garamond", Georgia, serif`;
  const SCRIPT = (s) => `700 ${s}px "Dancing Script", "Segoe Script", cursive`;
  const CAPS = (s) => `400 ${s}px "Marcellus", Georgia, serif`;
  const DISP = (s) => `700 ${s}px "Playfair Display", Georgia, serif`;
  const ARAB = (s, w = 700) => `${w} ${s}px "Amiri", "Noto Naskh Arabic", serif`;
  const CX = W / 2, Y0 = LY.y;
  const KW = new Set(MV.keywords);
  const LINES = F.LINES;
  const SCRIPTED = LY.mode === "script";
  const FONT = (s) => (SCRIPTED ? SCRIPT(s) : SERIF(s));

  // ---------- time references: number | "Section name" | "L12" ----------
  function at(ref, lead = 0.6) {
    if (typeof ref === "number") return ref;
    const m = /^L(\d+)$/.exec(ref || "");
    if (m) return LINES[+m[1] - 1].start - lead;
    const s = MV.sections.find((x) => x.name === ref);
    return s ? s.start - lead : 0;
  }

  // ---------- scenes ----------
  const IMG = {}; // id → pre-scaled canvas (W×H at DPR)
  let SCENES = [];
  async function loadImages() {
    const ids = new Set((LK.scenes || []).map((s) => s.img));
    for (const k of ["logo", "calli"]) if (LK[k]) ids.add(LK[k]);
    for (const id of ids) {
      const im = document.getElementById(id);
      if (!im) continue;
      try { await im.decode(); } catch (e) { continue; }
      const full = (LK.scenes || []).some((s) => s.img === id);
      if (full) { // cover-fit into the frame once, at output resolution
        IMG[id] = F.sprite(W, H, DPR, (g) => {
          const r = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * r, h = im.naturalHeight * r;
          g.imageSmoothingQuality = "high"; g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
        });
      } else IMG[id] = im;
    }
    SCENES = (LK.scenes || []).map((s) => ({ img: s.img, t: at(s.from, s.lead ?? 0.8), fade: s.fade ?? 1.4 })).sort((a, b) => a.t - b.t);
  }
  function drawScenes(t) {
    let i = bsearch(SCENES, t, (s) => s.t);
    if (i < 0) i = 0;
    const cur = SCENES[i], prev = SCENES[i - 1];
    const p = prev ? ease((t - cur.t) / cur.fade) : 1;
    if (prev && p < 1 && IMG[prev.img]) ctx.drawImage(IMG[prev.img], 0, 0, W, H);
    if (IMG[cur.img]) { ctx.globalAlpha = p; ctx.drawImage(IMG[cur.img], 0, 0, W, H); ctx.globalAlpha = 1; }
    return { cur, prev, p };
  }

  // ---------- overlays ----------
  const S = {};
  function buildSprites() {
    S.spark = F.sprite(64, 64, DPR, (g) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(255,252,232,1)"); gr.addColorStop(0.3, rgba(C.goldL, 0.75)); gr.addColorStop(1, rgba(C.goldL, 0));
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    });
    S.petal = [0, 1, 2].map((k) => F.sprite(48, 48, DPR, (g) => {
      g.translate(24, 24);
      const col = [C.rose, mix(C.rose, C.white, 0.4), C.roseD][k];
      const gr = g.createLinearGradient(-14, -18, 14, 18); gr.addColorStop(0, rgba(mix(col, C.white, 0.35), 0.95)); gr.addColorStop(1, rgba(col, 0.9));
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, -20); g.bezierCurveTo(16, -14, 16, 10, 0, 20); g.bezierCurveTo(-12, 10, -14, -12, 0, -20); g.fill();
    }));
    S.flake = F.sprite(32, 32, DPR, (g) => { // gold leaf flake
      g.translate(16, 16); const gr = g.createLinearGradient(-10, -10, 10, 10);
      gr.addColorStop(0, rgba(C.goldL, 1)); gr.addColorStop(1, rgba(C.goldD, 1)); g.fillStyle = gr;
      g.beginPath(); g.moveTo(-9, -4); g.lineTo(2, -10); g.lineTo(10, 1); g.lineTo(3, 9); g.lineTo(-8, 6); g.closePath(); g.fill();
    });
  }
  function drawDust(t) {
    if (!FX.dust) return;
    for (let i = 0; i < 46; i++) {
      const sp = 8 + rnd(i, 1) * 16, x0 = rnd(i, 2) * (W + 200) - 100;
      const y = ((rnd(i, 3) * (H + 200) - t * sp) % (H + 200) + H + 200) % (H + 200) - 100;
      const x = x0 + Math.sin(t * 0.4 + i) * 40, s = 5 + rnd(i, 4) * 12;
      ctx.globalAlpha = (0.2 + 0.6 * Math.abs(Math.sin(t * (0.8 + rnd(i, 5) * 1.6) + i))) * 0.7;
      ctx.drawImage(S.spark, x - s / 2, y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  }
  function petalAmt(t) {
    if (FX.petals === false) return 0;
    if (FX.petals === "always") return 1;
    return F.chorusAmt(t);
  }
  function drawPetals(t) { // rose petals (or gold leaf with fx.leaf) drifting down and turning
    const amt = petalAmt(t);
    if (amt < 0.02) return;
    const n = 34;
    for (let i = 0; i < n; i++) {
      if (rnd(i, 9) > amt) continue;
      const sp = 50 + rnd(i, 1) * 60, span = H + 160;
      const y = ((rnd(i, 2) * span + t * sp) % span) - 80;
      const x = rnd(i, 3) * W + Math.sin(t * (0.6 + rnd(i, 4)) + i) * 70 + (y / H) * 60;
      const s = (FX.leaf ? 14 : 22) + rnd(i, 5) * (FX.leaf ? 12 : 20), rot = t * (0.8 + rnd(i, 6) * 1.6) + i;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(t * 2 + i)));
      ctx.globalAlpha = 0.85 * Math.min(1, amt * 1.5);
      ctx.drawImage(FX.leaf ? S.flake : S.petal[i % 3], -s / 2, -s / 2, s, s); ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  function drawBirds(t) { // small white birds gliding across the sky now and then
    if (!FX.birds) return;
    const per = FX.birdEvery || 18;
    for (let f = Math.floor(t / per) - 1; f <= Math.floor(t / per); f++) {
      const u = (t - f * per) / 15; if (u < 0 || u > 1) continue;
      const dir = rnd(f, 3) > 0.5 ? 1 : -1, y0 = 90 + rnd(f, 4) * 150, n = 3 + Math.floor(rnd(f, 5) * 4);
      const x0 = dir > 0 ? lerp(-150, W + 150, u) : lerp(W + 150, -150, u);
      for (let b = 0; b < n; b++) {
        const bx = x0 - dir * (b * 70 + rnd(f, b + 10) * 40), by = y0 + (rnd(f, b + 20) - 0.5) * 90 + Math.sin(t * 1.2 + b) * 8 - u * 40;
        const flap = Math.sin(t * (6 + b * 0.5) + b * 1.7), s = 0.8 + rnd(f, b + 30) * 0.5;
        ctx.save(); ctx.translate(bx, by); ctx.scale(dir * s, s);
        ctx.strokeStyle = "rgba(255,255,255,0.95)"; ctx.lineWidth = 3.4; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.shadowColor = "rgba(90,70,60,0.35)"; ctx.shadowBlur = 4;
        ctx.beginPath(); ctx.moveTo(-22, -flap * 12); ctx.quadraticCurveTo(-9, -8, 0, 0); ctx.quadraticCurveTo(9, -8, 22, -flap * 12); ctx.stroke();
        ctx.restore();
      }
    }
  }
  function drawGlints(t, sc) { // sparkle on water inside a box given per scene image
    const box = FX.glints[sc.cur.img];
    if (!box) return;
    ctx.save(); ctx.globalAlpha = sc.p;
    const [x0, y0, x1, y1] = box;
    for (let i = 0; i < 70; i++) {
      const v = rnd(i, 3), y = lerp(y0, y1, v), half = lerp(0.18, 1, v) * (x1 - x0) * 0.5, mx = (x0 + x1) / 2;
      const x = mx + (rnd(i, 1) - 0.5) * 2 * half + Math.sin(t * 0.5 + i) * 10;
      const a = Math.max(0, Math.sin(t * (1.4 + rnd(i, 4) * 2.2) + i * 1.7)) ** 3;
      const len = 6 + v * 16;
      ctx.strokeStyle = `rgba(255,255,255,${0.85 * a})`; ctx.lineWidth = 1.6 + v * 1.4;
      ctx.beginPath(); ctx.moveTo(x - len, y); ctx.lineTo(x + len, y); ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- lyrics ----------
  const LAY = [];
  function writeDur(w, next) {
    const n = w.text.length;
    return clamp(Math.min(Math.max(w.end - w.start, n * 0.05), (next ?? w.end + 1) - w.start - 0.02), 0.16, 0.95);
  }
  function buildLyrics() {
    const g = F.canvas(10, 10).getContext("2d");
    LINES.forEach((l) => {
      const ch = l.kind === "chorus", size = LY.size + (ch ? 6 : 0);
      const words = l.words.map((w, j) => {
        const kw = ch && KW.has(F.normWord(w.text));
        const sz = kw ? Math.round(size * MV.keywordScale * (SCRIPTED ? 0.86 : 1)) : size;
        g.font = FONT(sz);
        return { ...w, kw, size: sz, w: g.measureText(w.text).width, dur: writeDur(w, l.words[j + 1]?.start) };
      });
      g.font = FONT(size); const sp = g.measureText(" ").width * (SCRIPTED ? 1.2 : 1);
      const rows = []; let row = { w: 0, ids: [] };
      const gap = (i) => (i > 0 && (words[i].kw || words[i - 1].kw) ? sp * 1.4 : sp);
      words.forEach((wd, i) => { const add = row.ids.length ? gap(i) + wd.w : wd.w; if (row.ids.length && row.w + add > (LY.wrap || 1300)) { rows.push(row); row = { w: 0, ids: [] }; } row.ids.push(i); row.w += add; });
      rows.push(row);
      const LH = size * 1.12;
      rows.forEach((r, ri) => { let x = -r.w / 2; r.ids.forEach((i, k) => { if (k) x += gap(i); words[i].x = x; words[i].y = (ri - (rows.length - 1) / 2) * LH; x += words[i].w; }); });
      LAY.push({ words, h: rows.length * LH, w: Math.max(...rows.map((r) => r.w)) });
    });
  }
  function gapFade(i, t) {
    const L = LINES, hide = L[i].end + MV.hold;
    if (!L[i + 1] || L[i + 1].start - F.LEAD > hide) return 1 - sstep((t - hide + 0.6) / 0.6);
    return 1;
  }
  const p1Of = (k, t) => { const n = LINES[k + 1]; return n && t > n.start - F.LEAD ? expoOut((t - n.start + F.LEAD) / 0.8) : 0; };
  function pairShift(k, t) { // push a two-line pair down when the previous (wrapped) line would leave the top of the frame
    if (k < 0 || !LINES[k + 1]) return 0;
    const yA = Y0 + LY.size * 0.33, yPrev = yA - (LAY[k].h * 0.8 / 2 + LAY[k + 1].h / 2 + 18);
    const need = Math.max(0, 86 - (yPrev - LAY[k].h * 0.39 - LY.size * 0.55));
    return need ? need * p1Of(k, t) * (1 - p1Of(k + 1, t)) : 0;
  }
  function lineState(i, t) { // active line at Y0 + its height, previous line above, smaller and faded
    const L = LINES, lead = F.LEAD;
    const s1 = L[i + 1] ? L[i + 1].start - lead : Infinity, s2 = L[i + 2] ? L[i + 2].start - lead : Infinity;
    const p1 = t > s1 ? expoOut((t - s1) / 0.8) : 0, p2 = t > s2 ? easeOut((t - s2) / 0.6) : 0;
    const hNext = L[i + 1] ? LAY[i + 1].h : 0;
    const yA = Y0 + LY.size * 0.33, yPrev = yA - (LAY[i].h * 0.8 / 2 + hNext / 2 + 18);
    let y = lerp(yA, yPrev, p1) - p2 * 50 + pairShift(i, t) + pairShift(i - 1, t), sc = lerp(1, 0.78, p1), a = lerp(1, SCRIPTED ? 0.64 : 0.5, p1) * (1 - p2);
    a *= gapFade(i, t);
    if (p1 > 0 && L[i + 1]) a *= gapFade(i + 1, t);
    return { y, sc, a };
  }
  function drawMist(t) { // soft cream haze behind the lyric block so it reads on any picture
    const a = F.activeIndex(t);
    if (a < 0 || LY.mist <= 0) return;
    let vis = 0;
    for (let i = Math.max(0, a - 1); i <= a; i++) vis = Math.max(vis, lineState(i, t).a);
    if (vis <= 0.01) return;
    const w = Math.max(700, LAY[a].w * 1.25), h = 330;
    ctx.save(); ctx.translate(CX, Y0 + 10); ctx.scale(1, h / w);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.62);
    g.addColorStop(0, rgba(C.cream, LY.mist * vis)); g.addColorStop(0.55, rgba(C.cream, LY.mist * 0.55 * vis)); g.addColorStop(1, rgba(C.cream, 0));
    ctx.fillStyle = g; ctx.fillRect(-w, -w, w * 2, w * 2);
    ctx.restore();
  }
  let TIP = null;
  function drawLyrics(t, ch) {
    const a = F.activeIndex(t);
    TIP = null;
    if (a < 0) return;
    ctx.save(); ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
    for (let i = Math.max(0, a - 2); i <= a; i++) {
      const st = lineState(i, t);
      if (st.a <= 0.01) continue;
      const lay = LAY[i];
      ctx.save(); ctx.translate(CX, st.y); ctx.scale(st.sc, st.sc);
      lay.words.forEach((w, j) => {
        const t0 = SCRIPTED ? w.start : w.start - 0.08;
        if (t < t0) return;
        const nextS = lay.words[j + 1] ? lay.words[j + 1].start : LINES[i].end;
        const singing = i === a && t >= w.start && t < Math.max(nextS, w.end);
        let sc = 1, dy = 0, alpha = st.a, clipU = 1;
        if (SCRIPTED) {
          clipU = clamp((t - w.start) / w.dur, 0, 1);
          if (w.kw) { const v = (t - w.start - w.dur) / 0.45; sc = (v > 0 && v < 1 ? 1 + 0.1 * Math.sin(v * Math.PI) : 1) * (1 + 0.035 * F.downPulse(t, 7) * ch); }
          if (i === a && clipU < 1) TIP = { x: CX + (w.x + w.w * clipU) * st.sc, y: st.y + (w.y - w.size * (0.3 + 0.18 * Math.sin(clipU * w.text.length * Math.PI * 2))) * st.sc, a: st.a };
        } else {
          const p = (t - t0) / 0.5, e = expoOut(p);
          dy = (1 - e) * 18; sc = lerp(0.95, 1, e); alpha *= clamp(p * 1.6, 0, 1);
          if (w.kw) { sc = lerp(1.35, 1, backOut(clamp(p * 1.2, 0, 1), 2.0)) * (1 + 0.04 * F.downPulse(t, 7) * ch); dy = 0; }
        }
        ctx.save(); ctx.globalAlpha = alpha;
        ctx.translate(w.x + w.w / 2, w.y + dy); ctx.scale(sc, sc); ctx.translate(-w.w / 2, 0);
        if (clipU < 1) { ctx.beginPath(); ctx.rect(-12, -w.size * 1.3, w.w * clipU + 12, w.size * 1.9); ctx.clip(); }
        ctx.font = FONT(w.size);
        ctx.shadowColor = "rgba(255,252,244,0.95)"; ctx.shadowBlur = 16;
        if (w.kw) {
          const gg = ctx.createLinearGradient(0, -w.size * 0.8, 0, w.size * 0.1);
          gg.addColorStop(0, LY.kw[0]); gg.addColorStop(1, LY.kw[1]);
          ctx.fillStyle = gg; ctx.fillText(w.text, 0, 0); ctx.shadowBlur = 0;
          ctx.lineWidth = SCRIPTED ? 1.4 : 1.2; ctx.strokeStyle = LY.kwEdge; ctx.strokeText(w.text, 0, 0);
        } else {
          if (SCRIPTED) { // gold ink: deep bronze → gold, thin dark edge
            const gg = ctx.createLinearGradient(0, -w.size * 0.75, 0, w.size * 0.15);
            gg.addColorStop(0, rgba(C.gold, 1)); gg.addColorStop(1, rgba(C.goldD, 1));
            ctx.fillStyle = gg; ctx.fillText(w.text, 0, 0); ctx.shadowBlur = 0;
            ctx.lineWidth = 0.9; ctx.strokeStyle = "rgba(90,55,15,0.75)"; ctx.strokeText(w.text, 0, 0);
          } else { ctx.fillStyle = rgba(singing ? C.ink2 : C.ink, 1); ctx.fillText(w.text, 0, 0); }
        }
        ctx.shadowBlur = 0;
        if (!SCRIPTED && singing) { // fine gold underline on the sung word
          const u = clamp((t - w.start) / Math.max(0.2, nextS - w.start), 0, 1), bw = w.w * lerp(0.3, 1, easeOut(u * 2));
          const bg = ctx.createLinearGradient(w.w / 2 - bw / 2, 0, w.w / 2 + bw / 2, 0);
          bg.addColorStop(0, rgba(C.gold, 0)); bg.addColorStop(0.5, rgba(C.gold, 0.95)); bg.addColorStop(1, rgba(C.gold, 0));
          ctx.fillStyle = bg; ctx.fillRect(w.w / 2 - bw / 2, w.size * 0.16, bw, 3.5);
        }
        ctx.restore();
      });
      ctx.restore();
    }
    ctx.restore();
  }
  function drawNib(t) { // gold glint where the ink is being laid down
    if (!TIP || TIP.a < 0.3) return;
    const s = 46 + Math.sin(t * 30) * 6;
    ctx.globalAlpha = TIP.a; ctx.drawImage(S.spark, TIP.x - s / 2, TIP.y - s / 2, s, s);
    for (let k = 0; k < 7; k++) {
      const age = (t * 3 + k / 7) % 1, x = TIP.x - age * 30 + (rnd(k, Math.floor(t * 3)) - 0.5) * 24, y = TIP.y + age * 34;
      ctx.globalAlpha = (1 - age) * 0.8 * TIP.a; ctx.drawImage(S.flake, x - 5, y - 5, 10 * (1 - age * 0.5), 10 * (1 - age * 0.5));
    }
    ctx.globalAlpha = 1;
  }

  // ---------- decorations ----------
  const win = (t, a, b, fi = 1, fo = 1) => sstep((t - a) / fi) * (1 - sstep((t - b + fo) / fo));
  function soft(y, w, h, a) { // cream haze plate behind a decoration
    ctx.save(); ctx.translate(CX, y); ctx.scale(1, h / w);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.6);
    g.addColorStop(0, rgba(C.cream, 0.55 * a)); g.addColorStop(0.6, rgba(C.cream, 0.3 * a)); g.addColorStop(1, rgba(C.cream, 0));
    ctx.fillStyle = g; ctx.fillRect(-w, -w, w * 2, w * 2); ctx.restore();
  }
  function titleCard(t, o) {
    const a = win(t, o.from, o.to, 1.2, 1.0);
    if (a <= 0.01) return;
    const p = expoOut((t - o.from) / 2.2), y = o.y ?? 230;
    soft(y + 20, 1300, 420, a);
    ctx.save(); ctx.globalAlpha = a; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.translate(CX, y); ctx.scale(lerp(0.92, 1, p), lerp(0.92, 1, p));
    if (o.ar) {
      ctx.direction = "rtl"; ctx.font = ARAB(150);
      const gg = ctx.createLinearGradient(0, -80, 0, 70); gg.addColorStop(0, rgba(C.goldL, 1)); gg.addColorStop(1, rgba(C.goldD, 1));
      ctx.fillStyle = gg; ctx.shadowColor = "rgba(255,255,255,0.9)"; ctx.shadowBlur = 24; ctx.fillText(o.ar, 0, -20); ctx.direction = "ltr";
    }
    ctx.font = CAPS(60); ctx.letterSpacing = "20px"; ctx.fillStyle = rgba(C.ink, 1); ctx.shadowBlur = 18;
    ctx.fillText(o.text || (MV.title || "").toUpperCase(), 10, o.ar ? 115 : 0); ctx.letterSpacing = "0px"; ctx.shadowBlur = 0;
    const lw = 300 * sstep((t - o.from - 0.6) / 1.2);
    ctx.strokeStyle = rgba(C.gold, 1); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-lw, 168); ctx.lineTo(-30, 168); ctx.moveTo(30, 168); ctx.lineTo(lw, 168); ctx.stroke();
    ctx.translate(0, 168); ctx.rotate(Math.PI / 4); ctx.fillStyle = rgba(C.gold, 1); ctx.fillRect(-7, -7, 14, 14);
    ctx.restore();
  }
  function seal(t, o) { // red seal: circle-slash over a whisper bubble + banner "JANGAN MENGUMPAT"
    const a = win(t, o.from, o.to, 0.4, 0.8);
    if (a <= 0.01) return;
    const k = backOut(clamp((t - o.from) / 0.55, 0, 1), 2.2), x = o.x ?? CX, y = o.y ?? 190, s = o.s ?? 1;
    soft(y + 70, 1000, 380, a);
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s * lerp(1.4, 1, k), s * lerp(1.4, 1, k));
    // whisper bubble
    ctx.fillStyle = "rgba(255,255,255,0.96)"; ctx.strokeStyle = "rgba(60,50,60,0.8)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, -4, 60, 40, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-24, 30); ctx.lineTo(-40, 56); ctx.lineTo(-6, 34); ctx.fill();
    ctx.fillStyle = "rgba(60,50,60,0.85)"; for (let d = -1; d <= 1; d++) { ctx.beginPath(); ctx.arc(d * 20, -4, 6, 0, Math.PI * 2); ctx.fill(); }
    // circle-slash
    const R = 88;
    ctx.strokeStyle = rgba(C.red, 0.95); ctx.lineWidth = 12; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-R * 0.68, -R * 0.68); ctx.lineTo(R * 0.68, R * 0.68); ctx.stroke();
    // banner
    ctx.translate(0, R + 46);
    ctx.font = CAPS(38); ctx.letterSpacing = "5px"; const tw = ctx.measureText(o.text).width;
    ctx.fillStyle = rgba(C.red, 0.95);
    ctx.beginPath(); ctx.moveTo(-tw / 2 - 34, -30); ctx.lineTo(tw / 2 + 34, -30); ctx.lineTo(tw / 2 + 18, 0); ctx.lineTo(tw / 2 + 34, 30); ctx.lineTo(-tw / 2 - 34, 30); ctx.lineTo(-tw / 2 - 18, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(C.goldL, 0.9); ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "rgba(255,250,240,1)"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(o.text, 2, 2);
    ctx.letterSpacing = "0px";
    ctx.restore();
  }
  function caption(t, o) {
    const a = win(t, o.from, o.to, 0.9, 0.8);
    if (a <= 0.01) return;
    const y = o.y ?? 170;
    soft(y + 60, 1500, 360, a);
    ctx.save(); ctx.globalAlpha = a; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(255,255,255,0.95)"; ctx.shadowBlur = 18;
    ctx.direction = "rtl"; ctx.font = ARAB(74); ctx.fillStyle = rgba(C.goldD, 1); ctx.fillText(o.ar, CX, y); ctx.direction = "ltr";
    ctx.font = SERIF(36, true); ctx.fillStyle = rgba(C.ink, 0.95); ctx.fillText(o.ms, CX, y + 82);
    ctx.font = CAPS(24); ctx.letterSpacing = "6px"; ctx.fillStyle = rgba(C.ink2, 1); ctx.fillText(o.ref.toUpperCase(), CX, y + 126);
    ctx.restore();
  }
  function brandCard(t, o) { // logo → title → handwritten subtitle → calligraphy
    const a = win(t, o.from, o.to, 1.0, 1.0);
    if (a <= 0.01) return;
    const y = o.y ?? 300;
    soft(y + 120, 1300, 700, a * 1.2);
    ctx.save(); ctx.globalAlpha = a;
    const lg = sstep((t - o.from - 0.3) / 1.2), logo = IMG[LK.logo];
    if (logo && lg > 0) { const s = 300 * lerp(0.92, 1, easeOut(lg)); ctx.globalAlpha = a * lg; ctx.drawImage(logo, CX - s / 2, y - s * 0.55, s, s); }
    ctx.globalAlpha = a; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    const [t1, t2] = o.title || [MV.title, ""];
    ctx.font = DISP(64); ctx.letterSpacing = "8px"; const tw = ctx.measureText(t1).width;
    const tp = clamp((t - o.from - 1.4) / 1.4, 0, 1);
    if (tp > 0) { ctx.save(); ctx.beginPath(); ctx.rect(CX - tw / 2 - 10, y + 120, (tw + 20) * tp, 110); ctx.clip(); ctx.fillStyle = rgba(C.maroon, 1); ctx.shadowColor = "rgba(255,255,255,0.9)"; ctx.shadowBlur = 12; ctx.fillText(t1, CX - tw / 2 + 4, y + 200); ctx.restore(); }
    ctx.letterSpacing = "0px";
    ctx.font = SCRIPT(84); const sw = ctx.measureText(t2).width;
    const sp = clamp((t - o.from - 2.6) / 1.3, 0, 1);
    if (sp > 0) {
      ctx.save(); ctx.beginPath(); ctx.rect(CX - sw / 2 - 10, y + 210, (sw + 20) * sp, 140); ctx.clip();
      const gg = ctx.createLinearGradient(0, y + 250, 0, y + 310); gg.addColorStop(0, rgba(C.gold, 1)); gg.addColorStop(1, rgba(C.goldD, 1));
      ctx.fillStyle = gg; ctx.shadowColor = "rgba(255,255,255,0.9)"; ctx.shadowBlur = 12; ctx.fillText(t2, CX - sw / 2, y + 305); ctx.restore();
      if (sp < 1) TIP = { x: CX - sw / 2 + sw * sp, y: y + 280, a };
    }
    const cp = sstep((t - o.from - 3.8) / 1.2), calli = IMG[LK.calli];
    if (calli && cp > 0) { const w = 700, h = w * calli.naturalHeight / calli.naturalWidth; ctx.globalAlpha = a * cp * 0.9; ctx.drawImage(calli, CX - w / 2, y + 345, w, h); }
    ctx.restore();
  }
  function quote(t, o) { // tagline written in gold script
    const a = win(t, o.from, o.to, 0.6, 0.8);
    if (a <= 0.01) return;
    const y = o.y ?? 260;
    soft(y - 20, 1500, 320, a);
    ctx.save(); ctx.globalAlpha = a; ctx.font = SCRIPT(o.size || 70); ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    const lines = o.text.split("\n"), p = clamp((t - o.from) / (o.write || 4), 0, 1);
    const total = lines.reduce((s, l) => s + ctx.measureText(l).width, 0);
    let used = p * total;
    lines.forEach((l, k) => {
      const w = ctx.measureText(l).width, u = clamp(used / w, 0, 1); used -= w;
      if (u <= 0) return;
      const yy = y + k * (o.size || 70) * 1.2, x0 = CX - w / 2;
      ctx.save(); ctx.beginPath(); ctx.rect(x0 - 10, yy - 100, (w + 20) * u, 150); ctx.clip();
      const gg = ctx.createLinearGradient(0, yy - 60, 0, yy + 10); gg.addColorStop(0, rgba(C.gold, 1)); gg.addColorStop(1, rgba(C.goldD, 1));
      ctx.fillStyle = gg; ctx.shadowColor = "rgba(255,255,255,0.9)"; ctx.shadowBlur = 12; ctx.fillText(l, x0, yy); ctx.restore();
      if (u < 1) TIP = { x: x0 + w * u, y: yy - 25, a };
    });
    ctx.restore();
  }
  function cornerLogo(t) {
    const logo = IMG[LK.logo];
    if (!logo || !LK.cornerLogo) return;
    let hide = 0; for (const o of LK.brand || []) hide = Math.max(hide, win(t, o.from - 0.5, o.to + 0.5, 0.6, 0.6));
    ctx.globalAlpha = 0.92 * (1 - hide); ctx.drawImage(logo, W - 150, 24, 120, 120); ctx.globalAlpha = 1;
  }
  function sectionLabel(t) {
    if (!LK.sectionLabel) return;
    const si = bsearch(MV.sections, t + 0.5, (s) => s.start);
    if (si < 0 || !F.lyricVisible(t)) return;
    const name = MV.sections[si].name.toUpperCase();
    ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = CAPS(20); ctx.letterSpacing = "8px";
    const w = ctx.measureText(name).width;
    ctx.shadowColor = "rgba(255,255,255,0.95)"; ctx.shadowBlur = 10;
    ctx.fillStyle = rgba(C.goldD, 1); ctx.fillText(name, CX + 4, 52);
    ctx.strokeStyle = rgba(C.gold, 0.85); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(CX - w / 2 - 90, 52); ctx.lineTo(CX - w / 2 - 20, 52); ctx.moveTo(CX + w / 2 + 20, 52); ctx.lineTo(CX + w / 2 + 90, 52); ctx.stroke();
    ctx.restore();
  }

  function draw(t) {
    const ch = F.chorusAmt(t);
    F.resetT();
    const sc = drawScenes(t);
    drawGlints(t, sc);
    drawBirds(t);
    drawDust(t);
    drawPetals(t);
    sectionLabel(t);
    drawMist(t);
    drawLyrics(t, ch);
    for (const o of LK.title || []) titleCard(t, o);
    for (const o of LK.seal || []) seal(t, o);
    for (const o of LK.captions || []) caption(t, o);
    for (const o of LK.brand || []) brandCard(t, o);
    for (const o of LK.quotes || []) quote(t, o);
    drawNib(t);
    cornerLogo(t);
    // gentle vignette (not a light): keeps the eye in the frame
    const v = ctx.createRadialGradient(CX, H / 2, H * 0.55, CX, H / 2, W * 0.78);
    v.addColorStop(0, "rgba(80,60,40,0)"); v.addColorStop(1, "rgba(80,60,40,0.16)");
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }

  async function build() { buildSprites(); buildLyrics(); await loadImages(); }
  F.start({ build, draw });
})();
