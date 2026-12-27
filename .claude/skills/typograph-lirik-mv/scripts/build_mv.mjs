#!/usr/bin/env node
// Typograph / Tipografi lyric MV generator for HyperFrames.
// Turns mv.config.json + lyrics/timing.json + lyrics/beats.json into
//   index.html, compositions/bg.html, compositions/editor.html
// Style: a dark code editor tilted in 3D; each lyric line is typed on the active line as the
// vocal sings it (syntax colours, caret, glass highlight bar, light streak, reflection, bokeh).
//
// Usage: node build_mv.mjs <project-dir>
import fs from "node:fs";
import path from "node:path";

const dir = path.resolve(process.argv[2] || ".");
const cfg = JSON.parse(fs.readFileSync(path.join(dir, "mv.config.json"), "utf8"));
const timing = JSON.parse(fs.readFileSync(path.join(dir, cfg.timing), "utf8")).lines;
const beats = JSON.parse(fs.readFileSync(path.join(dir, cfg.beats), "utf8"));

const W = cfg.width ?? 1920, H = cfg.height ?? 1080, FPS = cfg.fps ?? 30;
const DUR = cfg.duration;
const SX = W / 1920, SY = H / 1080; // frame-relative positions are designed on 1920x1080
const X = (v) => Math.round(v * SX), Y = (v) => Math.round(v * SY);
const S = { // layout (paper px) — the whole look scales from FS
  FS: 80, LH: 150, BOX: 100, PIVOT_X: 760, PIVOT_Y: 560, CAM_X: 560, CARET_MAX: 900,
  ...(cfg.layout || {}),
};
const ADV = 0.6; // JetBrains Mono advance = 600/1000 em
S.BASE = Math.round(((S.BOX - S.FS * 1.32) / 2 + S.FS * 1.02) * 10) / 10; // text baseline in a row
const KW_SCALE = cfg.keywordScale ?? 1.34;
// tint "rose": the whole look in bright pink (blush page, rose syntax, wine-dark chorus, rose lights);
// the slot names stay (blue = main accent, pink = keyword ...) so every other option keeps working.
const ROSE = (cfg.look ?? {}).tint === "rose";
const PAL = {
  ...(ROSE
    ? { white: "#fff3f8", blue: "#ff7eb9", cyan: "#ffb3d6", pink: "#ff3d7f", purple: "#d08cff",
        green: "#7ff0c0", orange: "#ffb38a", yellow: "#ffe08a", comment: "#a8809a" }
    : { white: "#eef3ff", blue: "#4fb8ff", cyan: "#45e3f2", pink: "#ff5fa2", purple: "#b78cff",
        green: "#5ff0a2", orange: "#ffa552", yellow: "#ffd54f", comment: "#5d6a8c" }),
  ...(cfg.palette || {}),
};
const ROW_ACCENTS = cfg.rowAccents ?? ["blue", "pink", "green", "purple", "orange", "cyan"];
// ---------- look options (mv.config.json "look") ----------
// flat:   the editor faces the camera straight (no 3D tilt / roll); the camera still dollies,
//         pans onto every word and drifts handheld (translation only).
// theme:  light editor in the verses, dusk (a bit darker) in the pre-chorus/bridge, and the
//         chorus slams to the dark theme on the drop (every colour is a CSS variable).
// bassFx: chorus DJ bass: frame pump on every kick, bass shockwave, glow and an EQ spectrum.
// smooth: iOS-like line changes (blur + rise + scale, expo ease) and softer camera moves.
// chorusZoom: after the pre-chorus the camera zooms out wide, then zooms in onto the chorus.
const LOOK = cfg.look ?? {};
const FLAT = !!LOOK.flat, THEMED = !!LOOK.theme, BASS = !!LOOK.bassFx, SMOOTH = !!LOOK.smooth;
const CHORUS_ZOOM = LOOK.chorusZoom ?? THEMED;
const DEEP = ROSE ? { // rose: plum text and deep rose / orchid syntax on the blush page
  white: "#4a0f2e", blue: "#e0157a", cyan: "#c2407e", pink: "#b3123f", purple: "#7a2fc4",
  green: "#0f8a5a", orange: "#d4560f", yellow: "#b07800", comment: "#b48aa2",
} : { // syntax colours for light backgrounds
  white: "#162036", blue: "#1765cf", cyan: "#08808f", pink: "#cf2569", purple: "#6c3fd1",
  green: "#0d8a4f", orange: "#c75a0a", yellow: "#a87400", comment: "#8590a8",
};
const DEEPER = ROSE ? {
  white: "#3a0a24", blue: "#b0105e", cyan: "#952d60", pink: "#8e0d33", purple: "#5b1f9c",
  green: "#0a6342", orange: "#9c3f0a", yellow: "#7c5600", comment: "#7a5468",
} : { // dusk: a darker page needs deeper syntax colours to keep contrast
  white: "#0f1626", blue: "#0f4ea6", cyan: "#05616d", pink: "#a3164f", purple: "#52269f",
  green: "#095f36", orange: "#94400a", yellow: "#7c5600", comment: "#4f5a74",
};
const themeOf = (cols, o) => ({ ...Object.fromEntries(Object.entries(cols).map(([k, v]) => ["--c-" + k, v])), ...o });
const THEMES = ROSE ? {
  light: themeOf(DEEP, { "--ln": "#d3a9bd", "--lnon": "#7a3a5c", "--lab": "#a0507a", "--hw": "0%", "--gp": "0%", "--sw": "14%",
    "--vig": "rgba(200,80,130,0.16)", "--popbg": "rgba(255,250,252,0.94)", "--popc": "#4a1a34", "--popb": "rgba(210,100,150,0.30)", lt: 1 }),
  dusk: themeOf(DEEP, { "--ln": "#c08aa5", "--lnon": "#5e2446", "--lab": "#86385f", "--hw": "0%", "--gp": "0%", "--sw": "18%",
    "--vig": "rgba(130,30,75,0.36)", "--popbg": "rgba(255,244,249,0.94)", "--popc": "#4a1a34", "--popb": "rgba(180,70,120,0.35)", lt: 0.8 }),
  dusk2: themeOf(DEEPER, { "--ln": "#a06a86", "--lnon": "#45122f", "--lab": "#6a2449", "--hw": "0%", "--gp": "0%", "--sw": "22%",
    "--vig": "rgba(70,10,40,0.52)", "--popbg": "rgba(250,236,244,0.94)", "--popc": "#45122f", "--popb": "rgba(150,50,100,0.40)", lt: 0.64 }),
  dark: themeOf(PAL_DARK(), { "--ln": "#6b3a55", "--lnon": "#ffc2dc", "--lab": "#ffb0d2", "--hw": "25%", "--gp": "100%", "--sw": "0%",
    "--vig": "rgba(14,2,9,0.70)", "--popbg": "rgba(40,12,28,0.94)", "--popc": "#ffd9ea", "--popb": "rgba(255,140,190,0.35)", lt: 0 }),
} : {
  light: themeOf(DEEP, { "--ln": "#a3adc2", "--lnon": "#43506e", "--lab": "#56658a", "--hw": "0%", "--gp": "0%", "--sw": "15%",
    "--vig": "rgba(70,90,130,0.20)", "--popbg": "rgba(255,255,255,0.94)", "--popc": "#2a3550", "--popb": "rgba(90,110,160,0.30)", lt: 1 }),
  dusk: themeOf(DEEP, { "--ln": "#8d97ad", "--lnon": "#323d58", "--lab": "#46557a", "--hw": "0%", "--gp": "0%", "--sw": "20%",
    "--vig": "rgba(25,35,65,0.42)", "--popbg": "rgba(244,247,252,0.94)", "--popc": "#2a3550", "--popb": "rgba(90,110,160,0.35)", lt: 0.8 }),
  dusk2: themeOf(DEEPER, { "--ln": "#5c6782", "--lnon": "#1d2640", "--lab": "#2c3a5e", "--hw": "0%", "--gp": "0%", "--sw": "24%",
    "--vig": "rgba(10,15,35,0.58)", "--popbg": "rgba(232,237,247,0.94)", "--popc": "#1d2640", "--popb": "rgba(70,90,140,0.40)", lt: 0.64 }),
  dark: themeOf(PAL_DARK(), { "--ln": "#46506b", "--lnon": "#a9b8de", "--lab": "#9fb0dc", "--hw": "25%", "--gp": "100%", "--sw": "0%",
    "--vig": "rgba(2,4,10,0.72)", "--popbg": "rgba(20,26,44,0.94)", "--popc": "#c9d4f2", "--popb": "rgba(120,145,200,0.35)", lt: 0 }),
};
function PAL_DARK() { const { white, blue, cyan, pink, purple, green, orange, yellow, comment } = PAL; return { white, blue, cyan, pink, purple, green, orange, yellow, comment }; }
const themeVars = (name) => Object.fromEntries(Object.entries(THEMES[name]).filter(([k]) => k.startsWith("--")));
const r3 = (x) => Math.round(x * 1000) / 1000;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ---------- syntax colouring of lyric words (lexicon in mv.config.json) ----------
const lex = {};
for (const [cls, words] of Object.entries(cfg.syntax || {})) for (const w of words) lex[w.toLowerCase()] = cls;
const kwSet = new Set((cfg.chorusKeywords || []).map((w) => w.toLowerCase()));
function splitWord(raw) { // "bahagia," -> core "bahagia", tail ","
  const m = raw.match(/^(.*?)([,.;:!?]*)$/);
  return { core: m[1], tail: m[2] };
}

// ---------- rows of the editor ----------
// row: {type: code|comment|blank|lyric|term, act, tokens:[{text, cls, big}], chars:[{t, mode}], kind}
const rows = [];
const addRow = (r) => { rows.push({ tokens: [], charT: [], ...r }); return rows[rows.length - 1]; };
const codeTimes = (row, start, cps) => {
  let k = 0;
  for (const tk of row.tokens) for (const ch of tk.text) { if (ch !== " ") row.charT.push(r3(start + k / cps)); k++; }
};
const tok = (text, cls) => ({ text, cls });

const first = timing[0].start;
// --- intro header (instrumental): code that is not lyrics ---
const hdr = cfg.header ?? {};
// The intro is designed for a vocal that starts at ~20 s or later. When the song starts earlier the same
// rows are squeezed into the time before the first word (or only the title, or nothing).
const EARLY = first < 19.9;
// a tween placed before 0 makes GSAP shift the whole timeline (every lyric late): clamp to 0
const CLAMP0 = EARLY ? `
for (const m of ["to", "set", "fromTo"]) { const f = tl[m].bind(tl); tl[m] = (...a) => { const i = a.length - 1; if (typeof a[i] === "number" && a[i] < 0) a[i] = 0; return f(...a); }; }` : "";
const INTRO_END = EARLY ? Math.max(0, first - 3.2) : 19.4;
let introRows = [
  { at: 1.15, cps: 17, tokens: [tok("import", "pink"), tok(" "), tok("{", "yellow"), tok(" beat ", "white"), tok("}", "yellow"), tok(" "), tok("from", "pink"), tok(" "), tok('"./beat"', "green"), tok(";", "white")] },
  { at: 4.2, cps: 15, tokens: [tok(`// ${hdr.file ?? "lirik.ts"} — mula`, "comment")] },
  { at: 7.1, cps: 9, title: true, tokens: [tok("const", "pink"), tok(" "), tok("tajuk", "blue"), tok(" = ", "white"), tok(`"${cfg.title}"`, "orange"), tok(";", "white")] },
  { at: 15.3, cps: 13, popupAt: "beat.", tokens: [tok("const", "pink"), tok(" "), tok("lagu", "blue"), tok(" = ", "white"), tok("await", "pink"), tok(" "), tok("beat", "white"), tok(".", "white"), tok("load", "green"), tok("()", "yellow"), tok(";", "white")] },
];
if (EARLY) {
  const k = INTRO_END / 19.4;
  if (INTRO_END >= 9) introRows = introRows.map((ir) => ({ ...ir, at: r3(ir.at * k), cps: ir.cps / k }));
  else if (INTRO_END >= 2.4) introRows = [{ ...introRows[2], at: 0.7, cps: Math.max(9, (cfg.title.length + 17) / (INTRO_END - 1.4)) }];
  else introRows = [];
}
for (const ir of introRows) {
  const row = addRow({ type: "code", act: ir.at - 0.35, kind: "intro", tokens: ir.tokens, charT: [], title: ir.title });
  codeTimes(row, ir.at, ir.cps);
  if (ir.popupAt) row.popupAfter = ir.popupAt;
}

// --- lyrics, with section comments and instrumental notes in the gaps ---
// wrapLine(L): word-index groups, one per row. Without cfg.wrapPx a line is one row. With it, the line
// is split into the fewest rows that fit, balanced, preferring breaks after punctuation.
function wrapLine(L) {
  const idx = L.words.map((_, i) => i);
  if (!cfg.wrapPx) return [idx];
  const wpx = L.words.map((w) => { const { core, tail } = splitWord(w.text);
    const big = L.kind === "chorus" && kwSet.has(core.toLowerCase());
    return S.FS * ADV * (core.length * (big ? KW_SCALE : 1) + tail.length); });
  const sp = S.FS * ADV, width = (a, b) => wpx.slice(a, b).reduce((x, y) => x + y, 0) + sp * (b - a - 1);
  if (width(0, idx.length) <= cfg.wrapPx) return [idx];
  let best = null;
  const search = (from, parts) => {
    if (from === idx.length) {
      const ws = parts.map(([a, b]) => width(a, b));
      const pun = parts.slice(0, -1).filter(([, b]) => /[,.;:!?]$/.test(L.words[b - 1].text)).length;
      const cost = parts.length * 1e6 + Math.max(...ws) - Math.min(...ws) - 120 * pun;
      if (!best || cost < best.cost) best = { cost, parts: parts.slice() };
      return;
    }
    for (let b = from + 1; b <= idx.length; b++) {
      if (width(from, b) > cfg.wrapPx && b > from + 1) break;
      parts.push([from, b]); search(b, parts); parts.pop();
    }
  };
  search(0, []);
  return best.parts.map(([a, b]) => idx.slice(a, b));
}
const secLabel = (s) => `// ${s.toLowerCase()}`;
const instrumentalGap = cfg.instrumentalGap ?? 10;
let prevEnd = INTRO_END, prevSection = null, accentIdx = 0;
const lyricRows = [];
for (let i = 0; i < timing.length; i++) {
  const L = timing[i];
  const nextStartLead = L.start - 0.4;
  if (L.section !== prevSection) {
    const gap = L.start - prevEnd;
    if (prevSection && gap > instrumentalGap) { // long instrumental break
      const bAt = prevEnd + 1.6;
      addRow({ type: "blank", act: bAt, kind: "inst" });
      const r = addRow({ type: "comment", act: bAt + 1.6, kind: "inst", tokens: [tok("// ~ instrumental ~", "comment")], charT: [] });
      codeTimes(r, bAt + 1.9, 8);
      prevEnd = L.start - 4.0;
    }
    const cAt = Math.max(prevEnd + 0.5, nextStartLead - 2.4);
    if (nextStartLead - cAt > 1.6 && (prevSection || true)) {
      addRow({ type: "blank", act: Math.max(prevEnd + 0.35, cAt - 1.1), kind: "gap" });
    }
    const label = secLabel(L.section);
    if (i === 0 && nextStartLead - cAt < 0.9 && EARLY) { prevSection = L.section; } // no room for a label before the first word
    else {
    const r = addRow({ type: "comment", act: cAt, kind: "gap", tokens: [tok(label, "comment")], charT: [] });
    codeTimes(r, cAt + 0.25, Math.max(12, label.length / Math.max(0.5, nextStartLead - cAt - 0.6)));
    prevSection = L.section;
    }
  }
  // lyric row(s): one row per line, or several when cfg.wrapPx is set (narrow / vertical frames)
  const acc = ROW_ACCENTS[accentIdx++ % ROW_ACCENTS.length];
  for (const part of wrapLine(L)) {
  const pw0 = L.words[part[0]];
  const row = addRow({ type: "lyric", act: r3(part[0] === 0 ? Math.max(0.02, L.start - 0.4) : Math.max(L.words[part[0] - 1].start + 0.15, pw0.start - 0.32)), kind: L.kind, acc, line: L, charT: [], charMode: [], words: [] });
  part.map((i) => [L.words[i], i - part[0]]).forEach(([w, wi]) => {
    const { core, tail } = splitWord(w.text);
    const cls = lex[core.toLowerCase()] ?? "white";
    const big = L.kind === "chorus" && kwSet.has(core.toLowerCase());
    if (wi > 0) row.tokens.push(tok(" "));
    row.tokens.push({ text: core, cls, big, word: wi });
    if (tail) row.tokens.push({ text: tail, cls: "yellow", word: wi, tail: true });
    // typing: as sung — a word is typed across its vocal onset, never faster than 28 cps
    const n = core.length + tail.length;
    const lead = 0.06;
    const span = Math.min(Math.max(w.end - w.start, 0.14), n / 13);
    const sp = Math.max(span, n / 28);
    const t0 = Math.max(0, w.start - lead);
    for (let k = 0; k < n; k++) {
      row.charT.push(r3(t0 + (sp * k) / n));
      row.charMode.push(L.kind === "chorus" ? (big && k < core.length ? 2 : 1) : 0);
    }
    row.words.push({ start: r3(t0), end: r3(t0 + sp), big });
  });
  lyricRows.push(row);
  }
  prevEnd = L.end;
}
// --- outro ---
const lastL = timing[timing.length - 1];
const OQ = Math.min(1, Math.max(0.1, (DUR - lastL.end) / 11)); // < 1: the song ends soon after the last word, so a quicker outro
const outroAt = lastL.end + 1.0 * OQ;
addRow({ type: "blank", act: outroAt, kind: "outro" });
const oc = addRow({ type: "comment", act: outroAt + 1.2 * OQ, kind: "outro", tokens: [tok("// ~ outro ~", "comment")], charT: [] });
codeTimes(oc, outroAt + 1.5 * OQ, 10 / OQ);
const termAt = r3(outroAt + 4.0 * OQ);
const TQ = Math.min(1, Math.max(0.05, (DUR - termAt) / 5.6)); // the terminal scene is 5.4 s; squeeze it when less is left
const oq = (sec) => (TQ === 1 ? sec : String(r3(+sec * TQ))); // sec as text, so full-length outros stay byte-identical

// ---------- geometry ----------
rows.forEach((r, i) => { r.n = i + 1; r.y = i * S.LH; });
for (let i = 0; i < rows.length; i++) {
  const r = rows[i];
  r.prevAt = rows[i + 1]?.act ?? termAt;
  r.oldAt = rows[i + 2]?.act ?? termAt + 0.6;
  r.goneAt = rows[i + 5]?.act ?? DUR;
}
// long holds: an active lyric line stays bright; no dimming before the next row
const advOf = (tk) => S.FS * ADV * (tk.big ? KW_SCALE : 1);
for (const r of rows) {
  r.charX = []; // right edge of each typed (non-space) char, in row coords
  let x = 0;
  for (const tk of r.tokens) for (const ch of tk.text) { x += advOf(tk); if (ch !== " ") r.charX.push(r3(x)); }
  r.width = x;
}

// ---------- events for the editor timeline ----------
const caret = []; // [t, x, y]
const streak = []; // [t, dur, x]
for (const r of rows) {
  caret.push([r3(r.act + 0.05), 0, r.y]);
  streak.push([r3(r.act), 0.5, 0]);
  if (r.type === "lyric") {
    let ci = 0;
    r.words.forEach((w, wi) => {
      const n = r.tokens.filter((t) => t.word === wi).reduce((a, t) => a + t.text.length, 0);
      const xEnd = r.charX[ci + n - 1];
      ci += n;
      streak.push([w.start, Math.max(0.1, w.end - w.start), xEnd]);
    });
  } else if (r.charT.length) {
    const xEnd = r.charX[r.charX.length - 1];
    const d = r.charT[r.charT.length - 1] - r.charT[0] + 0.05;
    streak.push([r.charT[0], d, xEnd]);
  }
  r.charT.forEach((t, k) => caret.push([t, r.charX[k], r.y]));
}
caret.sort((a, b) => a[0] - b[0]);
// blink while idle
const blink = [];
for (let i = 0; i < caret.length; i++) {
  const t = caret[i][0], next = caret[i + 1]?.[0] ?? termAt;
  blink.push([t, 1]);
  for (let b = t + 0.55, on = 0; b < next - 0.15; b += 0.5, on ^= 1) blink.push([r3(b), on]);
}

// chorus windows & beat hits
const chorusWins = [];
for (const r of lyricRows) {
  if (r.kind !== "chorus") continue;
  const last = chorusWins[chorusWins.length - 1];
  if (last && r.line.start - last[1] < 8) last[1] = r.line.end + 1.2;
  else chorusWins.push([r.line.start - 0.9, r.line.end + 1.2]);
}
const inWins = (t, wins) => wins.some(([a, b]) => t >= a && t < b);
const punches = beats.downbeats.filter((t) => inWins(t, chorusWins)).map(r3);
const halfBeats = beats.beats.filter((_, i) => i % 2 === 0).filter((t) => inWins(t, chorusWins)).map(r3);
const instWins = EARLY && first - 0.6 - INTRO_END < 2 ? [] : [[INTRO_END, Math.max(INTRO_END, first - 0.6)]];
for (let i = 1; i < timing.length; i++) if (timing[i].start - timing[i - 1].end > instrumentalGap) instWins.push([timing[i - 1].end + 1, timing[i].start - 1.5]);
const minimapWins = [...chorusWins, ...instWins].sort((a, b) => a[0] - b[0]);
const mmPulses = beats.downbeats.filter((t) => inWins(t, minimapWins)).map(r3);

// ---------- chorus: concert lighting + music-reactive camera shake ----------
// lyrics/hits.json (scripts/detect_hits.py) = every eighth note with kick / snare / loudness 0..1,
// already shifted onto the real drum onsets. Without it, the beat grid is used with flat strengths.
const LIGHTS = cfg.lights === false ? null : (cfg.lights ?? {});
const dbSet = new Set(beats.downbeats.map(r3));
const hitsFile = path.join(dir, cfg.hits ?? "lyrics/hits.json");
const HITS = fs.existsSync(hitsFile)
  ? JSON.parse(fs.readFileSync(hitsFile, "utf8")).hits.map(([t, k, s, l, ty]) => ({ t, k, s, l, ty }))
  : beats.beats.map((t) => ({ t: r3(t - 0.03), k: dbSet.has(r3(t)) ? 0.6 : 0, s: 0.5, l: 0.5, ty: dbSet.has(r3(t)) ? 2 : 1 }));
const LCOLS = ["blue", "pink", "purple", "cyan"]; // wash / edge colour cycle, one per bar
// moving-head beams: 5 hung above the frame, 2 on the floor corners. rotation in deg, 0 = straight down.
// open[0] / open[1] = the two ends of the sweep (they cross), closed = pre-roll (all aimed at the middle).
const BEAMS = [
  { x: X(150), y: -60, c: ["blue", "pink"], open: [-34, -6], closed: -27 },
  { x: X(560), y: -70, c: ["pink", "purple"], open: [12, -28], closed: -14 },
  { x: X(960), y: -80, c: ["purple", "cyan"], open: [-20, 20], closed: 0 },
  { x: X(1360), y: -70, c: ["cyan", "blue"], open: [-12, 28], closed: 14 },
  { x: X(1770), y: -60, c: ["blue", "pink"], open: [34, 6], closed: 27 },
  { x: X(-40), y: Y(1150), c: ["pink", "cyan"], open: [214, 240], closed: 222 },
  { x: X(1960), y: Y(1150), c: ["cyan", "pink"], open: [146, 120], closed: 138 },
];
const LZ = Array.from({ length: 8 }, (_, i) => r3(-56 + (112 * i) / 7)); // laser fan angles
const LZ_COLS = ["green", "cyan", "pink", "blue"];
const fx = { wins: [], shake: [], flash: [], beam: [], laser: [], cues: [], colour: [], sweeps: [], wash: [], beamMoves: [], laserMoves: [], kicks: [], eq: [], rings: [] };
let seed = 20260607;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const SHAKE = LIGHTS?.shake ?? 1; // amplitude multiplier (0 = no shake)
function shakeOf(t, st, kick, boost = 1) { // kick = vertical thump, snare = sideways jolt + tilt
  const sx = rnd() < 0.5 ? -1 : 1, sy = rnd() < 0.5 ? -1 : 1, j = 0.75 + 0.25 * rnd(), p = st ** 1.5;
  const x = kick ? sx * (1.5 + 5 * p) * j : sx * (3 + 11 * p) * j;
  const y = kick ? (3 + 13 * p) * j : sy * (1.5 + 4 * p) * j;
  const rot = kick ? sx * 0.12 * p : sx * (0.12 + 0.36 * p) * j;
  const A = SHAKE * boost;
  return [r3(t), r3(x * A), r3(y * A), r3(rot * A * (FLAT ? 0.35 : 1))];
}
if (LIGHTS) for (const [a, b] of chorusWins) {
  const rowsIn = lyricRows.filter((r) => r.kind === "chorus" && r.line.start >= a && r.line.start < b);
  if (!rowsIn.length) continue;
  // the "drop": first downbeat on/after the first chorus vocal (the pickup "Kau" comes just before it)
  const v0 = rowsIn[0].line.start;
  const dropHit = HITS.find((h) => h.ty === 2 && h.t >= v0 - 0.15 && h.t <= v0 + 1.3);
  const drop = r3(dropHit ? dropHit.t : v0), end = r3(b);
  fx.wins.push([r3(a), drop, end]);
  fx.shake.push(shakeOf(drop, 1, true, 1.6));
  fx.colour.push([r3(a), 0]);
  // bar grid from the drop: colour per bar, beams/lasers move every 2 bars, a glint every 2 bars
  const bars = HITS.filter((h) => h.ty === 2 && h.t >= drop - 0.01 && h.t < end - 0.5).map((h) => h.t);
  bars.forEach((t, k) => {
    fx.wash.push([r3(t), PAL[LCOLS[k % LCOLS.length]]]);
    if (k % 2 === 1) fx.sweeps.push(r3(t));
    if (k % 2 === 0) {
      const t0 = k === 0 ? t + 0.45 : t, t1 = bars[k + 2] ?? t + 3.2;
      fx.beamMoves.push([r3(t0), r3(t1 - t0), (k / 2 + 1) % 2, "sine.inOut"]);
      fx.laserMoves.push([r3(t0), r3(t1 - t0), (k / 2) % 2 ? 1 : 0.55, (k / 2) % 2 ? -9 : 9]);
    }
  });
  fx.beamMoves.push([drop, 0.45, 0, "power3.out"]); // snap open on the drop
  fx.laserMoves.push([drop, 0.45, 1, 0]);
  // every audible hit: beams pump, lasers on snares, a few flashes, shake sized by the hit
  let lastFlash = drop;
  for (const h of HITS) {
    if (h.t <= drop + 0.05 || h.t >= end - 0.4) continue;
    const st = Math.max(h.k, h.s * 0.7, h.ty === 2 ? 0.45 : 0);
    if (st >= 0.3) fx.beam.push([h.t, r3(0.55 + 0.45 * st)]);
    if (h.s >= 0.45) fx.laser.push([h.t, r3(0.45 + 0.55 * h.s)]);
    if (st >= 0.42) fx.shake.push(shakeOf(h.t, st, h.k >= h.s * 0.7));
    if (st >= 0.6 && h.t - lastFlash >= 0.75) { fx.flash.push([h.t, r3(0.14 + 0.3 * st)]); lastFlash = h.t; } // <= 1.3 flashes/s
    if (BASS) {
      const kk = Math.max(h.k, h.ty === 2 ? 0.5 : h.ty === 1 ? 0.32 : 0); // every beat pumps, kicks harder
      if (kk >= 0.3) fx.kicks.push([h.t, r3(kk)]);
      if (kk >= 0.55 && h.t - (fx.rings[fx.rings.length - 1]?.[0] ?? -9) >= 0.42) fx.rings.push([h.t, r3(kk)]);
      // EQ spectrum: 16 bands (outer = treble/snare, centre = bass/kick), a little randomness per band
      fx.eq.push([h.t, Array.from({ length: 16 }, (_, i) => {
        const f = i / 15, src = f > 0.66 ? h.k : f > 0.3 ? (h.l ?? 0.5) : h.s;
        return r3(Math.min(1, Math.max(0.06, (0.25 + 0.75 * src) * (0.55 + 0.45 * rnd()))));
      })]);
    }
  }
  // each new chorus line (on its vocal onset): burst ring + flare, beams swap colour
  rowsIn.forEach((r, k) => { if (k > 0) { fx.cues.push(r3(r.line.start - 0.06)); fx.colour.push([r3(r.line.start - 0.06), k % 2]); } });
}
fx.beamMoves.sort((p, q) => p[0] - q[0]);
for (const list of [fx.beam, fx.laser]) list.forEach((h, i) => h.push(r3(Math.min(0.32, (list[i + 1]?.[0] ?? h[0] + 1) - h[0] - 0.01))));
fx.laserMoves.sort((p, q) => p[0] - q[0]);
for (const list of [fx.kicks, fx.eq, fx.rings]) list.forEach((h, i) => h.push(r3(Math.min(list === fx.rings ? 0.55 : 0.42, (list[i + 1]?.[0] ?? h[0] + 1) - h[0] - 0.02))));
// the drop itself is a kick (it is skipped by the hit loop)
if (BASS) for (const [, drop] of fx.wins) { fx.rings.push([drop, 1, 0.55]); }
fx.rings.sort((p, q) => p[0] - q[0]);
fx.rings.forEach((h, i) => { h[2] = r3(Math.min(0.55, (fx.rings[i + 1]?.[0] ?? h[0] + 1) - h[0] - 0.02)); });

// ---------- camera director (the reference look: the camera never stops) ----------
// The camera rides the caret and LANDS ON EVERY WORD (word centred on screen, a small dolly bump),
// changes shot per line (medium / close-up / side / low, some diving in from a wide), slowly pushes
// in and rolls while a line is sung, pulls back at the end of a line to show the whole line, orbits
// wide over instrumentals, and drifts handheld all the time. Background bokeh follows with parallax.
// Tracks: fx / fy = paper point put at the pivot, z = dolly (px toward the viewer), rx / ry / rz = tilt.
const CAMCFG = cfg.camera ?? {};
const PERSP = 1700;
const sOf = (z) => PERSP / (PERSP - z);
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
const SHOTS = {
  medium: { z: 150, r: [18, -14, -7] },
  close: { z: 470, r: [13, -9, -4] },
  side: { z: 270, r: [16, -25, -8.5] },
  low: { z: 330, r: [27, -17, -11] },
  code: { z: 60, r: [20, -16, -8] },
  label: { z: 360, r: [15, -12, -6] }, // "// chorus", "// bridge"...: framed like a section title
  title: { z: 400, r: [14, -11, -5] },
  ...(CAMCFG.shots || {}),
};
const SEQ = CAMCFG.sequence ?? { // [shot, dive-in from wide?] cycled per line of each kind
  verse: [["medium"], ["side", 1], ["close"], ["low", 1]],
  pre: [["side"], ["close", 1]],
  chorus: [["close"], ["low", 1], ["side"], ["close", 1]],
};
if (FLAT) Object.assign(SHOTS, { // straight-on: shots differ by distance and framing height only
  medium: { z: 90, r: [0, 0, 0] }, close: { z: 330, r: [0, 0, 0] }, side: { z: 190, r: [0, 0, 0], dy: -36 },
  low: { z: 250, r: [0, 0, 0], dy: 42 }, code: { z: 20, r: [0, 0, 0] }, label: { z: 260, r: [0, 0, 0] },
  title: { z: 300, r: [0, 0, 0] }, wide: { z: -400, r: [0, 0, 0] }, ...(CAMCFG.shots || {}),
});
const FOLLOW = CAMCFG.follow ?? 1, WIDE_SHIFT = CAMCFG.wideShift ?? 140; // follow < 1: keep the whole row in frame
const LEAD = CAMCFG.lead ?? 200; // the focused word sits this many px right of the pivot (≈ frame centre)
const TR = { fx: [], fy: [], z: [], rx: [], ry: [], rz: [], bump: [] };
const key = (t, dur, ease, v) => {
  if (FLAT) { delete v.rx; delete v.ry; delete v.rz; } // straight display: never tilt or roll
  for (const k in v) TR[k].push([r3(t), r3(Math.max(0.04, dur)), ease, r3(v[k])]);
};
// first chorus row after a non-chorus row: zoom out on the "// chorus" label, then zoom in on the drop
const chorusEntry = new Set(CHORUS_ZOOM ? lyricRows.filter((r, i) => r.kind === "chorus" && (i === 0 || lyricRows[i - 1].kind !== "chorus")) : []);
const MOVE = SMOOTH ? [0.8, "power3.inOut"] : [0.6, "power3.inOut"];
const wordCols = []; // [t, colour]: the light under the line takes the colour of the word being sung
function focusPoints(r) { // words of a row with time, x range and colour
  const pts = [];
  if (r.type === "lyric") {
    let ci = 0;
    r.words.forEach((w, wi) => {
      const toks = r.tokens.filter((t) => t.word === wi);
      const n = toks.reduce((a, t) => a + t.text.length, 0);
      const core = toks.find((t) => !t.tail) ?? toks[0];
      const x0 = r.charX[ci] - advOf(core), x1 = r.charX[ci + n - 1];
      ci += n;
      pts.push({ t: w.start, end: w.end, x0, x1, big: w.big, col: core.cls !== "white" ? PAL[core.cls] : PAL[r.acc] });
    });
  } else {
    let k = 0, x = 0, cur = null;
    for (const tk of r.tokens) for (const ch of tk.text) {
      const a = advOf(tk);
      if (ch === " ") { if (cur) pts.push(cur); cur = null; x += a; continue; }
      if (!cur) cur = { t: r.charT[k], x0: x, col: PAL[tk.cls] };
      cur.x1 = x + a; cur.end = r.charT[k]; k++; x += a;
    }
    if (cur) pts.push(cur);
  }
  return pts;
}
const content = rows.filter((r) => r.type !== "blank" && r.charT.length);
const termY = rows.length * S.LH + 40;
const secIdx = {};
key(0, 0, "set", { fx: 420, fy: rows[0].y + S.BOX / 2, z: -560, rx: 27, ry: -28, rz: -15 }); // opening: wide & steep
content.forEach((r, i) => {
  const next = content[i + 1];
  let shot, dive = false;
  if (r.type === "lyric") {
    const kind = r.kind === "chorus" ? "chorus" : r.kind === "pre" ? "pre" : "verse";
    const k = (secIdx[kind] = (secIdx[kind] ?? -1) + 1);
    const [name, d] = SEQ[kind][k % SEQ[kind].length];
    shot = SHOTS[name]; dive = !!d;
  } else shot = r.title ? SHOTS.title : r.type === "comment" ? SHOTS.label : SHOTS.code;
  const isLabel = shot === SHOTS.label;
  const zoomOut = isLabel && next && chorusEntry.has(next); // "// chorus" before the drop: pull wide
  const zoomIn = chorusEntry.has(r);
  if (zoomOut) shot = SHOTS.wide ?? { z: -400, r: [0, 0, 0] };
  const s = sOf(shot.z), [rx, ry, rz] = shot.r;
  const pts = focusPoints(r);
  const fy = r.y + S.BOX / 2 + (shot.dy ?? 0);
  const fxOf = (p) => r.width / 2 + FOLLOW * ((p.x0 + p.x1) / 2 - r.width / 2) - LEAD / s;
  const ed = i === 0 ? 3.2 : zoomIn ? 0.75 : zoomOut ? 1.1 : MOVE[0]; // first line: long push-in from the opening wide
  if (zoomIn) { dive = false; key(r.act, ed, "expo.out", { fx: fxOf(pts[0]), fy, rx, ry, rz, z: shot.z + 160 }); }
  else key(r.act, ed, zoomOut ? "power2.inOut" : MOVE[1], { fx: zoomOut ? r.width / 2 - WIDE_SHIFT / s : fxOf(pts[0]), fy: zoomOut ? fy - S.LH : fy, rx, ry, rz, z: dive ? shot.z - 540 : shot.z });
  const t0 = pts[0].t, tEnd = Math.max(...pts.map((p) => p.end));
  let zFrom = r.act + ed;
  if (dive) { // start wide, dive into the line over its first words
    const dd = Math.max(0.8, pts[Math.min(2, pts.length - 1)].t - t0 + 0.25);
    key(t0, dd, "power2.inOut", { z: shot.z });
    zFrom = t0 + dd;
  }
  pts.forEach((p, k) => { // land on every word
    const nt = pts[k + 1]?.t ?? p.end + 0.5;
    if (!zoomOut && !(zoomIn && k === 0)) key(p.t - 0.04, clampN(nt - p.t, 0.28, 0.75), "power3.out", { fx: fxOf(p) });
    if (r.type === "lyric") { TR.bump.push([r3(p.t - 0.02), p.big ? 85 : 42]); wordCols.push([r3(p.t - 0.03), p.col]); }
  });
  const sung = tEnd - zFrom;
  if (sung > 0.4) key(zFrom, sung, "sine.inOut", { z: shot.z + 90 + Math.min(120, sung * 25) }); // slow push-in
  if (tEnd - r.act - ed > 0.4) key(r.act + ed, tEnd - r.act - ed, "sine.inOut", { rz: rz + 1.8, ry: ry + 2.5 }); // and roll
  // after the line: pull back to show the whole line; long gaps = slow orbit over the code
  const nextAt = next ? next.act : termAt;
  const gap = nextAt - tEnd;
  if (zoomOut) { // keep drifting out until the chorus zooms in
    if (gap > 0.3) key(r.act + ed, Math.max(0.3, nextAt - r.act - ed), "sine.inOut", { z: shot.z - 60 });
  } else if (isLabel && gap < 4) { // hold on the section title, keep pushing in, then cut straight into the line
    if (gap > 0.3) key(tEnd + 0.05, gap - 0.05, "sine.inOut", { z: shot.z + 220, rz: rz + 2.5, ry: ry + 3 });
  } else if (gap >= 0.9) {
    const wz = Math.min(shot.z - 430, -170), ws = sOf(wz);
    const pd = Math.min(1.4, gap - 0.15);
    key(tEnd + 0.12, pd, "power2.inOut", { fx: r.width / 2 - WIDE_SHIFT / ws, z: wz, rx: rx + 5, ry: ry - 6, rz: rz - 3.5 });
    let t = tEnd + 0.12 + pd, k = 0;
    while (gap > 6 && nextAt - t > 2.4) {
      const d = Math.min(3.2, nextAt - t - 0.3), odd = k % 2;
      key(t, d, "sine.inOut", { fx: r.width * (odd ? 0.72 : 0.28), fy: fy - S.LH * (k % 3), z: odd ? -580 : -330,
        rx: odd ? 27 : 19, ry: odd ? -29 : -11, rz: odd ? -14 : -5 });
      t += d; k++;
    }
  }
});
// outro: the terminal, then a slow push-in until the end
key(termAt, 1.4, "power3.inOut", { fx: S.CAM_X + 80, fy: termY + 200, z: -120, rx: 20, ry: -15, rz: -7 });
key(termAt + 1.4, DUR - termAt - 1.4, "sine.inOut", { z: 70, ry: -11, rz: -5.5 });
// a word bump = dolly in quickly, ease back
TR.bz = TR.bump.flatMap(([t, a]) => [[t, 0.1, "power2.out", a], [r3(t + 0.1), 0.45, "power2.inOut", 0]]);
delete TR.bump;
for (const k in TR) { // no overlapping tweens on a track: a newer key cuts the older one short
  const a = TR[k].sort((p, q) => p[0] - q[0]), out = [];
  for (let i = 0; i < a.length; i++) {
    const nx = a[i + 1];
    if (nx && nx[0] - a[i][0] < 0.02) continue;
    if (nx && a[i][0] + a[i][1] > nx[0]) a[i][1] = r3(nx[0] - a[i][0]);
    out.push(a[i]);
  }
  TR[k] = out;
}
// background parallax from the camera: far bokeh moves least, near bokeh most; dolly scales them
const PAR = { far: [0.07, 0.03, 0.12], mid: [0.14, 0.06, 0.3], near: [0.22, 0.1, 0.55] };
const fyMax = Math.max(...TR.fy.map((k) => k[3]));
const parallax = Object.fromEntries(Object.entries(PAR).map(([n, [kx, ky, kz]]) => [n, {
  h: Math.ceil(1700 + Math.max(0, H - 1080) + fyMax * ky + 120),
  bx: TR.fx.map(([t, d, e, v]) => [t, d, e, r3(-(v - 700) * kx)]),
  by: TR.fy.map(([t, d, e, v]) => [t, d, e, r3(-v * ky)]),
  bz: TR.z.map(([t, d, e, v]) => [t, d, e, r3(1 + Math.max(0, sOf(v) - 0.7) * kz)]),
}]));

// keyword pulses (chorus big words keep breathing on downbeats while their row is active)
const kwPulse = [];
for (const r of lyricRows) {
  if (r.kind !== "chorus") continue;
  r.words.forEach((w, wi) => {
    if (!w.big) return;
    const ts = beats.downbeats.filter((t) => t > w.end + 0.2 && t < r.prevAt).map(r3);
    if (ts.length) kwPulse.push([`r${r.n}w${wi}`, ts]);
  });
}

// autocomplete popups (decoration, never covering the lyric: they sit under the active line)
const POP_SETS = [
  ["load()", "play()", "tempo", "map()", "filter()"],
  ["map()", "filter()", "length", "toString()", "replace()"],
  ["then()", "value", "join()", "slice()", "play()"],
  ["slice()", "play()", "tempo", "map()", "filter()"],
  ["toString()", "replace()", "await", "then()", "value"],
];
const popups = [];
{
  const hdrRow = rows.find((r) => r.popupAfter);
  if (hdrRow) {
    const idx = hdrRow.tokens.slice(0, hdrRow.tokens.findIndex((t) => t.text === "load")).reduce((a, t) => a + t.text.replace(/ /g, "").length, 0);
    const t = hdrRow.charT[idx - 1];
    popups.push({ row: hdrRow.n, x: hdrRow.charX[idx - 1] + 10, y: hdrRow.y, show: r3(t + 0.05), hide: r3(hdrRow.charT[hdrRow.charT.length - 3] + 0.1), items: POP_SETS[0], sel: [[t + 0.05, 0]] });
  }
  const every = cfg.popupEvery ?? 3;
  lyricRows.forEach((r, i) => {
    if (i % every !== 1 || r.words.length < 3) return;
    const wi = 1;
    const ci = r.tokens.filter((t) => t.word !== undefined && t.word < wi).reduce((a, t) => a + t.text.length, 0);
    const x = r.charX[ci - 1] + S.FS * ADV;
    const show = r.words[wi].start, hide = Math.min(r.words[wi].end + 0.9, r.words[wi + 1].start + 0.6, r.prevAt - 0.2);
    if (hide - show < 0.6) return;
    const items = POP_SETS[1 + (popups.length % (POP_SETS.length - 1))];
    const sel = [];
    const bs = beats.beats.filter((t) => t > show && t < hide);
    bs.forEach((t, k) => sel.push([r3(t), (k + 1) % items.length]));
    popups.push({ row: r.n, x: r3(x), y: r.y, show: r3(show), hide: r3(hide), items, sel: [[show, 0], ...sel] });
  });
  // instrumental: a slow browse through suggestions
  for (const [a, b] of instWins.filter((w) => w[0] !== INTRO_END)) {
    const rr = rows.find((r) => r.type === "comment" && r.kind === "inst" && r.act > a - 3 && r.act < b);
    if (!rr) continue;
    const show = r3(rr.charT[rr.charT.length - 1] + 1.2), hide = r3(Math.min(b - 4.5, show + 9));
    if (hide - show < 2) continue;
    const bs = beats.downbeats.filter((t) => t > show && t < hide).map((t, k) => [r3(t), (k + 1) % 5]);
    popups.push({ row: rr.n, x: rr.width + 20, y: rr.y, show, hide, items: POP_SETS[3], sel: [[show, 0], ...bs] });
  }
}

// section moods for the background glow (0 = cool verse, 1 = warm chorus, 2 = bridge violet)
const moods = [];
for (const r of lyricRows) {
  const m = r.kind === "chorus" ? 1 : r.line.section.toLowerCase().startsWith("bridge") ? 2 : 0;
  if (!moods.length || moods[moods.length - 1][1] !== m) moods.push([r3(r.act - 1.2), m]);
}

// ---------- colour theme timeline (look.theme) ----------
// light verses -> dusk pre-chorus / bridge (darker step, then keeps dimming) -> dark chorus on the drop
// -> back to light after the chorus. [t, dur, theme, ease]
const themeKeys = [];
if (THEMED) {
  const thOf = (r) => (r.kind === "chorus" ? "dark" : r.kind === "pre" || /^bridge/i.test(r.line.section) ? "pre" : "light");
  const groups = [];
  for (const r of lyricRows) {
    const th = thOf(r), g = groups[groups.length - 1];
    if (g && g.th === th) g.rows.push(r); else groups.push({ th, rows: [r] });
  }
  themeKeys.push([0, 0, "light", "set"]);
  let free = 0; // the previous key ends here
  groups.forEach((g, gi) => {
    const a = g.rows[0], z = g.rows[g.rows.length - 1], prev = groups[gi - 1], nextG = groups[gi + 1];
    if (g.th === "dark") {
      const w = fx.wins.find(([wa, , we]) => a.line.start >= wa - 0.01 && a.line.start < we);
      const sw = r3(Math.max(free + 0.05, Math.min(w ? w[1] : a.line.start, a.line.start) - 0.06));
      themeKeys.push([sw, 0.2, "dark", "power2.out"]);
      free = w ? w[2] : z.line.end + 1.2;
    } else if (g.th === "pre") {
      const t0 = r3(Math.max(free + 0.05, a.act - 1.8)), d0 = 1.6;
      themeKeys.push([t0, d0, "dusk", "sine.inOut"]);
      const sw = nextG?.th === "dark" ? (fx.wins.find(([wa, , we]) => nextG.rows[0].line.start >= wa - 0.01 && nextG.rows[0].line.start < we)?.[1] ?? nextG.rows[0].line.start) - 0.1 : z.line.end;
      if (sw - (t0 + d0) > 0.6) themeKeys.push([r3(t0 + d0), r3(sw - t0 - d0 - 0.04), "dusk2", "sine.in"]);
      free = r3(sw - 0.02);
    } else {
      if (prev) { const t0 = r3(Math.max(free + 0.05, Math.min(free + 0.6, a.act - 2.0))); themeKeys.push([t0, 1.8, "light", "sine.inOut"]); free = t0 + 1.8; }
      free = Math.max(free, z.line.end);
    }
  });
}
const themeTab = Object.fromEntries(Object.keys(THEMES).map((k) => [k, themeVars(k)]));
const themeLt = Object.fromEntries(Object.entries(THEMES).map(([k, v]) => [k, v.lt]));

// ---------- HTML ----------
const colorCss = Object.entries(PAL).map(([k, v]) => `.c-${k}{color:${THEMED && THEMES.dark["--c-" + k] ? `var(--c-${k})` : v}}`).join("");
function rowHtml(r) {
  const parts = [];
  let wordOpen = null;
  const closeWord = () => { if (wordOpen !== null) { parts.push("</span>"); wordOpen = null; } };
  for (const tk of r.tokens) {
    if (tk.text === " " || /^ +$/.test(tk.text)) { closeWord(); parts.push(tk.text); continue; }
    if (tk.word !== undefined && !tk.tail) {
      closeWord();
      parts.push(`<span class="w${tk.big ? " big" : ""}" id="r${r.n}w${tk.word}">`);
      wordOpen = tk.word;
    } else if (tk.word === undefined) closeWord();
    const chars = [...tk.text].map((c) => (c === " " ? " " : `<i class="c-${tk.cls}">${esc(c)}</i>`)).join("");
    parts.push(chars);
    if (tk.tail) closeWord();
  }
  closeWord();
  const cls = ["row", `k-${r.kind}`, r.type === "lyric" ? "lyric" : "", r.title ? "title" : ""].filter(Boolean).join(" ");
  return `<div class="${cls}" id="r${r.n}" style="top:${r.y}px"><span class="ln" id="r${r.n}n" data-layout-ignore>${r.n}</span><div class="code" id="r${r.n}c">${parts.join("")}</div></div>`;
}
const popupHtml = popups.map((p, i) => {
  const items = p.items.map((it) => `<div class="pi"><span class="ico ${/\(\)$/.test(it) ? "fn" : "pr"}">${/\(\)$/.test(it) ? "f" : "v"}</span>${esc(it)}</div>`).join("");
  return `<div class="pop" id="pop${i}" data-layout-ignore style="left:${r3(p.x)}px;top:${r3(p.y + S.BOX + 6)}px"><div class="psel" id="pop${i}s"></div>${items}</div>`;
}).join("\n");

// terminal panel (outro), in the editor plane below the last row (termY: see camera director)
const termHtml = `<div id="term" style="top:${termY}px">
  <div class="ttabs" data-layout-ignore><span>PROBLEMS</span><span>OUTPUT</span><span>DEBUG CONSOLE</span><span class="on">TERMINAL</span><span>PORTS</span></div>
  <div class="tline" id="t1"><span class="c-green">~/lagu</span> <span class="c-white">$</span> <span id="t1cmd"></span></div>
  <div class="tline c-comment" id="t2">&gt; ${esc(cfg.slug ?? "lagu")}@1.0.0 play</div>
  <div class="tline" id="t3"><span class="c-blue">${esc((cfg.title || "").toLowerCase())}</span> <span class="c-comment">·</span> <span class="c-orange">${(DUR).toFixed(1)} dtk</span> <span class="c-comment">·</span> <span class="c-purple">48 kHz</span></div>
  <div class="tline" id="t4"><div class="tbar"><div id="tfill"></div></div><span id="tpct" class="c-green">0%</span></div>
</div>`;

const minimapBars = (() => { // deterministic pseudo-random bars
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const cols = ["blue", "pink", "green", "purple", "orange", "cyan", "white"];
  let html = "";
  for (let i = 0; i < 64; i++) {
    const w = 40 + Math.floor(rnd() * 210), x = Math.floor(rnd() * 3) * 22, c = cols[Math.floor(rnd() * cols.length)];
    html += `<div class="mb" style="top:${i * 22}px;left:${x}px;width:${w}px;background:${PAL[c]}"></div>`;
  }
  return html;
})();

// ---------- frame-edge lighting: start to end of the song ----------
// A light that runs round the four edges of the frame (two comets on a rotating conic gradient,
// masked to a sharp 4px ring + a soft band), corner light leaks, and the band pulsing on the beat.
// 90 deg per bar in the verses, 180 deg per bar in the chorus; brighter in the chorus windows.
const RIM = cfg.rim === false ? null : (cfg.rim ?? {});
let rimP = null;
if (RIM) {
  const lvl = RIM.level ?? 0.85, spd = RIM.speed ?? 1;
  const inCh = (t) => fx.wins.some(([, d, e]) => t >= d - 0.05 && t < e);
  const dbs = HITS.filter((h) => h.ty === 2 && h.t > 0.5 && h.t < DUR - 0.5);
  const gaps = dbs.slice(1).map((h, k) => h.t - dbs[k].t).sort((a, b) => a - b);
  const BAR = gaps[gaps.length >> 1] || 1.6;
  const spin = []; let ang = 0;
  const seg = (t0, t1, deg) => { const a1 = r3(ang + deg); spin.push([r3(t0), r3(t1 - t0), r3(ang), a1]); ang = a1; };
  if (dbs.length) {
    seg(0, dbs[0].t, (90 * spd * dbs[0].t) / BAR);
    dbs.forEach((h, k) => {
      const nx = dbs[k + 1]?.t, t1 = nx ?? DUR;
      seg(h.t, t1, (inCh(h.t) ? 180 : 90) * spd * (nx ? 1 : (t1 - h.t) / BAR));
    });
  } else seg(0, DUR, (90 * spd * DUR) / BAR);
  const band = [];
  for (const h of HITS) {
    if (h.t < 1.2 || h.t > DUR - 1.2) continue;
    const ch = inCh(h.t), st = Math.max(h.k, 0.6 * h.s, h.ty === 2 ? 0.5 : 0);
    if (h.ty === 2 || (ch && h.ty === 1 && st >= 0.35)) band.push([h.t, r3(Math.min(1, (ch ? 0.8 : 0.7) + 0.3 * st)), ch ? 0.62 : 0.45]);
  }
  band.forEach((b, i) => b.push(r3(Math.min(1.1, (band[i + 1]?.[0] ?? b[0] + 2) - b[0] - 0.02))));
  const cl = [[], [], [], []]; // TL, TR, BL, BR
  dbs.forEach((h, k) => {
    if (h.t < 1.2 || h.t > DUR - 1.2) return;
    const ch = inCh(h.t), st = Math.max(h.k, 0.6 * h.s, 0.4);
    for (const i of ch ? [0, 1, 2, 3] : k % 2 ? [0, 3] : [1, 2]) cl[i].push([h.t, r3(Math.min(1, (ch ? 0.75 : 0.5) + 0.35 * st))]);
  });
  const corner = [];
  cl.forEach((l, i) => l.forEach(([t, pk], j) => corner.push([i, t, pk, r3(Math.min(1.4, (l[j + 1]?.[0] ?? t + 3) - t - 0.02))])));
  const col = [...lyricRows.filter((r) => r.kind !== "chorus").map((r) => [r3(r.act), PAL[r.acc ?? "blue"]]), ...fx.wash].sort((a, b) => a[0] - b[0]);
  rimP = { lvl, spin, band, corner, col };
}

// ---------- rose petals (look.petals) ----------
// Baked petal sprites (scripts/make_petals.py) drift down the whole song: a far + mid layer behind the
// editor (bg), an extra "shower" layer that only shows in the chorus windows, a few big out-of-focus
// petals in front of the camera (editor front layer), and a burst of petals out of the frame centre
// on every chorus drop. Each petal falls (repeat), sways (yoyo), spins and flutters in 3D (rotX / rotY).
const PET = LOOK.petals ? { far: 22, mid: 16, shower: 18, front: 5, burst: 22, ...(LOOK.petals === true ? {} : LOOK.petals) } : null;
let petals = null;
if (PET) {
  let ps = 4242; const pr = () => ((ps = (ps * 16807) % 2147483647) / 2147483647);
  const mk = (n, [s0, s1], [T0, T1], op, imgs) => Array.from({ length: n }, (_, i) => {
    const T = r3(T0 + (T1 - T0) * pr()), t0 = r3((i / n) * T * 1.1 + pr() * 1.5);
    const sw = r3(30 + 90 * pr()), swT = r3(1.6 + 2.2 * pr());
    return { x: Math.round(-80 + (W + 160) * ((i + pr()) / n)), s: Math.round(s0 + (s1 - s0) * pr()), img: imgs[Math.floor(pr() * imgs.length)],
      T, t0, R: Math.max(0, Math.floor((DUR - t0) / T) - 1), sw, swT, swR: Math.max(0, Math.floor((DUR - t0) / swT) - 1),
      spT: r3(4 + 6 * pr()), dir: pr() < 0.5 ? -1 : 1, fxT: r3(0.9 + 1.4 * pr()), fyT: r3(1.3 + 1.8 * pr()), op, r0: Math.round(360 * pr()) };
  });
  const sharp = ["petal-0", "petal-1", "petal-2", "petal-3", "petal-4", "petal-5"], soft = ["petal-blur-0", "petal-blur-1", "petal-blur-2"];
  const burst = Array.from({ length: PET.burst }, (_, i) => {
    const a = (i / PET.burst) * Math.PI * 2 + pr() * 0.4, d = 520 + 760 * pr();
    return { img: sharp[i % sharp.length], s: Math.round(60 + 70 * pr()), dx: Math.round(Math.cos(a) * d * SX), dy: Math.round(Math.sin(a) * d * 0.7 * SY + 120 + 160 * pr()),
      rot: Math.round((pr() < 0.5 ? -1 : 1) * (300 + 420 * pr())), dur: r3(2.2 + 1.2 * pr()) };
  });
  petals = {
    far: mk(PET.far, [34, 56], [11, 17], 0.75, sharp), mid: mk(PET.mid, [60, 96], [8, 12], 0.95, sharp),
    shower: mk(PET.shower, [50, 90], [5.5, 8], 1, sharp), front: mk(PET.front, [190, 290], [5, 7.5], 0.8, soft),
    burst, drops: fx.wins.map(([, drop]) => drop), wins: fx.wins.map(([a, , e]) => [a, e]), H,
  };
}
const petalHtml = (list, id) => list.map((p, i) => `<div class="pt" id="${id}${i}" style="left:${p.x}px;width:${p.s}px;height:${p.s}px"><div class="pt-f" id="${id}${i}f"><div class="pt-i" id="${id}${i}i" style="background-image:url(assets/petals/${p.img}.png)"></div></div></div>`).join("");
const petalCss = `.pt{position:absolute;top:0;perspective:600px}.pt-f,.pt-i{position:absolute;inset:0}.pt-i{background-size:100% 100%;backface-visibility:visible}`;
// the same petal motion, used by both compositions
const petalJs = `function petalFall(tl, list, id, H) {
  list.forEach((p, i) => {
    const el = "#" + id + i, f = el + "f", im = el + "i";
    tl.set(el, { opacity: p.op, y: -p.s - 40 }, 0);
    tl.set(f, { rotation: p.r0 }, 0);
    tl.fromTo(el, { y: -p.s - 40 }, { y: H + 60, duration: p.T, ease: "none", repeat: p.R, immediateRender: false }, p.t0);
    tl.fromTo(el, { x: -p.sw }, { x: p.sw, duration: p.swT, ease: "sine.inOut", repeat: p.swR, yoyo: true, immediateRender: false }, p.t0);
    tl.fromTo(f, { rotation: p.r0 }, { rotation: p.r0 + 360 * p.dir, duration: p.spT, ease: "none", repeat: Math.max(0, Math.floor((P_DUR - p.t0) / p.spT) - 1), immediateRender: false }, p.t0);
    tl.fromTo(im, { rotationX: -65, rotationY: -25 }, { rotationX: 65, rotationY: 30, duration: p.fxT, ease: "sine.inOut", repeat: Math.max(0, Math.floor((P_DUR - p.t0) / p.fxT) - 1), yoyo: true, immediateRender: false }, p.t0);
  });
}`;
const MINI_X = Math.round(Math.max(...lyricRows.map((r) => r.width)) + 160); // minimap: right of the widest line
const P = {
  S, ADV, termAt, termY, DUR,
  rows: rows.map((r) => ({ n: r.n, y: r.y, act: r3(r.act), prevAt: r3(r.prevAt), oldAt: r3(r.oldAt), goneAt: r3(r.goneAt), type: r.type, kind: r.kind, acc: PAL[r.acc ?? "blue"], charT: r.charT, mode: r.charMode ?? [] })),
  caret, blink, streak, punches, camTr: TR, wordCols, halfBeats, kwPulse, popups: popups.map((p) => ({ show: p.show, hide: p.hide, sel: p.sel })),
  minimapWins, mmPulses, titleRow: rows.find((r) => r.title)?.n,
  titlePulses: beats.downbeats.filter((t) => t > 9.5 && t < 15).map(r3),
  fx: { wins: fx.wins, shake: fx.shake, cues: fx.cues, sweeps: fx.sweeps, wash: fx.wash },
  rim: rimP,
  flat: FLAT, smooth: SMOOTH, themed: THEMED, themeKeys, themeTab, kicks: fx.kicks,
  petals: petals && { front: petals.front, burst: petals.burst, drops: petals.drops, H, cx: Math.round(W / 2), cy: Math.round(H * 0.5) },
};

const fontFace = `@font-face{font-family:"JBM";src:url("assets/fonts/JetBrainsMono-700.woff2") format("woff2");font-weight:700;font-display:block}
@font-face{font-family:"JBM";src:url("assets/fonts/JetBrainsMono-400.woff2") format("woff2");font-weight:400;font-display:block}`;

const editorHtml = `<template>
<style>
${fontFace}
#root{position:absolute;inset:0;overflow:hidden;font-family:"JBM",monospace;font-weight:700;font-variant-ligatures:none}
#ed-stage{position:absolute;inset:0;perspective:1700px;perspective-origin:${S.PIVOT_X}px ${S.PIVOT_Y - 60}px}
#ed-punch{position:absolute;left:${S.PIVOT_X}px;top:${S.PIVOT_Y}px;width:0;height:0;transform-style:preserve-3d}
#ed-cam{position:absolute;left:0;top:0;width:0;height:0;transform-style:preserve-3d}
#ed-rig{position:absolute;left:0;top:0;width:0;height:0;transform-style:preserve-3d}
#ed-paper{position:absolute;left:0;top:0;width:0;height:0;--acc:${PAL.blue}}
.row{position:absolute;left:0;height:${S.BOX}px;width:2400px;opacity:0}
.ln{position:absolute;left:-150px;top:0;width:96px;text-align:right;font-size:${S.FS * 0.46}px;line-height:${S.BOX}px;color:${THEMED ? "var(--lnon);opacity:.42" : "#46506b"};font-weight:400}
.code{position:absolute;left:0;top:0;height:${S.BOX}px;line-height:${S.BOX}px;font-size:${S.FS}px;white-space:pre;
  -webkit-box-reflect:below -34px linear-gradient(to bottom,transparent 42%,rgba(0,0,0,.30));}
.code i{display:inline-block;font-style:normal;line-height:0;text-shadow:${THEMED
  ? "0 0 2px color-mix(in srgb,#fff var(--hw),transparent),0 0 22px color-mix(in srgb,currentColor var(--gp),transparent),0 4px 14px color-mix(in srgb,#0a1020 var(--sw),transparent)"
  : "0 0 2px rgba(255,255,255,.25),0 0 22px currentColor"};opacity:0}
.code .w{display:inline-block;line-height:0}
.code .w.big{font-size:${KW_SCALE}em}
.code .w.big i{text-shadow:${THEMED
  ? "0 0 3px color-mix(in srgb,#fff calc(var(--hw) * 2),transparent),0 0 30px color-mix(in srgb,currentColor var(--gp),transparent),0 0 60px color-mix(in srgb,currentColor var(--gp),transparent),0 5px 18px color-mix(in srgb,#0a1020 var(--sw),transparent)"
  : "0 0 3px rgba(255,255,255,.5),0 0 30px currentColor,0 0 60px currentColor"}}
.code i.c-comment{text-shadow:none;font-weight:400}
.row.k-gap .code i.c-comment,.row.k-inst .code i.c-comment,.row.k-outro .code i.c-comment{color:${THEMED ? "var(--lab)" : "#9fb0dc"};text-shadow:0 0 16px rgba(110,160,255,${THEMED ? ".3" : ".55"})}
${SMOOTH ? ".row{transform-origin:0 50%}" : ""}
#ed-th{position:absolute;inset:0}
.row.title .c-orange{text-shadow:0 0 3px rgba(255,255,255,.5),0 0 30px currentColor}
${colorCss}
#ed-bar{position:absolute;left:-200px;top:0;width:3000px;height:${S.BOX + 20}px;
  background:linear-gradient(180deg,rgba(130,160,225,.20),rgba(70,95,150,.09) 62%,rgba(20,30,60,0));
  border-top:2px solid rgba(165,195,255,.55);box-shadow:0 -3px 22px rgba(80,150,255,.28)}
#ed-barflash{position:absolute;left:0;top:-2px;width:100%;height:2px;background:#d6e6ff;box-shadow:0 0 18px #8fc2ff;opacity:0}
#ed-streak{position:absolute;left:0;top:0;width:0;height:0}
#ed-streak .core{position:absolute;left:-420px;top:-4px;width:840px;height:8px;border-radius:8px;
  background:radial-gradient(ellipse at center,#ffffff 0%,var(--acc) 22%,rgba(0,0,0,0) 70%)}
#ed-streak .spill{position:absolute;left:-620px;top:2px;width:1240px;height:280px;
  background:radial-gradient(ellipse 50% 100% at 50% 0%,var(--acc) 0%,rgba(0,0,0,0) 100%);opacity:.4}
#ed-streak .halo{position:absolute;left:-260px;top:-46px;width:520px;height:92px;border-radius:50%;
  background:radial-gradient(ellipse at center,var(--acc) 0%,rgba(0,0,0,0) 68%);opacity:.32}
#ed-caret{position:absolute;left:0;top:0;width:9px;height:${S.FS * 0.98}px;background:var(--acc);border-radius:2px;
  box-shadow:0 0 14px var(--acc),0 0 4px #fff;opacity:0}
.pop{position:absolute;width:360px;padding:8px 0;background:${THEMED ? "var(--popbg)" : "rgba(20,26,44,.94)"};border:1px solid ${THEMED ? "var(--popb)" : "rgba(120,145,200,.35)"};border-radius:${THEMED ? 16 : 10}px;
  box-shadow:0 18px 40px rgba(0,0,0,${THEMED ? ".22" : ".45"});font-size:28px;font-weight:400;color:${THEMED ? "var(--popc)" : "#c9d4f2"};opacity:0}
.pi{position:relative;height:44px;line-height:44px;padding-left:62px;white-space:pre}
.ico{position:absolute;left:16px;top:9px;width:26px;height:26px;line-height:26px;text-align:center;border-radius:5px;font-size:18px;font-weight:700;color:#fff}
.ico.fn{background:#8b5cf6}.ico.pr{background:#2f80ed}
.psel{position:absolute;left:4px;top:8px;width:352px;height:44px;border-radius:6px;background:rgba(70,115,215,.45);border:1px solid rgba(140,180,255,.45)}
#ed-mini{position:absolute;left:${MINI_X}px;top:0;width:300px;height:1420px;opacity:0}
#ed-minis{position:absolute;left:0;top:0;width:300px;height:1420px}
.mb{position:absolute;height:9px;border-radius:5px;opacity:.78}
#ed-mscan{position:absolute;left:-20px;top:0;width:340px;height:120px;background:linear-gradient(180deg,rgba(255,255,255,0),rgba(170,210,255,.22),rgba(255,255,255,0))}
#term{position:absolute;left:-200px;width:2200px;height:560px;background:rgba(10,14,26,.82);border-top:2px solid rgba(120,150,210,.45);opacity:0;font-size:40px;font-weight:400}
.ttabs{height:84px;line-height:84px;padding-left:60px;font-size:26px;letter-spacing:.12em;color:#6c7899}
.ttabs span{margin-right:56px}.ttabs .on{color:#dfe8ff;border-bottom:3px solid ${PAL.blue};padding-bottom:10px}
.tline{height:80px;line-height:80px;padding-left:60px;color:#dfe8ff;white-space:pre;opacity:0}
.tbar{display:inline-block;vertical-align:middle;width:900px;height:22px;border-radius:11px;background:rgba(255,255,255,.08);margin-right:30px;overflow:hidden}
#tfill{width:100%;height:100%;background:linear-gradient(90deg,${PAL.green},${PAL.cyan});transform-origin:0 50%}
#ed-vig{position:absolute;inset:0;background:radial-gradient(ellipse at 45% 52%,rgba(0,0,0,0) 45%,${THEMED ? "var(--vig)" : "rgba(2,4,10,.72)"} 100%)}
#fx-sweep{position:absolute;left:-1500px;top:-220px;width:760px;height:${H + 440}px}
#fx-sweep i{position:absolute;inset:0;transform:skewX(-24deg);background:linear-gradient(90deg,rgba(255,255,255,0),rgba(190,220,255,.10) 40%,rgba(235,245,255,.26) 50%,rgba(190,220,255,.10) 60%,rgba(255,255,255,0))}
#fx-ring{position:absolute;left:${S.PIVOT_X - 300}px;top:${S.PIVOT_Y + 20 - 300}px;width:600px;height:600px;border-radius:50%;border:5px solid rgba(210,232,255,.92);
  box-shadow:0 0 40px rgba(110,180,255,.85),inset 0 0 40px rgba(110,180,255,.6);opacity:0}
#fx-flare{position:absolute;left:-340px;top:${S.PIVOT_Y + 20 - 45}px;width:2600px;height:90px;opacity:0;
  background:radial-gradient(ellipse 50% 50% at 50% 50%,rgba(255,255,255,.95) 0%,rgba(140,200,255,.6) 7%,rgba(80,140,255,.16) 30%,rgba(0,0,0,0) 70%)}
#fx-edge{position:absolute;inset:0;opacity:0}
#fx-edge-i{position:absolute;inset:0;--lc:${PAL.blue};opacity:.45;background:radial-gradient(ellipse at 45% 52%,rgba(0,0,0,0) 50%,var(--lc) 140%)}
#fx-flash{position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse at 42% 52%,rgba(240,247,255,.96) 0%,rgba(150,195,255,.6) 40%,rgba(60,110,230,.28) 75%,rgba(0,0,0,0) 100%)}
#fx-rim{position:absolute;inset:0;opacity:0;--rc:${PAL.blue}}
#fx-rim .rb,#fx-rim .rl{position:absolute;inset:0;overflow:hidden}
#fx-rim .rb{opacity:.45;-webkit-mask-image:linear-gradient(to right,#000,rgba(0,0,0,0) ${RIM?.band ?? 140}px,rgba(0,0,0,0) calc(100% - ${RIM?.band ?? 140}px),#000),linear-gradient(to bottom,#000,rgba(0,0,0,0) ${RIM?.band ?? 140}px,rgba(0,0,0,0) calc(100% - ${RIM?.band ?? 140}px),#000);
  mask-image:linear-gradient(to right,#000,rgba(0,0,0,0) ${RIM?.band ?? 140}px,rgba(0,0,0,0) calc(100% - ${RIM?.band ?? 140}px),#000),linear-gradient(to bottom,#000,rgba(0,0,0,0) ${RIM?.band ?? 140}px,rgba(0,0,0,0) calc(100% - ${RIM?.band ?? 140}px),#000)}
#fx-rim .rf{position:absolute;inset:0;background:var(--rc);opacity:.5}
#fx-rim .rl{padding:6px;box-sizing:border-box;opacity:1;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;
  mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
#fx-rim .rim-spin{position:absolute;left:${W / 2 - 1200}px;top:${H / 2 - 1200}px;width:2400px;height:2400px;
  background:conic-gradient(from 0deg,rgba(0,0,0,0) 0deg,var(--rc) 66deg,#fff 78deg,rgba(0,0,0,0) 82deg,rgba(0,0,0,0) 180deg,${PAL.pink} 246deg,#fff 258deg,rgba(0,0,0,0) 262deg)}
#fx-rim .ck{position:absolute;width:1300px;height:950px;margin:-475px 0 0 -650px;opacity:0;
  background:radial-gradient(ellipse 50% 50% at 50% 50%,rgba(255,255,255,.9) 0%,var(--rc) 18%,rgba(0,0,0,0) 100%)}
#ed-fade{position:absolute;inset:0;background:${THEMED ? "#f4f7fc" : "#000"}}
${petals ? petalCss + "#ed-pet,#ed-burst{position:absolute;inset:0;overflow:hidden}" : ""}
</style>
<div id="root" data-composition-id="editor" data-width="${W}" data-height="${H}" data-layout-allow-overflow data-layout-allow-overlap>
<div id="ed-th" data-layout-ignore>
  <div id="ed-stage">
    <div id="ed-punch"><div id="ed-cam"><div id="ed-rig">
      <div id="ed-paper">
        <div id="ed-mini"><div id="ed-minis">${minimapBars}</div><div id="ed-mscan"></div></div>
        <div id="ed-bar"><div id="ed-barflash"></div></div>
${rows.map(rowHtml).join("\n")}
        <div id="ed-streak"><div class="spill"></div><div class="halo"></div><div class="core"></div></div>
        <div id="ed-caret"></div>
${popupHtml}
${termHtml}
      </div>
    </div></div></div>
  </div>
${petals ? `  <div id="ed-pet" data-layout-ignore>${petalHtml(petals.front, "pf")}</div>
  <div id="ed-burst" data-layout-ignore>${petals.burst.map((b, i) => `<div class="pt" id="pb${i}" style="left:${Math.round(W / 2 - b.s / 2)}px;top:${Math.round(H * 0.5 - b.s / 2)}px;width:${b.s}px;height:${b.s}px;opacity:0"><div class="pt-f"><div class="pt-i" id="pb${i}i" style="background-image:url(assets/petals/${b.img}.png)"></div></div></div>`).join("")}</div>
` : ""}  <div id="fx-sweep" data-layout-ignore><i></i></div>
  <div id="fx-flare" data-layout-ignore></div>
  <div id="fx-ring" data-layout-ignore></div>
  <div id="ed-vig" data-layout-ignore></div>
  <div id="fx-edge" data-layout-ignore><div id="fx-edge-i" data-layout-ignore></div></div>
${rimP ? `  <div id="fx-rim" data-layout-ignore>
    <div class="rb" id="rim-b" data-layout-ignore><div class="rf" data-layout-ignore></div><div class="rim-spin" data-layout-ignore></div></div>
    <div class="rl" data-layout-ignore><div class="rim-spin" data-layout-ignore></div></div>
    <div class="ck" id="rim-c0" style="left:0;top:0" data-layout-ignore></div><div class="ck" id="rim-c1" style="left:${W}px;top:0" data-layout-ignore></div>
    <div class="ck" id="rim-c2" style="left:0;top:${H}px" data-layout-ignore></div><div class="ck" id="rim-c3" style="left:${W}px;top:${H}px" data-layout-ignore></div>
  </div>
` : ""}  <div id="fx-flash" data-layout-ignore></div>
  <div id="ed-fade" data-layout-ignore></div>
</div>
</div>
<script>
(function () {
const P = ${JSON.stringify(P)};
const S = P.S;
const q = (s) => document.querySelector(s);
const tl = gsap.timeline({ paused: true });${CLAMP0}
const paper = q("#ed-paper"), rig = q("#ed-rig"), punch = q("#ed-punch"), camEl = q("#ed-cam");

// camera director: shot / word-focus tracks (each track is a chain of non-overlapping tweens)
tl.set(camEl, { transformOrigin: "0px 0px" }, 0);
tl.set(rig, { transformOrigin: "0px 0px" }, 0);
tl.set(punch, { scale: 0.9 }, 0);
tl.to(punch, { scale: 1, duration: 5, ease: "power2.out" }, 0.3);
const TGT = { fx: [paper, "x", -1], fy: [paper, "y", -1], z: [camEl, "z", 1], rx: [camEl, "rotationX", 1],
  ry: [camEl, "rotationY", 1], rz: [camEl, "rotation", 1], bz: [rig, "z", 1] };
for (const [k, [el, prop, sg]] of Object.entries(TGT)) {
  for (const [t, d, e, v] of P.camTr[k]) {
    if (e === "set") tl.set(el, { [prop]: sg * v }, t);
    else tl.to(el, { [prop]: sg * v, duration: d, ease: e }, t);
  }
}
// handheld: the rig never stands still (three incommensurate slow sways)
if (P.flat) { // straight display: drift by translation only, never tilt
  for (let t = 0, k = 0; t < P.DUR; t += 2.9, k++) tl.to(rig, { x: k % 2 ? 7 : -7, duration: 2.9, ease: "sine.inOut" }, t);
  for (let t = 0, k = 0; t < P.DUR; t += 3.7, k++) tl.to(rig, { y: k % 2 ? 5 : -5, duration: 3.7, ease: "sine.inOut" }, t);
} else {
  for (let t = 0, k = 0; t < P.DUR; t += 2.9, k++) tl.to(rig, { rotationX: k % 2 ? 0.9 : -0.9, duration: 2.9, ease: "sine.inOut" }, t);
  for (let t = 0, k = 0; t < P.DUR; t += 3.7, k++) tl.to(rig, { rotationY: k % 2 ? 1.3 : -1.3, duration: 3.7, ease: "sine.inOut" }, t);
  for (let t = 0, k = 0; t < P.DUR; t += 4.3, k++) tl.to(rig, { rotation: k % 2 ? 0.6 : -0.6, duration: 4.3, ease: "sine.inOut" }, t);
}
// colour theme: light verse -> dusk pre-chorus -> dark chorus (every colour is a CSS variable on #ed-th)
if (P.themed) for (const [t, d, name, e] of P.themeKeys) {
  if (e === "set") tl.set("#ed-th", P.themeTab[name], t);
  else tl.to("#ed-th", { ...P.themeTab[name], duration: d, ease: e }, t);
}
// light under the line follows the colour of the word being sung (caret too)
for (const [t, c] of P.wordCols) tl.to(paper, { "--acc": c, duration: 0.2, ease: "power1.out" }, t);

// rows: active -> previous -> old -> gone
const bar = q("#ed-bar");
for (const r of P.rows) {
  const el = q("#r" + r.n), ln = q("#r" + r.n + "n");
  const dim = r.type === "lyric" ? 0.42 : 0.3;
  if (P.smooth) { // iOS-like: rise out of a soft blur, settle; older lines shrink back and soften
    const dIn = Math.max(0.3, Math.min(0.85, r.prevAt - r.act - 0.02));
    tl.fromTo(el, { opacity: 0, y: 38, scale: 0.965, filter: "blur(9px)" }, { opacity: 1, y: 0, scale: 1, filter: "blur(0px)", duration: dIn, ease: "expo.out" }, r.act);
    tl.to(el, { opacity: dim, y: 0, scale: 0.975, filter: "blur(1.2px)", duration: Math.max(0.2, Math.min(0.7, r.oldAt - r.prevAt - 0.02)), ease: "power3.out" }, r.prevAt);
    tl.to(el, { opacity: 0.1, scale: 0.95, filter: "blur(3.5px)", duration: Math.max(0.2, Math.min(0.7, r.goneAt - r.oldAt - 0.02)), ease: "power3.out" }, r.oldAt);
    tl.to(bar, { y: r.y + S.BASE + 4, duration: 0.75, ease: "expo.inOut" }, r.act);
  } else {
    tl.fromTo(el, { opacity: 0, x: -18 }, { opacity: 1, x: 0, duration: 0.45, ease: "power2.out" }, r.act);
    tl.set(el, { filter: "blur(0px)" }, r.act);
    tl.to(el, { opacity: dim, filter: "blur(1.2px)", duration: 0.4 }, r.prevAt);
    tl.to(el, { opacity: 0.1, filter: "blur(3.5px)", duration: 0.5 }, r.oldAt);
    tl.to(bar, { y: r.y + S.BASE + 4, duration: 0.55, ease: "power3.inOut" }, r.act);
  }
  if (P.themed) { tl.set(ln, { opacity: 1 }, r.act); tl.set(ln, { opacity: 0.42 }, r.prevAt); }
  else { tl.set(ln, { color: "#a9b8de" }, r.act); tl.set(ln, { color: "#46506b" }, r.prevAt); }
  tl.set(paper, { "--acc": r.acc }, r.act);
  tl.to(el, { opacity: 0, duration: 0.6 }, r.goneAt);
  tl.set(el, { filter: "none" }, r.goneAt + 0.65);
  const chars = el.querySelectorAll(".code i");
  r.charT.forEach((t, k) => {
    const c = chars[k]; if (!c) return;
    const m = r.mode[k] ?? 3;
    if (m === 0) tl.fromTo(c, { opacity: 0, y: P.smooth ? 20 : 16, scale: P.smooth ? 0.9 : 1 }, { opacity: 1, y: 0, scale: 1, duration: P.smooth ? 0.36 : 0.2, ease: P.smooth ? "power3.out" : "power2.out" }, t);
    else if (m === 1) tl.fromTo(c, { opacity: 0, scale: 1.6 }, { opacity: 1, scale: 1, duration: 0.18, ease: "power3.out" }, t);
    else if (m === 2) tl.fromTo(c, { opacity: 0, scale: 0.2, y: 10 }, { opacity: 1, scale: 1, y: 0, duration: 0.32, ease: "back.out(2.6)" }, t);
    else tl.set(c, { opacity: 1 }, t);
  });
}
// caret + blink + light streak
const caret = q("#ed-caret");
for (const [t, x, y] of P.caret) tl.set(caret, { x: x + 3, y: y + S.BASE - S.FS * 0.83 }, t);
for (const [t, o] of P.blink) tl.set(caret, { opacity: o }, t);
const streak = q("#ed-streak");
for (const [t, d, x] of P.streak) tl.to(streak, { x: x, duration: d, ease: "none" }, t);
for (const r of P.rows) tl.to(streak, { y: r.y + S.BASE + 4, duration: 0.55, ease: "power3.inOut" }, r.act);

// chorus: beat punches, bar flash, keyword breathing
if (P.kicks.length) { // DJ bass: the whole frame pumps on every kick, harder on the drop
  const drops = P.fx.wins.map((w) => w[1]);
  const pumps = [...P.kicks.map(([t, k, d]) => [t, 1.012 + 0.03 * k, d]), ...drops.map((t) => [t, 1.09, 1.1])].sort((a, b) => a[0] - b[0]);
  pumps.forEach(([t, sc, d], i) => {
    const nx = pumps[i + 1]?.[0] ?? t + 2;
    if (i > 0 && t - pumps[i - 1][0] < 0.03) return;
    tl.set(punch, { scale: sc }, t - 0.02);
    tl.to(punch, { scale: 1, duration: Math.max(0.08, Math.min(d, nx - t - 0.03)), ease: "power3.out" }, t - 0.01);
  });
  for (const t of P.punches) tl.fromTo("#ed-barflash", { opacity: 1 }, { opacity: 0, duration: 0.45, ease: "power2.out", immediateRender: false }, t - 0.03);
} else for (const t of P.punches) {
  const drop = P.fx.wins.some((w) => Math.abs(w[1] - (t - 0.03)) < 0.06);
  tl.set(punch, { scale: drop ? 1.085 : 1.032 }, t - 0.03);
  tl.to(punch, { scale: 1, duration: drop ? 1.1 : 0.5, ease: "power2.out" }, t);
  tl.fromTo("#ed-barflash", { opacity: 1 }, { opacity: 0, duration: 0.45, ease: "power2.out", immediateRender: false }, t - 0.03);
}
for (const t of P.halfBeats) tl.fromTo("#ed-streak .halo", { opacity: 0.6 }, { opacity: 0.32, duration: 0.35, ease: "power1.out", immediateRender: false }, t - 0.03);
for (const [id, ts] of P.kwPulse) {
  const w = q("#" + id);
  for (const t of ts) { tl.set(w, { scale: 1.1, transformOrigin: "50% 60%" }, t - 0.03); tl.to(w, { scale: 1, duration: 0.45, ease: "power2.out" }, t); }
}
// title string glows on intro downbeats
if (P.titleRow) {
  for (const t of P.titlePulses) tl.fromTo("#r" + P.titleRow + " .code", { scale: 1.04, transformOrigin: "0% 50%" }, { scale: 1, duration: 0.6, ease: "power2.out", immediateRender: false }, t - 0.03);
}
// autocomplete popups
P.popups.forEach((p, i) => {
  const el = q("#pop" + i), s = q("#pop" + i + "s");
  tl.fromTo(el, { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: 0.18, ease: "power2.out" }, p.show);
  for (const [t, k] of p.sel) tl.set(s, { y: k * 44 }, t);
  tl.to(el, { opacity: 0, duration: 0.2 }, p.hide);
});
// minimap (chorus + instrumental)
const mini = q("#ed-mini");
for (const r of P.rows) tl.to(mini, { y: r.y - 640, duration: 0.55, ease: "power3.inOut" }, r.act);
for (const [a, b] of P.minimapWins) {
  tl.fromTo(mini, { opacity: 0, x: 120 }, { opacity: 0.42, x: 0, duration: 0.9, ease: "power3.out", immediateRender: false }, a);
  tl.fromTo("#ed-minis", { y: 0 }, { y: -420, duration: b - a, ease: "none", immediateRender: false }, a);
  tl.to(mini, { opacity: 0, x: 120, duration: 0.8, ease: "power2.in" }, b - 0.8);
}
for (const t of P.mmPulses) tl.fromTo("#ed-mscan", { y: -120 }, { y: 1420, duration: 1.2, ease: "power1.in", immediateRender: false }, t - 0.03);

// chorus: concert lighting (front layer) + camera shake on the music's hits
const F = P.fx, stage = q("#ed-stage");
function burst(t, k) {
  tl.fromTo("#fx-ring", { scale: 0.2, opacity: 0.9 }, { scale: 2.6 * k, opacity: 0, duration: 0.85, ease: "power2.out", immediateRender: false }, t);
  tl.fromTo("#fx-flare", { scaleX: 0.25, opacity: 1 }, { scaleX: 1.5, opacity: 0, duration: 0.75, ease: "power2.out", immediateRender: false }, t);
}
for (const [a, drop, end] of F.wins) {
  tl.fromTo("#ed-vig", { opacity: 1 }, { opacity: 0.6, duration: drop - a, ease: "power1.in", immediateRender: false }, a);
  tl.to("#ed-vig", { opacity: 1, duration: 1.6, ease: "sine.inOut" }, end);
  tl.fromTo("#fx-flash", { opacity: 0 }, { opacity: 0.14, duration: drop - a, ease: "power2.in", immediateRender: false }, a); // riser
  tl.fromTo("#fx-flash", { opacity: 0.85 }, { opacity: 0, duration: 1.2, ease: "power2.out", immediateRender: false }, drop); // the drop
  tl.fromTo("#fx-edge", { opacity: 0 }, { opacity: 1, duration: 0.4, immediateRender: false }, drop);
  tl.to("#fx-edge", { opacity: 0, duration: 1.4 }, end);
  burst(drop, 1.25);
}
for (const t of F.cues) burst(t, 1);
for (const [t, c] of F.wash) {
  tl.set("#fx-edge-i", { "--lc": c }, t - 0.02);
  tl.fromTo("#fx-edge-i", { opacity: 1 }, { opacity: 0.42, duration: 1.2, ease: "power2.out", immediateRender: false }, t - 0.02);
}
for (const t of F.sweeps) tl.fromTo("#fx-sweep", { x: 0 }, { x: 3900, duration: 1.15, ease: "power1.inOut", immediateRender: false }, t);
for (const [t, x, y, r] of F.shake) { // jolt -> rebound -> settle, all inside one eighth note (0.2 s)
  tl.set(stage, { x, y, rotation: r }, t - 0.01);
  tl.to(stage, { x: -x * 0.5, y: -y * 0.5, rotation: -r * 0.5, duration: 0.055, ease: "sine.inOut" }, t + 0.025);
  tl.to(stage, { x: x * 0.2, y: y * 0.2, rotation: r * 0.2, duration: 0.05, ease: "sine.inOut" }, t + 0.08);
  tl.to(stage, { x: 0, y: 0, rotation: 0, duration: 0.05, ease: "sine.out" }, t + 0.13);
}

// outro terminal
const T = P.termAt;
tl.to(bar, { opacity: 0, duration: ${oq("0.6")} }, T);
tl.to(streak, { opacity: 0, duration: ${oq("0.6")} }, T);
tl.fromTo("#term", { opacity: 0, y: 80 }, { opacity: 1, y: 0, duration: ${oq("0.9")}, ease: "power3.out" }, T + ${oq("0.3")});
tl.fromTo("#t1", { opacity: 0 }, { opacity: 1, duration: ${oq("0.2")} }, T + ${oq("1.0")});
const cmd = "npm run play"; const cmdEl = q("#t1cmd");
for (let k = 1; k <= cmd.length; k++) tl.set(cmdEl, { textContent: cmd.slice(0, k) }, T + ${oq("1.3")} + k * ${oq("0.07")});
tl.set(caret, { opacity: 0 }, T + ${oq("0.2")});
const t2 = T + ${oq("1.3")} + cmd.length * ${oq("0.07")} + ${oq("0.4")};
tl.fromTo("#t2", { opacity: 0 }, { opacity: 1, duration: ${oq("0.2")} }, t2);
tl.fromTo("#t3", { opacity: 0 }, { opacity: 1, duration: ${oq("0.2")} }, t2 + ${oq("0.5")});
tl.fromTo("#t4", { opacity: 0 }, { opacity: 1, duration: ${oq("0.2")} }, t2 + ${oq("1.0")});
const fillA = t2 + ${oq("1.0")}, fillB = P.DUR - ${oq("1.6")}, pct = q("#tpct");
tl.fromTo("#tfill", { scaleX: 0 }, { scaleX: 1, duration: fillB - fillA, ease: "none" }, fillA);
for (let k = 1; k <= 100; k++) tl.set(pct, { textContent: k + "%" }, fillA + (fillB - fillA) * k / 100);

// frame-edge lighting, whole song: comets round the edges, band pulse on the beat, corner leaks
const R = P.rim;
if (R) {
  tl.fromTo("#fx-rim", { opacity: 0 }, { opacity: R.lvl, duration: 2.2, ease: "power1.inOut", immediateRender: false }, 0.4);
  for (const [a, drop, end] of F.wins) {
    tl.fromTo("#fx-rim", { opacity: R.lvl }, { opacity: 1, duration: drop - a, ease: "power2.in", immediateRender: false }, a);
    tl.fromTo("#fx-rim", { opacity: 1 }, { opacity: R.lvl, duration: 1.6, ease: "sine.inOut", immediateRender: false }, end);
  }
  for (const [t, d, a0, a1] of R.spin) tl.fromTo("#fx-rim .rim-spin", { rotation: a0 }, { rotation: a1, duration: d, ease: "none", immediateRender: false }, t);
  for (const [t, pk, base, d] of R.band) tl.fromTo("#rim-b", { opacity: pk }, { opacity: base, duration: d, ease: "power2.out", immediateRender: false }, t - 0.03);
  for (const [i, t, pk, d] of R.corner) tl.fromTo("#rim-c" + i, { opacity: pk }, { opacity: 0, duration: d, ease: "power2.out", immediateRender: false }, t - 0.03);
  for (const [t, c] of R.col) tl.set("#fx-rim", { "--rc": c }, t);
}

// rose petals: big soft petals drifting in front of the camera + a burst out of the centre on each drop
if (P.petals) {
  const P_DUR = P.DUR;
  ${petalJs}
  petalFall(tl, P.petals.front, "pf", P.petals.H);
  P.petals.drops.forEach((t, k) => P.petals.burst.forEach((b, i) => {
    const el = "#pb" + i, ir = k === 0;
    tl.fromTo(el, { x: 0, y: 0, scale: 0.25, rotation: 0 }, { x: b.dx, y: b.dy, scale: 1.25, rotation: b.rot, duration: b.dur, ease: "power3.out", immediateRender: ir }, t - 0.02);
    tl.fromTo(el, { opacity: 1 }, { opacity: 0, duration: b.dur, ease: "power2.in", immediateRender: false }, t - 0.02);
    tl.fromTo(el + "i", { rotationX: 0 }, { rotationX: 540, duration: b.dur, ease: "power1.out", immediateRender: false }, t - 0.02);
  }));
  P.petals.burst.forEach((b, i) => tl.set("#pb" + i, { opacity: 0 }, 0));
}
// fades
tl.fromTo("#ed-fade", { opacity: 1 }, { opacity: 0, duration: ${first < 2 ? 0.3 : 1.6}, ease: "power2.out" }, ${first < 2 ? 0 : 0.15});
if (P.themed) tl.set("#ed-fade", { backgroundColor: "#000" }, 2);
tl.to("#ed-fade", { opacity: 1, duration: 1.6, ease: "power2.in" }, P.DUR - 1.75);
tl.set({}, {}, P.DUR);
window.__timelines["editor"] = tl;
})();
</script>
</template>
`;

// ---------- background scene ----------
// Bokeh is baked into 6 PNGs (scripts/make_bokeh.py): far/mid/near layers, A/B variants that
// cross-fade to twinkle. Each layer drifts with its own parallax speed.
const BOK = [ // [layer, drift x, drift y, twinkle period, opacity]
  ["far", -90, -120, 3.2, 0.9], ["mid", -160, -190, 4.6, 0.8], ["near", -260, -240, 6.4, 0.7],
];
// ambient lighting outside the chorus: a few beams sweep slowly (4 bars), pump gently on strong
// downbeats; the top wash takes the colour of each verse line. Chorus windows take over from this.
const AMB = LIGHTS?.ambient ?? 0.32;
const nearChorus = (t, pad = 1.6) => fx.wins.some(([a, , e]) => t > a - pad && t < e + pad);
const ambMoves = [], ambPulse = [], ambWash = [];
if (LIGHTS) {
  const dbs = HITS.filter((h) => h.ty === 2 && h.t > 2 && h.t < termAt - 2);
  dbs.forEach((h, k) => {
    if (k % 4 === 0 && !nearChorus(h.t, 3.5)) ambMoves.push([h.t, r3(Math.min(6.4, (dbs[k + 4]?.t ?? h.t + 6.4) - h.t)), (k / 4) % 2]);
    const st = Math.max(h.k, 0.6 * h.s);
    if (st >= 0.35 && !nearChorus(h.t)) ambPulse.push([h.t, r3(0.55 + 0.35 * st)]);
  });
  for (const r of lyricRows) if (r.kind !== "chorus") ambWash.push([r3(r.act), PAL[r.acc]]);
}
const bgP = { DUR, moods, punches, BOK, AMB, ambMoves, ambPulse, ambWash, termAt, par: parallax, petals,
  themed: THEMED, themeKeys, themeLt, bass: BASS ? { kicks: fx.kicks, eq: fx.eq, rings: fx.rings } : null,
  fx: { ...fx, cues: undefined, sweeps: undefined, shake: fx.shake.map(([t, x, y, r]) => [t, r3(x * 0.45), r3(y * 0.45), r3(r * 0.45)]),
    BEAMS: BEAMS.map((b) => ({ open: b.open, closed: b.closed })), LZ } };
const beamHtml = BEAMS.map((b, i) => `      <div class="beam" id="bm${i}" style="left:${b.x}px;top:${b.y}px"><div class="ba" style="background-image:url(assets/lights/beam-${b.c[0]}.png)"></div><div class="bb" style="background-image:url(assets/lights/beam-${b.c[1]}.png)"></div></div>`).join("\n");
const laserHtml = LZ.map((_, i) => {
  const c = PAL[LZ_COLS[i % LZ_COLS.length]];
  return `      <div class="lz" id="lz${i}" style="background:linear-gradient(180deg,rgba(255,255,255,.95),${c} 5%,${c}00 86%);box-shadow:0 0 12px 1px ${c}"></div>`;
}).join("\n");
const BMW = Math.round(1200 * Math.max(0.75, Math.min(1, SX))), BMH = Math.round(1600 * Math.max(1, SY));
const bgHtml = `<template>
<style>
#root{position:absolute;inset:0;overflow:hidden}
#bg-base{position:absolute;inset:0;background:radial-gradient(ellipse at 42% 46%,#131b33 0%,#0a0f1f 45%,#04060c 100%)}
.glow{position:absolute;border-radius:50%;opacity:0}
#bg-g1{left:${X(120)}px;top:${Y(80)}px;width:1100px;height:900px;background:radial-gradient(circle,rgba(60,130,255,.30),rgba(0,0,0,0) 65%)}
#bg-g2{left:${X(900)}px;top:${Y(200)}px;width:1000px;height:900px;background:radial-gradient(circle,rgba(40,210,230,.20),rgba(0,0,0,0) 65%)}
#bg-g3{left:${X(200)}px;top:${Y(300)}px;width:1200px;height:900px;background:radial-gradient(circle,rgba(255,80,160,.22),rgba(0,0,0,0) 65%)}
#bg-g4{left:${X(800)}px;top:${Y(60)}px;width:1100px;height:1000px;background:radial-gradient(circle,rgba(160,110,255,.26),rgba(0,0,0,0) 65%)}
#bg-shake{position:absolute;inset:0}
#bg-light{position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse 75% 70% at 46% 44%,#ffffff 0%,#f2f5fb 42%,#dfe6f2 78%,#cfd8ea 100%)}
#bg-light i{position:absolute;border-radius:50%;opacity:.55}
#bg-bass{position:absolute;left:-200px;top:${H - 660}px;width:${W + 400}px;height:900px;opacity:0;
  background:radial-gradient(ellipse 50% 50% at 50% 70%,rgba(90,150,255,.55) 0%,rgba(150,80,255,.22) 45%,rgba(0,0,0,0) 100%)}
#bg-ring{position:absolute;left:${W / 2 - 400}px;top:${H / 2 - 400}px;width:800px;height:800px;border-radius:50%;opacity:0;
  border:6px solid rgba(150,200,255,.9);box-shadow:0 0 60px rgba(90,160,255,.8),inset 0 0 60px rgba(90,160,255,.5)}
#bg-eq{position:absolute;left:0;top:${H === 1080 ? "0" : H - 1080 + "px"};width:1920px;height:1080px;opacity:0${SX < 1 ? `;transform-origin:0 100%;transform:scale(${r3(SX)})` : ""}}
#bg-eqh{position:absolute;left:300px;bottom:70px;width:660px;height:300px;-webkit-box-reflect:right 0}
.eqb{position:absolute;bottom:0;width:30px;height:300px;border-radius:6px 6px 2px 2px;transform-origin:50% 100%;transform:scaleY(.06);
  background:linear-gradient(0deg,${PAL.blue} 0%,${PAL.purple} 55%,${PAL.pink} 100%);box-shadow:0 0 18px rgba(110,160,255,.55)}
#bg-bok{position:absolute;inset:0}
#bg-wash{position:absolute;inset:0;opacity:0;--wc:${PAL.blue}}
#bg-wash-i{position:absolute;left:-220px;top:-300px;width:${W + 440}px;height:${Y(1150)}px;opacity:.42;background:radial-gradient(ellipse at 50% 0%,var(--wc) 0%,rgba(0,0,0,0) 70%)}
#bg-lights{position:absolute;inset:0;opacity:0;mix-blend-mode:screen}
#bg-beams{position:absolute;inset:0;opacity:.55}
.beam{position:absolute;width:${BMW}px;height:${BMH}px;margin-left:-${BMW / 2}px;transform-origin:${BMW / 2}px 0}
.beam .ba,.beam .bb{position:absolute;left:0;top:0;width:${BMW}px;height:${BMH}px;background-size:100% 100%}
.beam .bb{opacity:0}
#bg-lasers{position:absolute;inset:0;opacity:0}
.lz{position:absolute;left:${W / 2}px;top:-30px;width:4px;height:${Math.round(2000 * Math.max(1, SY))}px;margin-left:-2px;transform-origin:2px 0;border-radius:2px}
#bg-flash{position:absolute;inset:0;opacity:0;mix-blend-mode:screen;background:radial-gradient(ellipse at 50% 40%,rgba(200,225,255,.85) 0%,rgba(110,160,255,.35) 40%,rgba(0,0,0,0) 75%)}
.bz{position:absolute;inset:0;transform-origin:50% 50%}
.bl,.bx{position:absolute;left:0;top:0;width:0;height:0}
.by{position:absolute;left:-460px;top:-340px;width:2920px}
.bt{position:absolute;inset:0;background-size:2300px 1400px;background-repeat:repeat}
${petals ? petalCss + "#bg-pet,#bg-shower{position:absolute;inset:0;overflow:hidden}#bg-shower{opacity:0}" : ""}
</style>
<div id="root" data-composition-id="bg" data-width="${W}" data-height="${H}" data-layout-allow-overflow>
  <div id="bg-base" data-layout-ignore></div>
${THEMED ? `  <div id="bg-light" data-layout-ignore><i style="left:${X(-180)}px;top:${Y(-260)}px;width:1100px;height:900px;background:radial-gradient(circle,rgba(120,175,255,.45),rgba(255,255,255,0) 65%)"></i><i style="left:${X(1050)}px;top:${Y(380)}px;width:1100px;height:900px;background:radial-gradient(circle,rgba(255,150,200,.32),rgba(255,255,255,0) 65%)"></i><i style="left:${X(620)}px;top:${Y(-200)}px;width:900px;height:800px;background:radial-gradient(circle,rgba(180,150,255,.30),rgba(255,255,255,0) 65%)"></i></div>
` : ""}  <div id="bg-shake" data-layout-ignore>
  <div class="glow" id="bg-g1"></div><div class="glow" id="bg-g2"></div><div class="glow" id="bg-g3"></div><div class="glow" id="bg-g4"></div>
  <div id="bg-wash" data-layout-ignore><div id="bg-wash-i" data-layout-ignore></div></div>
  <div id="bg-lights" data-layout-ignore>
    <div id="bg-beams">
${beamHtml}
    </div>
    <div id="bg-lasers">
${laserHtml}
    </div>
  </div>
  <div id="bg-bok">
${BOK.map(([n]) => `    <div class="bz" id="bz-${n}"><div class="bl" id="bl-${n}"><div class="bx" id="bx-${n}"><div class="by" id="by-${n}" style="height:${parallax[n].h}px"><div class="bt" id="bk-${n}-a" style="background-image:url(assets/bokeh/bokeh-${n}-a.png)"></div><div class="bt" id="bk-${n}-b" style="background-image:url(assets/bokeh/bokeh-${n}-b.png)"></div></div></div></div></div>`).join("\n")}
  </div>
${petals ? `  <div id="bg-pet" data-layout-ignore>${petalHtml(petals.far, "pa")}${petalHtml(petals.mid, "pm")}</div>
  <div id="bg-shower" data-layout-ignore>${petalHtml(petals.shower, "ps")}</div>
` : ""}${BASS ? `  <div id="bg-bass" data-layout-ignore></div>
  <div id="bg-ring" data-layout-ignore></div>
  <div id="bg-eq" data-layout-ignore><div id="bg-eqh" data-layout-ignore>${Array.from({ length: 16 }, (_, i) => `<div class="eqb" id="eq${i}" style="left:${i * 41}px"></div>`).join("")}</div></div>
` : ""}  <div id="bg-flash" data-layout-ignore></div>
  </div>
</div>
<script>
(function () {
const P = ${JSON.stringify(bgP)};
const tl = gsap.timeline({ paused: true });${CLAMP0}
// bokeh: parallax drift + A/B twinkle
for (const [n, dx, dy, tw, o] of P.BOK) {
  tl.fromTo("#bl-" + n, { x: 0, y: 0 }, { x: dx, y: dy, duration: P.DUR, ease: "none" }, 0);
  const reps = Math.floor(P.DUR / tw) - 1;
  tl.fromTo("#bk-" + n + "-a", { opacity: o }, { opacity: o * 0.25, duration: tw, ease: "sine.inOut", repeat: reps, yoyo: true }, 0);
  tl.fromTo("#bk-" + n + "-b", { opacity: o * 0.25 }, { opacity: o, duration: tw, ease: "sine.inOut", repeat: reps, yoyo: true }, 0);
}
// parallax: the bokeh follows the editor camera (x pan, y travel, dolly scale), nearer layers more
for (const [n, L] of Object.entries(P.par)) {
  for (const [el, prop, list] of [["#bx-" + n, "x", L.bx], ["#by-" + n, "y", L.by], ["#bz-" + n, "scale", L.bz]]) {
    for (const [t, d, e, v] of list) {
      if (e === "set") tl.set(el, { [prop]: v }, t);
      else tl.to(el, { [prop]: v, duration: d, ease: e }, t);
    }
  }
}
// glow drift
const g = ["#bg-g1", "#bg-g2", "#bg-g3", "#bg-g4"];
g.forEach((id, i) => {
  for (let t = 0, k = 0; t < P.DUR; t += 9, k++) tl.to(id, { x: ((k + i) % 2 ? 1 : -1) * (60 + i * 20), y: ((k + i) % 3 - 1) * 50, duration: 9, ease: "sine.inOut" }, t);
});
// moods: 0 cool (blue/cyan), 1 chorus (blue/pink/violet), 2 bridge (violet)
const lv = { 0: [1, 1, 0, 0.25], 1: [1, 0.4, 0.9, 0.8], 2: [0.5, 0.3, 0.4, 1] };
tl.to(g[0], { opacity: 0.8, duration: 6 }, 0.5); tl.to(g[1], { opacity: 0.6, duration: 6 }, 0.5);
for (const [t, m] of P.moods) g.forEach((id, i) => tl.to(id, { opacity: lv[m][i], duration: 2.2, ease: "sine.inOut" }, t));
// chorus downbeats: the light field breathes
tl.set("#bg-bok", { opacity: 0.82, transformOrigin: "50% 50%" }, 0);
for (const t of P.punches) {
  tl.set("#bg-bok", { scale: 1.035, opacity: 1 }, t - 0.03);
  tl.to("#bg-bok", { scale: 1, opacity: 0.82, duration: 0.6, ease: "power2.out" }, t);
}
// chorus: stage lights (beams + lasers + colour wash + flashes behind the text) and camera shake
const F = P.fx;
F.LZ.forEach((phi, i) => tl.set("#lz" + i, { rotation: phi * 0.3 }, 0));
F.BEAMS.forEach((b, i) => tl.set("#bm" + i, { rotation: b.open[0] }, 0));
// ambient: lights on softly after the intro starts, beams sweep every 4 bars, gentle pumps, wash per line
tl.to("#bg-lights", { opacity: P.AMB, duration: 5, ease: "sine.inOut" }, 1.2);
tl.to("#bg-wash", { opacity: 0.55, duration: 5, ease: "sine.inOut" }, 1.2);
for (const [t, d, side] of P.ambMoves) F.BEAMS.forEach((b, i) => tl.to("#bm" + i, { rotation: b.open[side], duration: d, ease: "sine.inOut" }, t));
for (const [t, v] of P.ambPulse) tl.fromTo("#bg-beams", { opacity: v }, { opacity: 0.55, duration: 0.5, ease: "power2.out", immediateRender: false }, t - 0.01);
for (const [t, c] of P.ambWash) tl.to("#bg-wash", { "--wc": c, duration: 0.6, ease: "sine.inOut" }, t);
tl.to("#bg-lights", { opacity: 0, duration: 3, ease: "sine.inOut" }, P.termAt);
tl.to("#bg-wash", { opacity: 0.3, duration: 3, ease: "sine.inOut" }, P.termAt);
// chorus windows: full concert rig
for (const [a, drop, end] of F.wins) {
  tl.set("#bg-lasers", { opacity: 0 }, a);
  F.BEAMS.forEach((b, i) => tl.to("#bm" + i, { rotation: b.closed, duration: drop - a, ease: "power2.inOut" }, a));
  F.LZ.forEach((phi, i) => tl.set("#lz" + i, { rotation: phi * 0.3 }, a));
  tl.to("#bg-lights", { opacity: 0.5, duration: drop - a, ease: "power1.in" }, a);
  tl.to("#bg-lights", { opacity: 1, duration: 0.12, ease: "power2.out" }, drop);
  tl.to("#bg-lights", { opacity: P.AMB, duration: 1.6, ease: "sine.inOut" }, end);
  tl.to("#bg-wash", { opacity: 1, duration: drop - a + 0.3, ease: "power1.in" }, a);
  tl.to("#bg-wash", { opacity: 0.55, duration: 1.6, ease: "sine.inOut" }, end);
  tl.fromTo("#bg-flash", { opacity: 0.9 }, { opacity: 0, duration: 1.0, ease: "power2.out", immediateRender: false }, drop);
  F.BEAMS.forEach((b, i) => tl.to("#bm" + i, { rotation: b.open[0], duration: 1.4, ease: "sine.inOut" }, end));
}
for (const [t, dur, side, ease] of F.beamMoves) F.BEAMS.forEach((b, i) => tl.to("#bm" + i, { rotation: b.open[side], duration: dur, ease }, t));
for (const [t, dur, spread, off] of F.laserMoves) F.LZ.forEach((phi, i) => tl.to("#lz" + i, { rotation: off + phi * spread, duration: dur, ease: "sine.inOut" }, t));
for (const [t, k] of F.colour) tl.to("#bg-beams .bb", { opacity: k, duration: 0.35, ease: "power1.inOut" }, t);
for (const [t, c] of F.wash) {
  tl.to("#bg-wash", { "--wc": c, duration: 0.3, ease: "power1.out" }, t - 0.02);
  tl.fromTo("#bg-wash-i", { opacity: 0.72 }, { opacity: 0.42, duration: 1.2, ease: "power2.out", immediateRender: false }, t - 0.02);
}
for (const [t, v, d] of F.beam) tl.fromTo("#bg-beams", { opacity: v }, { opacity: 0.55, duration: d, ease: "power2.out", immediateRender: false }, t - 0.01);
for (const [t, v, d] of F.laser) tl.fromTo("#bg-lasers", { opacity: v }, { opacity: 0.1, duration: d, ease: "power2.out", immediateRender: false }, t - 0.01);
for (const [t, v] of F.flash) tl.fromTo("#bg-flash", { opacity: v }, { opacity: 0, duration: 0.4, ease: "power2.out", immediateRender: false }, t - 0.01);
const sh = "#bg-shake";
for (const [t, x, y, r] of F.shake) {
  tl.set(sh, { x, y, rotation: r }, t - 0.01);
  tl.to(sh, { x: -x * 0.5, y: -y * 0.5, rotation: -r * 0.5, duration: 0.055, ease: "sine.inOut" }, t + 0.025);
  tl.to(sh, { x: x * 0.2, y: y * 0.2, rotation: r * 0.2, duration: 0.05, ease: "sine.inOut" }, t + 0.08);
  tl.to(sh, { x: 0, y: 0, rotation: 0, duration: 0.05, ease: "sine.out" }, t + 0.13);
}
// colour theme: the light page fades in / out over the dark base (verse light, pre dusk, chorus dark)
if (P.themed) {
  for (const [t, d, name, e] of P.themeKeys) {
    if (e === "set") tl.set("#bg-light", { opacity: P.themeLt[name] }, t);
    else tl.to("#bg-light", { opacity: P.themeLt[name], duration: d, ease: e }, t);
  }
  for (let t = 0, k = 0; t < P.DUR; t += 7, k++) tl.to("#bg-light i", { x: k % 2 ? 90 : -90, y: k % 2 ? -50 : 50, duration: 7, ease: "sine.inOut" }, t);
}
// rose petals: far + mid layers all song, a denser shower in the chorus windows
if (P.petals) {
  const P_DUR = P.DUR;
  ${petalJs}
  const PP = P.petals;
  petalFall(tl, PP.far, "pa", PP.H); petalFall(tl, PP.mid, "pm", PP.H); petalFall(tl, PP.shower, "ps", PP.H);
  for (const [a, e] of PP.wins) {
    tl.fromTo("#bg-shower", { opacity: 0 }, { opacity: 1, duration: 1.2, ease: "power1.in", immediateRender: false }, a);
    tl.to("#bg-shower", { opacity: 0, duration: 1.8, ease: "sine.inOut" }, e);
  }
}
// chorus DJ bass: glow pump on every kick, shockwave ring on strong kicks, EQ spectrum on every eighth
if (P.bass) {
  for (const [a, drop, end] of F.wins) {
    tl.fromTo("#bg-eq", { opacity: 0, y: 60 }, { opacity: 0.85, y: 0, duration: 0.5, ease: "power3.out", immediateRender: false }, drop - 0.2);
    tl.to("#bg-eq", { opacity: 0, y: 60, duration: 0.9, ease: "power2.in" }, end - 0.5);
  }
  for (const [t, k, d] of P.bass.kicks) tl.fromTo("#bg-bass", { opacity: 0.35 + 0.65 * k }, { opacity: 0.12, duration: d, ease: "power2.out", immediateRender: false }, t - 0.01);
  for (const [t, k, d] of P.bass.rings) tl.fromTo("#bg-ring", { scale: 0.25, opacity: 0.55 + 0.4 * k }, { scale: 1.9, opacity: 0, duration: d, ease: "power2.out", immediateRender: false }, t - 0.01);
  for (const [t, vals, d] of P.bass.eq) vals.forEach((v, i) => tl.fromTo("#eq" + i, { scaleY: v }, { scaleY: Math.max(0.05, v * 0.22), duration: d, ease: "power2.out", immediateRender: false }, t - 0.01));
}
tl.set({}, {}, P.DUR);
window.__timelines["bg"] = tl;
})();
</script>
</template>
`;

const indexHtml = `<!doctype html>
<html lang="ms">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <title>${esc(cfg.title)} — Typograph lirik</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: #000; }
      #root { position: relative; width: 100%; height: 100%; overflow: hidden; background: #05070e; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${DUR}" data-width="${W}" data-height="${H}" data-fps="${FPS}">
      <div id="bg" data-composition-id="bg" data-composition-src="compositions/bg.html" data-start="0" data-duration="${DUR}"
        data-track-index="1" data-track-kind="graphics" data-width="${W}" data-height="${H}" style="z-index:1"></div>
      <div id="editor" data-composition-id="editor" data-composition-src="compositions/editor.html" data-start="0" data-duration="${DUR}"
        data-track-index="2" data-track-kind="graphics" data-width="${W}" data-height="${H}" style="z-index:2"></div>
      <audio id="song" class="clip" src="${cfg.audio}" data-start="0" data-duration="${DUR}" data-track-index="0" data-volume="1"></audio>
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`;

// tint "rose": the fixed (non-syntax) colours of the editor and stage, blue -> rose / wine
const ROSE_MAP = [
  // editor: glass bar, bar flash, popup, minimap scan, terminal, section labels
  ["rgba(130,160,225,.20),rgba(70,95,150,.09) 62%,rgba(20,30,60,0)", "rgba(255,150,195,.24),rgba(210,80,140,.10) 62%,rgba(80,20,50,0)"],
  ["border-top:2px solid rgba(165,195,255,.55);box-shadow:0 -3px 22px rgba(80,150,255,.28)", "border-top:2px solid rgba(255,182,214,.65);box-shadow:0 -3px 22px rgba(255,90,160,.32)"],
  ["background:#d6e6ff;box-shadow:0 0 18px #8fc2ff", "background:#ffe3f0;box-shadow:0 0 18px #ff8cc0"],
  ["background:rgba(70,115,215,.45);border:1px solid rgba(140,180,255,.45)", "background:rgba(230,80,150,.35);border:1px solid rgba(255,150,200,.5)"],
  [".ico.pr{background:#2f80ed}", ".ico.pr{background:#e0157a}"],
  ["rgba(170,210,255,.22)", "rgba(255,190,222,.24)"],
  ["background:rgba(10,14,26,.82);border-top:2px solid rgba(120,150,210,.45)", "background:rgba(42,10,30,.84);border-top:2px solid rgba(255,140,190,.5)"],
  ["text-shadow:0 0 16px rgba(110,160,255,", "text-shadow:0 0 16px rgba(255,110,170,"],
  // editor: concert front layer
  ["rgba(190,220,255,.10) 40%,rgba(235,245,255,.26) 50%,rgba(190,220,255,.10) 60%", "rgba(255,200,225,.10) 40%,rgba(255,240,247,.28) 50%,rgba(255,200,225,.10) 60%"],
  ["border:5px solid rgba(210,232,255,.92);\n  box-shadow:0 0 40px rgba(110,180,255,.85),inset 0 0 40px rgba(110,180,255,.6)", "border:5px solid rgba(255,222,237,.92);\n  box-shadow:0 0 40px rgba(255,110,170,.85),inset 0 0 40px rgba(255,110,170,.6)"],
  ["rgba(140,200,255,.6) 7%,rgba(80,140,255,.16) 30%", "rgba(255,160,205,.6) 7%,rgba(255,80,150,.16) 30%"],
  ["rgba(240,247,255,.96) 0%,rgba(150,195,255,.6) 40%,rgba(60,110,230,.28) 75%", "rgba(255,245,250,.96) 0%,rgba(255,170,205,.6) 40%,rgba(230,60,130,.28) 75%"],
  ['background:#f4f7fc}', "background:#fff4f8}"],
  // background: wine base, rose / peach / magenta / lilac glows, blush page, bass glow, ring, EQ, flash
  ["#131b33 0%,#0a0f1f 45%,#04060c 100%", "#3d1131 0%,#230a1d 45%,#0d040b 100%"],
  ["rgba(60,130,255,.30)", "rgba(255,90,160,.30)"], ["rgba(40,210,230,.20)", "rgba(255,160,120,.20)"],
  ["rgba(255,80,160,.22)", "rgba(230,60,200,.22)"], ["rgba(160,110,255,.26)", "rgba(190,120,255,.26)"],
  ["#ffffff 0%,#f2f5fb 42%,#dfe6f2 78%,#cfd8ea 100%", "#fffafc 0%,#ffeef5 40%,#ffd9e8 76%,#ffc4dc 100%"],
  ["rgba(120,175,255,.45)", "rgba(255,140,190,.45)"], ["rgba(255,150,200,.32)", "rgba(255,180,150,.34)"], ["rgba(180,150,255,.30)", "rgba(210,150,255,.30)"],
  ["rgba(90,150,255,.55) 0%,rgba(150,80,255,.22) 45%", "rgba(255,90,160,.55) 0%,rgba(200,80,255,.22) 45%"],
  ["border:6px solid rgba(150,200,255,.9);box-shadow:0 0 60px rgba(90,160,255,.8),inset 0 0 60px rgba(90,160,255,.5)", "border:6px solid rgba(255,182,215,.9);box-shadow:0 0 60px rgba(255,90,160,.8),inset 0 0 60px rgba(255,90,160,.5)"],
  ["box-shadow:0 0 18px rgba(110,160,255,.55)", "box-shadow:0 0 18px rgba(255,110,170,.55)"],
  ["rgba(200,225,255,.85) 0%,rgba(110,160,255,.35) 40%", "rgba(255,215,232,.85) 0%,rgba(255,110,170,.35) 40%"],
];
const tint = (html) => { if (!ROSE) return html; for (const [a, b] of ROSE_MAP) { if (!html.includes(a)) continue; html = html.split(a).join(b); } return html; };
const editorOut = tint(editorHtml), bgOut = tint(bgHtml);
if (ROSE) { const miss = ROSE_MAP.filter(([a]) => !editorHtml.includes(a) && !bgHtml.includes(a)); if (miss.length) console.warn("rose: unmatched", miss.map((m) => m[0].slice(0, 40))); }
fs.mkdirSync(path.join(dir, "compositions"), { recursive: true });
fs.writeFileSync(path.join(dir, "index.html"), indexHtml);
fs.writeFileSync(path.join(dir, "compositions/editor.html"), editorOut);
fs.writeFileSync(path.join(dir, "compositions/bg.html"), bgOut);
console.log(`rows ${rows.length}, lyric rows ${lyricRows.length}, chars ${rows.reduce((a, r) => a + r.charT.length, 0)}, popups ${popups.length}, punches ${punches.length}, chorus windows ${JSON.stringify(chorusWins.map((w) => w.map(r3)))}`);
