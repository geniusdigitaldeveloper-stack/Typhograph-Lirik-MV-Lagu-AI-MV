#!/usr/bin/env node
// Canvas looks ("style": "islamic" | "pencil" | "painted"): builds index.html + assets/mvdata.js + assets/core.js +
// assets/stage.js for a project. The picture is one canvas drawn from t by canvas_core.js + <style>_stage.js.
// Usage: node build_canvas_mv.mjs projects/<slug>
// Reads mv.config.json, lyrics/timing.json, lyrics/beats.json, lyrics/hits.json, assets/spectrum.js.
import fs from "node:fs";
import path from "node:path";
import url from "node:url";

const here = path.dirname(url.fileURLToPath(import.meta.url));
const P = path.resolve(process.argv[2] || ".");
const own = JSON.parse(fs.readFileSync(path.join(P, "mv.config.json"), "utf8"));
// "preset": "lukisan-islamik" | "cat-air-emas" — saved looks in ../presets; the project config wins on every key
// (look.lyrics / look.fx merged one level deep); preset fonts missing from the project are copied in.
const cfg = (() => {
  if (!own.preset) return own;
  const pdir = path.join(here, "..", "presets");
  const pre = JSON.parse(fs.readFileSync(path.join(pdir, own.preset + ".json"), "utf8"));
  const { name, contoh, ringkas, imagePrompt, ...base } = pre;
  const ol = own.look || {}, bl = base.look || {};
  const look = { ...bl, ...ol, lyrics: { ...bl.lyrics, ...ol.lyrics }, fx: { ...bl.fx, ...ol.fx } };
  const merged = { ...base, ...own, look };
  for (const f of merged.fonts || []) {
    const dst = path.join(P, f.file), src = path.join(pdir, "fonts", path.basename(f.file));
    if (!fs.existsSync(dst) && fs.existsSync(src)) { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); }
  }
  return merged;
})();
const rd = (f) => JSON.parse(fs.readFileSync(path.join(P, f), "utf8"));
const timing = rd(cfg.timing || "lyrics/timing.json");
const beats = rd(cfg.beats || "lyrics/beats.json");
const hits = rd(cfg.hits || "lyrics/hits.json");
const style = cfg.style;
const W = cfg.width || 1920, H = cfg.height || 1080, FPS = cfg.fps || 30, DUR = cfg.duration;
const r3 = (v) => Math.round(v * 1000) / 1000;

// lyric lines: exact text from timing.json (which comes from lirik.txt), word times from forced alignment
const lines = timing.lines.map((l) => ({ id: l.id, text: l.text, kind: l.kind, section: l.section,
  start: r3(l.words[0].start), end: r3(l.end),
  words: l.words.map((w) => ({ text: w.text, start: r3(w.start), end: r3(w.end) })) }));
for (const rep of cfg.repeats || []) { // {"of": "L13", "words": [[start, end], ...]} — a sung repeat (user-approved)
  const src = timing.lines.find((l) => l.id === rep.of);
  lines.push({ id: rep.of + "r", text: src.text, kind: rep.kind || src.kind, section: rep.section || src.section,
    start: r3(rep.words[0][0]), end: r3(rep.words[rep.words.length - 1][1]),
    words: src.words.map((w, i) => ({ text: w.text, start: r3(rep.words[i][0]), end: r3(rep.words[i][1]) })) });
}
lines.sort((a, b) => a.start - b.start);

// chorus spans (concert energy): consecutive chorus lines, split at gaps > 6 s
const chorus = [];
for (const l of lines) {
  if (l.kind !== "chorus") continue;
  const last = chorus[chorus.length - 1];
  if (last && l.start - last[1] < 6) last[1] = l.end;
  else chorus.push([l.start, l.end]);
}
chorus.forEach((c) => { c[0] = r3(c[0] - 0.35); c[1] = r3(c[1] + 1.0); });

// section starts (labels), in sung order
const sections = [];
for (const l of lines) {
  const last = sections[sections.length - 1];
  if (!last || last.name !== l.section) sections.push({ name: l.section, kind: l.kind, start: l.start });
}

// instrumental gaps (no singing) longer than instrumentalGap s, incl. intro and outro
const GAP = cfg.instrumentalGap ?? 8;
const gaps = [];
if (lines[0].start > GAP * 0.6) gaps.push([0, lines[0].start]);
for (let i = 0; i + 1 < lines.length; i++) if (lines[i + 1].start - lines[i].end > GAP) gaps.push([lines[i].end, lines[i + 1].start]);
if (DUR - lines[lines.length - 1].end > GAP * 0.6) gaps.push([lines[lines.length - 1].end, DUR]);

const MV = {
  W, H, duration: DUR, fps: FPS, style, title: cfg.title, look: cfg.look || {},
  bpm: beats.bpm, beats: beats.beats.map(r3), downbeats: beats.downbeats.map(r3),
  hits: hits.hits.filter((h) => h[0] >= 0),
  lines, chorus, sections, gaps: gaps.map((g) => g.map(r3)),
  keywords: (cfg.chorusKeywords || []).map((k) => k.toLowerCase()),
  keywordScale: cfg.keywordScale || 1.34,
  fonts: (cfg.fonts || []).map((f) => `${f.style === "italic" ? "italic " : ""}${f.weight || 400} 40px "${f.family}"`),
  lead: cfg.lead ?? 0.35, hold: cfg.hold ?? 3,
};
fs.mkdirSync(path.join(P, "assets"), { recursive: true });
fs.writeFileSync(path.join(P, "assets/mvdata.js"), "window.MV=" + JSON.stringify(MV) + ";\n");
fs.copyFileSync(path.join(here, "canvas_core.js"), path.join(P, "assets/core.js"));
fs.copyFileSync(path.join(here, `${style}_stage.js`), path.join(P, "assets/stage.js"));

const faces = (cfg.fonts || []).map((f) =>
  `      @font-face { font-family: "${f.family}"; src: url("${f.file}") format("woff2"); font-weight: ${f.weight || 400}; font-style: ${f.style || "normal"}; font-display: block; }`).join("\n");
const warm = (cfg.fonts || []).map((f, i) =>
  `      <span class="fw" style="font-family:'${f.family}';font-weight:${f.weight || 400};font-style:${f.style || "normal"}" data-layout-ignore>${f.sample || "Aa"}</span>`).join("\n");
const html = `<!doctype html>
<html lang="ms">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <title>${cfg.title} — MV lirik</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
${faces}
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: #000; }
      #root { position: relative; width: 100%; height: 100%; overflow: hidden; background: ${cfg.background || "#f6efe2"}; }
      #stage { position: absolute; left: 0; top: 0; width: ${W}px; height: ${H}px; }
      .fw { position: absolute; left: -2000px; top: 0; font-size: 20px; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${DUR}" data-width="${W}" data-height="${H}" data-fps="${FPS}">
      <canvas id="stage" width="${W}" height="${H}" data-layout-ignore></canvas>
${warm}
${(cfg.images || []).map((im) => `      <img id="${im.id}" src="${im.src}" alt="" style="position:absolute;left:-4000px;top:0;width:10px;height:10px" data-layout-ignore />`).join("\n")}
      <audio id="song" class="clip" src="${cfg.audio || "assets/song.mp3"}" data-start="0" data-duration="${DUR}" data-track-index="0" data-volume="1"></audio>
    </div>
    <script src="assets/spectrum.js"></script>
    <script src="assets/mvdata.js"></script>
    <script src="assets/core.js"></script>
    <script src="assets/stage.js"></script>
    <script>
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`;
fs.writeFileSync(path.join(P, "index.html"), html);
console.log(`built ${style} look: ${lines.length} lines, ${chorus.length} chorus spans, ${gaps.length} instrumental gaps`);
