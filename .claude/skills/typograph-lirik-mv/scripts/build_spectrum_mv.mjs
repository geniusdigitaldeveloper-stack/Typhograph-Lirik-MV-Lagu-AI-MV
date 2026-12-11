#!/usr/bin/env node
// Audio Spectrum look: builds index.html + assets/mvdata.js + assets/stage.js for a project.
// Usage: node build_spectrum_mv.mjs projects/<slug>
// Reads mv.config.json (style "spectrum"), lyrics/timing.json, lyrics/beats.json, lyrics/hits.json and
// assets/spectrum.js (make_spectrum.py). The picture is one canvas drawn by spectrum_stage.js from t.
import fs from "node:fs";
import path from "node:path";
import url from "node:url";

const here = path.dirname(url.fileURLToPath(import.meta.url));
const P = path.resolve(process.argv[2] || ".");
const cfg = JSON.parse(fs.readFileSync(path.join(P, "mv.config.json"), "utf8"));
const rd = (f) => JSON.parse(fs.readFileSync(path.join(P, f), "utf8"));
const timing = rd(cfg.timing || "lyrics/timing.json");
const beats = rd(cfg.beats || "lyrics/beats.json");
const hits = rd(cfg.hits || "lyrics/hits.json");
const W = cfg.width || 1920, H = cfg.height || 1080, FPS = cfg.fps || 50, DUR = cfg.duration;
const r3 = (v) => Math.round(v * 1000) / 1000;

// lyric lines (exact text from timing.json, which comes from lirik.txt) + approved repeats
const lines = timing.lines.map((l) => ({ text: l.text, kind: l.kind, section: l.section, start: l.start, end: l.end,
  words: l.words.map((w) => ({ text: w.text, start: r3(w.start), end: r3(w.end) })) }));
for (const rep of cfg.repeats || []) { // {"of": "L13", "words": [[start, end], ...]} — same text, new times
  const src = timing.lines.find((l) => l.id === rep.of);
  lines.push({ text: src.text, kind: rep.kind || src.kind, section: rep.section || src.section,
    start: rep.words[0][0], end: rep.words[rep.words.length - 1][1],
    words: src.words.map((w, i) => ({ text: w.text, start: r3(rep.words[i][0]), end: r3(rep.words[i][1]) })) });
}
lines.sort((a, b) => a.start - b.start);

const NCOL = (cfg.liquid || []).length || 6;
const title = cfg.title;
const db = beats.downbeats;
const firstStart = lines[0].start, lastEnd = lines[lines.length - 1].end;

// pseudo lines printed by the nozzle: the title in the intro, then every sung line
const plines = [];
if (title && firstStart > 12) {
  const tw = title.split(/\s+/);
  const t0 = db.find((d) => d >= 3.5) ?? 4;
  const step = Math.min(2.4, (firstStart - 6 - t0) / tw.length);
  plines.push({ col: 2, words: tw.map((w, i) => ({ text: w, start: r3(t0 + i * step), end: r3(t0 + i * step + step * 0.7) })) });
}
lines.forEach((l, i) => plines.push({ col: i % NCOL, words: l.words }));

// captions: title in the intro/outro, then each sung line until the next starts (or 3 s after it ends)
const captions = [];
if (title && firstStart > 12) {
  const tl = plines[0];
  captions.push({ text: title, words: tl.words, show: tl.words[0].start, hide: r3(firstStart - 2.5), deco: true });
}
lines.forEach((l, i) => {
  const next = lines[i + 1];
  captions.push({ text: l.text, words: l.words, show: l.words[0].start,
    hide: r3(next ? Math.min(next.start - 0.02, l.end + 3.0) : l.end + 3.0) });
});
if (title && DUR - lastEnd > 8) {
  const t0 = lastEnd + 3.2, tw = title.split(/\s+/);
  captions.push({ text: title, deco: true, show: r3(t0), hide: r3(DUR - 0.6),
    words: tw.map((w, i) => ({ text: w, start: r3(t0 + i * 0.6), end: r3(t0 + i * 0.6 + 0.5) })) });
}

// chorus spans (concert energy): consecutive chorus lines, split at gaps > 6 s
const chorus = [];
for (const l of lines) {
  if (l.kind !== "chorus") continue;
  const last = chorus[chorus.length - 1];
  if (last && l.start - last[1] < 6) last[1] = l.end;
  else chorus.push([l.start, l.end]);
}
chorus.forEach((c) => { c[0] = r3(c[0] - 0.35); c[1] = r3(c[1] + 1.0); });

// instrumental drops: liquid blobs on the beat in long gaps (intro after the title, between lines, outro)
const dropSpans = [];
const printed = plines.map((p) => [p.words[0].start, p.words[p.words.length - 1].end, p.col]);
if (printed[0][0] > 6) dropSpans.push([1.0, printed[0][0] - 1.2, printed[0][2]]);
for (let i = 0; i < printed.length; i++) {
  const a = printed[i][1], b = i + 1 < printed.length ? printed[i + 1][0] : DUR;
  if (b - a > 4.5) dropSpans.push([r3(a + 0.9), r3(b - 1.3), i + 1 < printed.length ? printed[i + 1][2] : printed[i][2]]);
}

// camera: a shot per line (verse calm, chorus closer/lower), wide drift in instrumentals
const shots = cfg.shots || [ // camera to the right of the action, looking back left: right end nearer (as in the reference)
  { p: [520, 300, -1200], t: [160, 205, 220], f: 1450 }, // 0 medium
  { p: [650, 230, -1000], t: [200, 200, 200], f: 1400 }, // 1 low close
  { p: [380, 420, -1450], t: [160, 205, 250], f: 1450 }, // 2 high wide
  { p: [760, 210, -1100], t: [270, 200, 180], f: 1350 }, // 3 low right
  { p: [420, 230, -1100], t: [80, 205, 200], f: 1400 }, // 4 towards the nozzle
];
const camKeys = [{ t: 0, s: 2, d: 0.01 }];
const VSEQ = [0, 4, 3, 0], CSEQ = [1, 3, 4, 1, 0];
let vi = 0, ci = 0;
lines.forEach((l, i) => {
  const s = l.kind === "chorus" ? CSEQ[ci++ % CSEQ.length] : VSEQ[vi++ % VSEQ.length];
  const t = l.start - 0.6;
  const prev = camKeys[camKeys.length - 1];
  if (t - prev.t < 2.6) return;
  camKeys.push({ t: r3(t), s, d: 2.4 });
  const next = lines[i + 1];
  if (next && next.start - l.end > 7) camKeys.push({ t: r3(l.end + 1.5), s: 2, d: 4 });
});
if (DUR - lastEnd > 7) camKeys.push({ t: r3(lastEnd + 1.5), s: 2, d: 5 });

const chars = [...new Set([...plines.flatMap((p) => p.words.map((w) => w.text)), ...captions.map((c) => c.text)].join("").toUpperCase())]
  .filter((c) => c.trim()).sort();

const MV = {
  W, H, duration: DUR, title,
  liquid: cfg.liquid || [[120, 255, 70], [70, 150, 255], [255, 60, 170], [255, 150, 40], [170, 90, 255], [255, 225, 60]],
  caption: cfg.caption || { core: [128, 255, 64], glow: [90, 255, 40] },
  spectrumColour: cfg.spectrumColour || [255, 30, 110],
  chorusOnsets: lines.filter((l) => l.kind === "chorus").map((l) => r3(l.start)),
  geometry: cfg.geometry || {}, shots, camKeys, chorus, dropSpans, plines, captions, chars,
  beats: beats.downbeats.map(r3), hits: hits.hits.filter((h) => h[0] >= 0),
};
fs.writeFileSync(path.join(P, "assets/mvdata.js"), "window.MV=" + JSON.stringify(MV) + ";\n");
fs.copyFileSync(path.join(here, "spectrum_stage.js"), path.join(P, "assets/stage.js"));

const html = `<!doctype html>
<html lang="ms">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <title>${title} — MV lirik Audio Spectrum</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      @font-face { font-family: "VT323"; src: url("assets/fonts/VT323-Regular.ttf") format("truetype"); font-display: block; }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: #000; }
      #root { position: relative; width: 100%; height: 100%; overflow: hidden; background: #070406; }
      #stage { position: absolute; left: 0; top: 0; width: ${W}px; height: ${H}px; }
      #fontwarm { position: absolute; left: -999px; top: 0; font-family: "VT323"; font-size: 20px; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${DUR}" data-width="${W}" data-height="${H}" data-fps="${FPS}">
      <canvas id="stage" width="${W}" height="${H}" data-layout-ignore></canvas>
      <span id="fontwarm" data-layout-ignore>AKHIRNYA</span>
      <audio id="song" class="clip" src="${cfg.audio || "assets/song.mp3"}" data-start="0" data-duration="${DUR}" data-track-index="0" data-volume="1"></audio>
    </div>
    <script src="assets/spectrum.js"></script>
    <script src="assets/mvdata.js"></script>
    <script src="assets/stage.js"></script>
    <script>
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`;
fs.writeFileSync(path.join(P, "index.html"), html);
console.log(`${lines.length} lines, ${plines.length} printed, ${captions.length} captions, chorus ${JSON.stringify(chorus)}, ${dropSpans.length} drop spans, ${camKeys.length} camera keys, ${chars.length} glyphs`);
