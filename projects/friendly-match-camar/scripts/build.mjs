// Rebuilt poster animation: every text is live type animated letter by letter, badges / VS /
// banner / panels / icons are drawn as vector graphics, the arena is generated. Only the MLBB
// mark, the two framed line-up photos and the closing full poster come from the poster image.
// Usage (from the project folder): node scripts/build.mjs
import fs from "node:fs";

const W = 1080, H = 1350;
const man = JSON.parse(fs.readFileSync("assets/layers/layers.json", "utf8"));
const Q = JSON.parse(fs.readFileSync("cues.json", "utf8"));
const DUR = Q.duration;
// LAYOUT_DEBUG=<poster opacity> pins the camera at 1:1 and drops the shakes, to compare the rebuild with the poster
const DEBUG = process.env.LAYOUT_DEBUG;
const r1 = (v) => Math.round(v * 10) / 10;

function mulberry(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const R = mulberry(77);

// ------------------------------------------------------------------ text helpers
const LETTERS = {}; // group -> [ids]
function chars(group, text, cls = "ch") {
  LETTERS[group] = [];
  let i = 0;
  return [...text].map((c) => {
    if (c === " ") return `<span class="sp"> </span>`;
    const id = `pm-${group}-${i++}`;
    LETTERS[group].push(id);
    const esc = c === "&" ? "&amp;" : c === "<" ? "&lt;" : c;
    return `<span id="${id}" class="${cls}">${esc}</span>`;
  }).join("");
}
// absolutely placed text line centred on (cx, cy)
const line = (id, cx, cy, w, cls, inner, extra = "") =>
  `<div id="${id}" class="tline ${cls}" style="left:${cx - w / 2}px;top:${cy}px;width:${w}px${extra}">${inner}</div>`;

// ------------------------------------------------------------------ vector parts
function sector(R0, th, a0, a1) {
  const ro = R0 + th / 2, ri = R0 - th / 2, d = Math.PI / 180;
  const p = (r, a) => `${r1(r * Math.cos(a * d))},${r1(r * Math.sin(a * d))}`;
  return `M${p(ro, a0)} A${ro},${ro} 0 0 0 ${p(ro, a1)} L${p(ri, a1)} A${ri},${ri} 0 0 1 ${p(ri, a0)} Z`;
}
function shrimp(side) {
  const g = side === "b" ? "gs-b" : "gs-r";
  const st = side === "b" ? "#04203a" : "#2a0702";
  const segs = [];
  const n = 7, a0 = -62, sweep = 236, gap = 5;
  for (let k = 0; k < n; k++) {
    const s = a0 - (k * sweep) / n, e = a0 - ((k + 1) * sweep) / n + gap;
    segs.push(`<path id="pm-${side}-seg${k}" class="seg" d="${sector(34, 25 - k * 2.3, s, e)}" fill="url(#${g})" stroke="${st}" stroke-width="2"/>`);
  }
  return `
  <g id="pm-${side}-emb">
    <path id="pm-${side}-ant" class="draw" pathLength="1" d="M30,-38 Q12,-74 -42,-62 M25,-40 Q2,-64 -30,-50" fill="none" stroke="url(#${g})" stroke-width="3" stroke-linecap="round"/>
    ${segs.join("\n    ")}
    <g id="pm-${side}-head"><ellipse cx="27" cy="-31" rx="15" ry="11.5" transform="rotate(-35 27 -31)" fill="url(#${g})" stroke="${st}" stroke-width="2"/>
      <path d="M36,-40 L52,-50 L41,-33 Z" fill="url(#${g})" stroke="${st}" stroke-width="1.6"/>
      <circle cx="30" cy="-34" r="3.6" fill="#fff"/><circle cx="30.8" cy="-34" r="1.7" fill="${st}"/></g>
    <g id="pm-${side}-tail"><path d="M14,27 L36,18 L30,33 Z M14,27 L33,40 L20,45 Z" fill="url(#${g})" stroke="${st}" stroke-width="1.6"/></g>
  </g>`;
}
function badge(side, cx, top) {
  // shield + spikes + shrimp, 200x176 local box, placed so its centre x = cx
  const blue = side === "b";
  const sp = ["M40,38 L2,20 L30,58 Z", "M34,72 L-2,80 L32,96 Z", "M42,108 L10,132 L50,124 Z"];
  const mirror = (d) => d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (m, x, y) => `${200 - +x},${y}`);
  const spikes = [...sp, ...sp.map(mirror)].map((d, i) => `<path id="pm-${side}-sp${i}" class="spike" d="${d}" fill="url(#${blue ? "gk-b" : "gk-r"})" stroke="${blue ? "#03182c" : "#260601"}" stroke-width="2"/>`).join("");
  const shield = "M100,6 L162,24 Q170,28 168,40 L166,86 Q160,138 100,168 Q40,138 34,86 L32,40 Q30,28 38,24 Z";
  return `
<svg id="pm-${side}-badge" class="badge" viewBox="-10 -14 220 196" style="left:${cx - 99}px;top:${top - 12}px;width:198px;height:176px">
  <g id="pm-${side}-spikes">${spikes}</g>
  <path id="pm-${side}-fill" d="${shield}" fill="url(#${blue ? "gf-b" : "gf-r"})" opacity="0"/>
  <path id="pm-${side}-notch" d="M88,10 L100,-10 L112,10 Z" fill="url(#${blue ? "gk-b" : "gk-r"})" opacity="0"/>
  <path id="pm-${side}-rim" class="draw" pathLength="1" d="${shield}" fill="none" stroke="url(#${blue ? "gk-b" : "gk-r"})" stroke-width="7" stroke-linejoin="round"/>
  <path id="pm-${side}-rim2" class="draw" pathLength="1" d="${shield}" transform="translate(100 88) scale(.84) translate(-100 -88)" fill="none" stroke="${blue ? "#7fe3ff" : "#ffb070"}" stroke-width="2" opacity=".8"/>
  <g transform="translate(100 90)">${shrimp(side)}</g>
</svg>`;
}
const CROWN = "M2,16 L2,6 L9,11 L15,2 L21,11 L28,6 L28,16 Z";
function ribbon(side, cx, top, text) {
  const blue = side === "b";
  return `
<div id="pm-${side}-ribbon" class="ribbon" style="left:${cx - 105}px;top:${top}px">
  <svg viewBox="-12 0 234 46" style="position:absolute;left:-12px;top:0;width:234px;height:46px">
    <path d="M6,23 L-10,13 L0,23 L-10,33 Z M204,23 L220,13 L210,23 L220,33 Z" fill="${blue ? "#0c3a66" : "#5a1206"}"/>
    <path d="M18,4 L192,4 L204,23 L192,42 L18,42 L6,23 Z" fill="${blue ? "#071429" : "#1d0603"}" stroke="${blue ? "#4fc8ff" : "#ff7a3a"}" stroke-width="2.5"/>
  </svg>
  <div class="rtext">${chars(side + "rib", text)}</div>
</div>`;
}

const ICONS = [
  ["GOLD LANE", "M10,44 L10,22 L21,32 L30,13 L39,32 L50,22 L50,44 Z M10,51 L50,51"],
  ["EXP LANE", "M14,14 L46,46 M46,14 L14,46 M9,39 L21,51 M39,51 L51,39 M8,8 L15,15 M52,8 L45,15"],
  ["MID", "M30,5 L36,24 L55,30 L36,36 L30,55 L24,36 L5,30 L24,24 Z"],
  ["JUNGLE", "M15,11 Q29,30 17,50 M30,8 Q44,30 32,53 M45,11 Q56,30 46,48"],
  ["ROAM", "M30,5 L50,13 L48,34 Q44,48 30,55 Q16,48 12,34 L10,13 Z M30,19 L30,41 M19,30 L41,30"],
];
const LANE_X = [320, 432, 539, 646, 751];

// lightning sets (world coords)
const BOLTS = {
  sky: { n: 3, a: [430, -40], b: [610, 560], host: "front", w: 1.3 },
  seam: { n: 3, a: [560, 560], b: [520, 1000], host: "mid", w: 1.0 },
  blue: { n: 3, a: [20, 380], b: [300, 760], host: "mid", w: 0.8 },
  vs: { n: 4, a: [543, 694], b: null, host: "front", w: 0.9 },
};
const boltsIn = { mid: "", front: "" };
for (const [k, b] of Object.entries(BOLTS))
  for (let i = 0; i < b.n; i++) boltsIn[b.host] += `<g id="pm-b-${k}${i}" opacity="0"></g>`;

// embers (screen space)
const EMB = [];
let embers = "";
for (let i = 0; i < 60; i++) {
  const left = R() < 0.5;
  const x = left ? R() * 560 : 520 + R() * 560;
  const s = 6 + R() * 14;
  EMB.push({ id: `pm-em${i}`, d: 2.6 + R() * 2.8, dist: 520 + R() * 820, drift: (R() - 0.5) * 140, off: R() * 4 });
  embers += `<div id="pm-em${i}" class="em" style="left:${x.toFixed(0)}px;top:${H + 10}px;width:${s.toFixed(1)}px;height:${s.toFixed(1)}px;background-image:url(assets/fx/ember-${left ? "b" : "o"}.png)"></div>`;
}
// impact bursts (world space)
const BURSTS = {
  blue: { c: [130, 335], col: "b", n: 16, t: Q.blue.shield, dist: [110, 280] },
  red: { c: [960, 335], col: "o", n: 18, t: Q.red.shield, dist: [110, 280] },
  vs: { c: [543, 694], col: "m", n: 26, t: Q.vs, dist: [180, 520] },
  match: { c: [576, 430], col: "o", n: 22, t: Q.match + 4 * Q.match_step, dist: [150, 420] },
};
let bursts = "";
for (const [k, b] of Object.entries(BURSTS))
  for (let i = 0; i < b.n; i++) {
    const col = b.col === "m" ? (i % 2 ? "o" : "b") : b.col;
    const s = 10 + R() * 18;
    bursts += `<div id="pm-p-${k}${i}" class="bp" style="left:${(b.c[0] - s / 2).toFixed(0)}px;top:${(b.c[1] - s / 2).toFixed(0)}px;width:${s.toFixed(0)}px;height:${s.toFixed(0)}px;background-image:url(assets/fx/ember-${col}.png)"></div>`;
  }
const ring = (id, img, cx, cy, size) =>
  `<div id="pm-ring-${id}" class="ring" style="left:${cx - size / 2}px;top:${cy - size / 2}px;width:${size}px;height:${size}px;background-image:url(assets/fx/${img}.png)"></div>`;

// flames on the red side (world)
const FLAMES = [];
let flames = "";
const flameSpots = [[672, 604, 70], [728, 606, 86], [790, 604, 74], [850, 607, 92], [912, 604, 78], [972, 606, 90], [1032, 604, 80], [1078, 606, 70]];
flameSpots.forEach(([x, y, w], i) => {
  const h = w * 1.55;
  FLAMES.push({ id: `pm-fl${i}`, d: 0.12 + R() * 0.1, sw: 0.35 + R() * 0.3 });
  flames += `<div id="pm-fl${i}" class="flame" style="left:${x - w / 2}px;top:${y - h}px;width:${w}px;height:${h}px;background-image:url(assets/fx/flame${i % 3}.png)"></div>`;
});

// ------------------------------------------------------------------ markup
const pb = man.panel_blue, pr = man.panel_red, ml = man.logo_mlbb;
const defs = `
<svg width="0" height="0" style="position:absolute"><defs>
  <linearGradient id="gs-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8fbff"/><stop offset=".45" stop-color="#3cc4f5"/><stop offset="1" stop-color="#0d5fae"/></linearGradient>
  <linearGradient id="gs-r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe0b0"/><stop offset=".45" stop-color="#ff6a2a"/><stop offset="1" stop-color="#a51b0a"/></linearGradient>
  <linearGradient id="gk-b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bff4ff"/><stop offset=".5" stop-color="#2aa8ec"/><stop offset="1" stop-color="#0b4f96"/></linearGradient>
  <linearGradient id="gk-r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd27a"/><stop offset=".5" stop-color="#e8541c"/><stop offset="1" stop-color="#7a1205"/></linearGradient>
  <radialGradient id="gf-b" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#143a6e"/><stop offset="1" stop-color="#050d1f"/></radialGradient>
  <radialGradient id="gf-r" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#5a1408"/><stop offset="1" stop-color="#170402"/></radialGradient>
  <linearGradient id="gcrown" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2b8"/><stop offset="1" stop-color="#c88a1c"/></linearGradient>
  <linearGradient id="gpanel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff3b30"/><stop offset=".5" stop-color="#e8ecf5"/><stop offset="1" stop-color="#2f7bff"/></linearGradient>
  <linearGradient id="gban" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e01a22"/><stop offset=".42" stop-color="#5a0b16"/><stop offset=".58" stop-color="#0b1d5a"/><stop offset="1" stop-color="#1f5bff"/></linearGradient>
</defs></svg>`;

const world = `
 <div id="pm-world" data-layout-ignore>
  <div id="pm-bg" class="abs" style="left:-560px;top:-400px;width:2200px;height:2150px"></div>
  <div id="pm-stars" class="abs" style="left:-560px;top:-400px;width:2200px;height:1100px;background-image:url(assets/fx/stars.png)"></div>
  <div id="pm-moonglow" class="gl" style="left:139px;top:14px;width:160px;height:160px;background-image:url(assets/fx/glow-w.png)"></div>
  <div id="pm-moon" class="abs" style="left:200px;top:62px;width:46px;height:46px;border-radius:50%;box-shadow:12px -6px 0 0 #e4ecff"></div>
  <div id="pm-bokeh" class="abs" style="left:-760px;top:180px;width:2600px;height:600px;background-image:url(assets/bokeh/bokeh-far-a.png);background-size:1150px 700px"></div>
  <div id="pm-glb" class="gl" style="left:-520px;top:180px;width:1300px;height:1300px;background-image:url(assets/fx/glow-b.png)"></div>
  <div id="pm-glr" class="gl" style="left:300px;top:180px;width:1300px;height:1300px;background-image:url(assets/fx/glow-o.png)"></div>
  ${[[-200, "blue", 0], [150, "blue", -20], [330, "cyan", -8], [750, "cyan", 8], [930, "white", 20], [1280, "white", 0]].map(([x, c, r], i) =>
    `<div id="pm-beam${i}" class="beam" style="left:${x - 300}px;top:-420px;background-image:url(assets/lights/beam-${c}.png)"></div>`).join("")}
  <div id="pm-fogb" class="fog" style="left:-420px;top:560px;width:1400px;height:700px;background-image:url(assets/fx/fog-b.png)"></div>
  <div id="pm-fogr" class="fog" style="left:120px;top:600px;width:1400px;height:700px;background-image:url(assets/fx/fog-r.png)"></div>
  ${[0, 1, 2, 3, 4, 5].map((i) => `<div id="pm-streak${i}" class="lstreak ${i < 3 ? "lb" : "lr"}" style="left:${i < 3 ? -60 + i * 70 : 760 + (i - 3) * 90}px;top:${1050 + (i % 3) * 70}px"></div>`).join("")}
  ${flames}
  <svg id="pm-bolts-mid" class="bolts" viewBox="0 0 ${W} ${H}">${boltsIn.mid}</svg>

  <!-- header + mark -->
  ${line("pm-head", 522, 210, 760, "t-head", `<span class="deco">//</span> ${chars("head", "TONIGHT • MALAM NI • FRIENDLY CLASH")} <span class="deco">//</span>`, ";transform:rotate(-3deg)")}
  <img id="pm-mlbb" class="abs" src="assets/layers/logo_mlbb.png" alt="" style="left:${ml.x}px;top:${ml.y}px;width:${ml.w}px;height:${ml.h}px;opacity:0">
  <div id="pm-sw-mlbb" class="sweep" style="left:${ml.x}px;top:${ml.y}px;width:${ml.w}px;height:${ml.h}px;-webkit-mask-image:url(assets/layers/logo_mlbb.png);mask-image:url(assets/layers/logo_mlbb.png)"><div id="pm-sb-mlbb" class="sb"></div></div>

  <!-- team badges -->
  <div id="pm-bglow-b" class="gl" style="left:-80px;top:120px;width:420px;height:420px;background-image:url(assets/fx/glow-b.png)"></div>
  <div id="pm-bglow-r" class="gl" style="left:750px;top:120px;width:420px;height:420px;background-image:url(assets/fx/glow-o.png)"></div>
  ${badge("b", 130, 250)}
  ${line("pm-b-w1", 130, 394, 260, "t-team1", chars("bw1", "BUDAK"))}
  ${line("pm-b-w2", 130, 418, 300, "t-team2 t-ice", chars("bw2", "CAMAR", "ch ice"))}
  ${ribbon("b", 130, 503, "EST. CAMAR SQUAD")}
  <svg id="pm-b-crown" class="abs crown" viewBox="0 0 30 18" style="left:115px;top:486px;width:30px;height:18px"><path d="${CROWN}" fill="url(#gcrown)"/></svg>
  ${badge("r", 960, 250)}
  ${line("pm-r-w1", 960, 394, 260, "t-team1", chars("rw1", "WARDEN"))}
  ${line("pm-r-w2", 960, 418, 300, "t-team2 t-fire", chars("rw2", "CAMAR", "ch fire"))}
  ${ribbon("r", 960, 503, "WARDEN TEAM")}
  <svg id="pm-r-crown" class="abs crown" viewBox="0 0 30 18" style="left:945px;top:486px;width:30px;height:18px"><path d="${CROWN}" fill="url(#gcrown)"/></svg>

  <!-- line-up panels: plain framed photos -->
  <div id="pm-pb" class="panel" style="left:${pb.x}px;top:${pb.y}px;width:${pb.w}px;height:${pb.h}px;clip-path:polygon(0 0,${pb.w}px 0,${pb.w - 45}px ${pb.h}px,0 ${pb.h}px)">
    <div id="pm-pb-in" class="pin"><img id="pm-pb-img" src="assets/layers/panel_blue.jpg" alt="" style="width:${pb.w}px;height:${pb.h}px"></div>
    <div id="pm-pb-scan" class="scan scan-b"></div>
  </div>
  <svg id="pm-pb-frame" class="pframe" viewBox="-6 -6 ${pb.w + 12} ${pb.h + 12}" style="left:${pb.x - 6}px;top:${pb.y - 6}px;width:${pb.w + 12}px;height:${pb.h + 12}px">
    <path id="pm-pb-edge" class="draw" pathLength="1" d="M-2,0 L${pb.w},0 L${pb.w - 45},${pb.h}" fill="none" stroke="#5fd0ff" stroke-width="4"/>
    <path id="pm-pb-zap" class="zapline" pathLength="1" d="M-2,0 L${pb.w},0 L${pb.w - 45},${pb.h}" fill="none" stroke="#e8fbff" stroke-width="2.4"/>
  </svg>
  <div id="pm-pr" class="panel" style="left:${pr.x}px;top:${pr.y}px;width:${pr.w}px;height:${pr.h}px;clip-path:polygon(45px 0,${pr.w}px 0,${pr.w}px ${pr.h}px,0 ${pr.h}px)">
    <div id="pm-pr-in" class="pin"><img id="pm-pr-img" src="assets/layers/panel_red.jpg" alt="" style="width:${pr.w}px;height:${pr.h}px"></div>
    <div id="pm-pr-scan" class="scan scan-r"></div>
  </div>
  <svg id="pm-pr-frame" class="pframe" viewBox="-6 -6 ${pr.w + 12} ${pr.h + 12}" style="left:${pr.x - 6}px;top:${pr.y - 6}px;width:${pr.w + 12}px;height:${pr.h + 12}px">
    <path id="pm-pr-edge" class="draw" pathLength="1" d="M${pr.w + 2},0 L45,0 L0,${pr.h}" fill="none" stroke="#ff8a3a" stroke-width="4"/>
    <path id="pm-pr-zap" class="zapline" pathLength="1" d="M${pr.w + 2},0 L45,0 L0,${pr.h}" fill="none" stroke="#fff0d8" stroke-width="2.4"/>
  </svg>

  <!-- VS -->
  <div id="pm-vsglow" class="gl" style="left:343px;top:494px;width:400px;height:400px;background-image:url(assets/fx/glow-w.png)"></div>
  <svg id="pm-vs-hex" class="abs" viewBox="-130 -130 260 260" style="left:413px;top:564px;width:260px;height:260px;overflow:visible">
    <path id="pm-hex-l" class="draw" pathLength="1" d="M0,-118 L-102,-59 L-102,59 L0,118" fill="none" stroke="#6fd6ff" stroke-width="9" stroke-linejoin="round"/>
    <path id="pm-hex-r" class="draw" pathLength="1" d="M0,-118 L102,-59 L102,59 L0,118" fill="none" stroke="#ff8a32" stroke-width="9" stroke-linejoin="round"/>
  </svg>
  <div id="pm-vs-v" class="vsl ice" style="left:${543 - 128}px;top:${694 - 112}px">V</div>
  <div id="pm-vs-s" class="vsl fire" style="left:${543 - 22}px;top:${694 - 86}px">S</div>

  <!-- title -->
  ${line("pm-friendly", 563, 206, 900, "t-title t-ice", chars("fr", "FRIENDLY", "ch ice"), ";transform:rotate(-4deg) scaleX(.72)")}
  ${line("pm-match", 548, 330, 820, "t-title2 t-fire", chars("mt", "MATCH", "ch fire"), ";transform:rotate(-4deg) scaleX(.8)")}

  <!-- banner + time -->
  <svg id="pm-banner" class="abs" viewBox="0 0 820 170" style="left:122px;top:962px;width:820px;height:170px">
    <path d="M8,150 L60,40 L40,40 L120,20 L760,14 L812,22 L780,70 L800,72 L760,128 L700,132 L716,150 L200,158 L150,148 Z" fill="url(#gban)" stroke="rgba(255,255,255,.35)" stroke-width="2"/>
    <path d="M60,40 L20,112 L8,150 L0,118 Z M780,70 L820,40 L800,90 Z" fill="#ff2a2a" opacity=".8"/>
    <path d="M700,132 L760,128 L812,96 L790,150 Z" fill="#2a63ff" opacity=".85"/>
  </svg>
  ${line("pm-malam", 550, 962, 760, "t-brush", chars("mn", "MALAM NI"), ";transform:rotate(-3deg) scaleX(.86)")}
  <svg id="pm-jam" class="abs" viewBox="0 0 447 58" style="left:320px;top:1102px;width:447px;height:58px">
    <path d="M0,8 L14,0 L433,0 L447,8 L447,50 L433,58 L14,58 L0,50 Z" fill="rgba(4,8,22,.92)" stroke="url(#gpanel)" stroke-width="2.4"/>
    <g id="pm-clock" transform="translate(40 29)"><circle r="14" fill="none" stroke="#fff" stroke-width="3"/>
      <line id="pm-hand-h" x1="0" y1="0" x2="0" y2="-7.5" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
      <line id="pm-hand-m" x1="0" y1="0" x2="0" y2="-11" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></g>
    <path d="M64,29 H86 M362,29 H384" stroke="#fff" stroke-width="3"/>
    <g id="pm-pad" transform="translate(388 16)"><path d="M8,4 H32 Q38,4 39,12 L40,19 Q40,25 35,24 L30,19 H10 L5,24 Q0,25 0,19 L1,12 Q2,4 8,4 Z" fill="none" stroke="#fff" stroke-width="2.6"/><path d="M8,13 H15 M11.5,9.5 V16.5" stroke="#fff" stroke-width="2.2"/><circle cx="29" cy="11" r="1.8" fill="#fff"/><circle cx="33" cy="15" r="1.8" fill="#fff"/></g>
  </svg>
  ${line("pm-jamt", 543, 1113, 300, "t-jam", chars("jam", "JAM 9:00 MALAM"))}
  ${line("pm-tagb", 538, 1170, 760, "t-tagb", ["LIVE", "SCRIM", "SANTUI", "SEMANGAT KESUKANAN"].map((w, i) => `${i ? `<span id="pm-dot${i}" class="dot">•</span>` : `<span class="dash">◆ ———</span>`}<span id="pm-tw${i}" class="tw">${w}</span>`).join("") + `<span class="dash">——— ◆</span>`)}
  ${ICONS.map(([label, d], i) => `
  <svg id="pm-lane${i}" class="abs lane" viewBox="0 0 60 60" style="left:${LANE_X[i] - 24}px;top:1206px;width:48px;height:48px"><path id="pm-lanep${i}" class="draw" pathLength="1" d="${d}" fill="rgba(255,255,255,.07)" stroke="#e9eef7" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/></svg>
  ${line("pm-lanel" + i, LANE_X[i], 1252, 120, "t-lane", chars("ln" + i, label))}
  ${ring("l" + i, "ring-w", LANE_X[i], 1230, 150)}`).join("")}
  ${line("pm-foot", 541, 1303, 760, "t-foot", `<span class="fb">${chars("ftb", "MOBILE LEGENDS :")}</span> <span class="fo">${chars("fto", "BANG BANG")}</span>`)}

  <img id="pm-poster" class="abs" src="assets/layers/poster.jpg" alt="" style="left:0;top:0;width:${W}px;height:${H}px;opacity:0">
  ${ring("mlbb", "ring-w", 542, 97, 360)}
  ${ring("b", "ring-b", 130, 335, 420)}${ring("r", "ring-o", 960, 335, 420)}
  ${ring("pb", "ring-b", 230, 775, 620)}${ring("pr", "ring-o", 850, 775, 620)}
  ${ring("v1", "ring-w", 543, 694, 560)}${ring("v2", "ring-o", 543, 694, 560)}${ring("v3", "ring-b", 543, 694, 560)}
  ${ring("m1", "ring-o", 576, 430, 520)}${ring("ban", "ring-w", 532, 1050, 700)}${ring("jam", "ring-w", 360, 1131, 160)}
  ${ring("fin", "ring-w", 540, 420, 900)}
  ${bursts}
  <svg id="pm-bolts-front" class="bolts" viewBox="0 0 ${W} ${H}">${boltsIn.front}</svg>
 </div>`;

const teaser = `
<div id="pm-teaser" class="full" data-layout-ignore>
  ${line("pm-t0", 540, 455, 1000, "t-t0", chars("t0", Q.teaser[0].text))}
  ${line("pm-t1", 540, 560, 1060, "t-t1", chars("t1", Q.teaser[1].text))}
  ${line("pm-t2", 540, 760, 1060, "t-t2 t-fire", chars("t2", Q.teaser[2].text, "ch fire"))}
</div>`;

const markup = `
<div id="root" data-composition-id="poster" data-width="${W}" data-height="${H}" data-layout-allow-overflow data-layout-allow-overlap>
 ${defs}
 <div id="pm-cam" data-layout-ignore><div id="pm-hand" data-layout-ignore><div id="pm-shake" data-layout-ignore>${world}</div></div></div>
 <div id="pm-dim" class="full" data-layout-ignore style="background:#000;opacity:0"></div>
 <div id="pm-fog-front" class="fog" data-layout-ignore style="left:-200px;top:820px;width:1400px;height:700px;background-image:url(assets/fx/smoke.png)"></div>
 <div id="pm-embers" class="full" data-layout-ignore>${embers}</div>
 <div id="pm-streak-b" class="streak" data-layout-ignore style="background:linear-gradient(90deg,rgba(0,0,0,0),rgba(90,180,255,.55) 40%,rgba(235,248,255,.95) 50%,rgba(90,180,255,.55) 60%,rgba(0,0,0,0))"></div>
 <div id="pm-streak-r" class="streak" data-layout-ignore style="background:linear-gradient(90deg,rgba(0,0,0,0),rgba(255,110,40,.55) 40%,rgba(255,240,215,.95) 50%,rgba(255,110,40,.55) 60%,rgba(0,0,0,0))"></div>
 <div id="pm-sweep" class="streak" data-layout-ignore style="width:340px;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.55) 50%,rgba(255,255,255,0))"></div>
 <div id="pm-rim-l" class="rim" data-layout-ignore style="left:0;background:linear-gradient(90deg,rgba(60,160,255,.85),rgba(60,160,255,.25) 30%,rgba(0,0,0,0))"></div>
 <div id="pm-rim-r" class="rim" data-layout-ignore style="right:0;background:linear-gradient(270deg,rgba(255,90,30,.85),rgba(255,90,30,.25) 30%,rgba(0,0,0,0))"></div>
 <div id="pm-vig" class="full" data-layout-ignore></div>
 <div id="pm-flash-b" class="full flash" data-layout-ignore style="background:radial-gradient(ellipse 70% 60% at 22% 45%,rgba(120,200,255,.95),rgba(40,120,255,.35) 45%,rgba(0,0,0,0) 80%)"></div>
 <div id="pm-flash-o" class="full flash" data-layout-ignore style="background:radial-gradient(ellipse 70% 60% at 78% 45%,rgba(255,190,110,.95),rgba(255,90,20,.35) 45%,rgba(0,0,0,0) 80%)"></div>
 <div id="pm-flash" class="full flash" data-layout-ignore style="background:radial-gradient(ellipse 80% 70% at 50% 45%,rgba(255,255,255,1),rgba(210,230,255,.75) 50%,rgba(120,160,255,.25) 85%)"></div>
 <div id="pm-black" class="full" data-layout-ignore style="background:#000"></div>
 ${teaser}
</div>`;

const font = (fam, file, w, st = "normal") => `@font-face{font-family:'${fam}';font-style:${st};font-weight:${w};src:url(assets/fonts/${file}) format('woff2')}`;
const style = `
${font("Kanit", "Kanit-700i.woff2", 700, "italic")}${font("Kanit", "Kanit-800i.woff2", 800, "italic")}${font("Kanit", "Kanit-900i.woff2", 900, "italic")}
${font("Permanent Marker", "PermanentMarker-400.woff2", 400)}${font("Rajdhani", "Rajdhani-600.woff2", 600)}${font("Rajdhani", "Rajdhani-700.woff2", 700)}
${font("Teko", "Teko-500.woff2", 500)}${font("Teko", "Teko-600.woff2", 600)}
#root{position:absolute;inset:0;overflow:hidden;background:#02040a}
#pm-cam,#pm-hand,#pm-shake,#pm-world{position:absolute;left:0;top:0;width:${W}px;height:${H}px}
#pm-cam{transform-origin:0 0}
#pm-hand,#pm-shake{transform-origin:540px 675px}
.abs,.gl,.fog,.beam,.ring,.bp,.em,.flame,.badge,.crown,.ribbon,.panel,.pframe,.vsl,.lane,.lstreak,.sweep{position:absolute;display:block}
.full{position:absolute;left:0;top:0;width:${W}px;height:${H}px}
#pm-bg{background:radial-gradient(ellipse 30% 25% at 50% 19%,#14234f 0%,rgba(8,14,38,0) 70%),linear-gradient(180deg,#081129 0%,#081129 19%,#060a1c 45%,#04050c 100%)}
#pm-stars{background-size:1100px 700px;opacity:.8}
.gl,.ring,.bp,.em{background-size:100% 100%;opacity:0;mix-blend-mode:screen}
#pm-bokeh{opacity:.32;mix-blend-mode:screen;-webkit-mask-image:linear-gradient(180deg,transparent,#000 30%,#000 60%,transparent);mask-image:linear-gradient(180deg,transparent,#000 30%,#000 60%,transparent)}
.beam{width:600px;height:1300px;background-size:100% 100%;transform-origin:300px 0;opacity:.3;mix-blend-mode:screen}
.fog{background-size:100% 100%;opacity:0;mix-blend-mode:screen}
.lstreak{width:520px;height:3px;border-radius:2px;opacity:.0;mix-blend-mode:screen;transform-origin:0 50%}
.lstreak.lb{background:linear-gradient(90deg,rgba(80,170,255,0),rgba(140,210,255,.95),rgba(80,170,255,0))}
.lstreak.lr{background:linear-gradient(90deg,rgba(255,120,40,0),rgba(255,190,120,.95),rgba(255,120,40,0))}
.flame{background-size:100% 100%;opacity:0;mix-blend-mode:screen;transform-origin:50% 100%}
.bolts{position:absolute;left:0;top:0;width:${W}px;height:${H}px;mix-blend-mode:screen;overflow:visible}
.sweep{mix-blend-mode:screen;overflow:hidden;-webkit-mask-size:100% 100%;mask-size:100% 100%;opacity:0}
.sb{position:absolute;left:0;top:-20%;width:38%;height:140%;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.95) 50%,rgba(255,255,255,0))}
.tline{position:absolute;text-align:center;white-space:nowrap;line-height:1}
.ch{display:inline-block;opacity:0}
.sp{display:inline-block;width:.28em}
.ice{background-image:linear-gradient(100deg,rgba(255,255,255,0) 42%,rgba(255,255,255,.95) 50%,rgba(255,255,255,0) 58%),linear-gradient(180deg,#ffffff 0%,#eef3fb 28%,#aab7cb 47%,#5b6a83 53%,#dbe3ef 72%,#ffffff 100%);
  background-size:400% 100%,100% 100%;background-position:var(--sx,120%) 0,0 0;-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-stroke:2px #0b1222}
.fire{background-image:linear-gradient(180deg,rgba(255,255,190,.55),rgba(255,120,20,0) 45%,rgba(120,10,0,.55)),url(assets/fx/fire-tex.jpg);background-size:100% 100%,260px 520px;background-position:0 0,0 var(--fy,0px);
  -webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-stroke:2px #2a0702}
.t-head{font:400 23px 'Permanent Marker';color:#fff;letter-spacing:1px;filter:drop-shadow(0 3px 0 rgba(0,0,0,.6))}
.t-head .deco{color:#cfd9ea;opacity:0}
.t-team1{font:800 italic 35px 'Kanit';color:#fff;letter-spacing:1px;filter:drop-shadow(0 3px 0 #030812)}
.t-team2{font:900 italic 52px 'Kanit';letter-spacing:1px}
.t-ice.t-team2 .ch{filter:drop-shadow(0 4px 0 #031021) drop-shadow(0 0 10px rgba(80,190,255,.7))}
.t-fire.t-team2 .ch{filter:drop-shadow(0 4px 0 #1a0401) drop-shadow(0 0 10px rgba(255,110,30,.7))}
.t-team2 .ch.ice{background-image:linear-gradient(100deg,rgba(255,255,255,0) 42%,rgba(255,255,255,.95) 50%,rgba(255,255,255,0) 58%),linear-gradient(180deg,#d9fbff 0%,#5fd6ff 45%,#1683d6 75%,#0c4f99 100%)}
.ribbon{width:210px;height:46px}
.rtext{position:absolute;left:0;top:0;width:210px;height:46px;line-height:46px;text-align:center;font:700 15px 'Rajdhani';color:#eef6ff;letter-spacing:1px;white-space:nowrap}
#pm-b-ribbon,#pm-r-ribbon,.crown,.badge .seg,.badge .spike,#pm-b-head,#pm-r-head,#pm-b-tail,#pm-r-tail{opacity:0}
.panel{overflow:hidden}
.pin{position:absolute;inset:0;clip-path:inset(0% 100% 0% 0%)}
.pin img{position:absolute;left:0;top:0;transform-origin:50% 60%}
.scan{position:absolute;top:0;width:60px;height:100%;opacity:0;mix-blend-mode:screen}
.scan-b{background:linear-gradient(90deg,rgba(80,180,255,0),rgba(200,240,255,.95),rgba(80,180,255,0))}
.scan-r{background:linear-gradient(90deg,rgba(255,120,40,0),rgba(255,230,190,.95),rgba(255,120,40,0))}
.pframe{overflow:visible}
.draw{stroke-dasharray:1 1;stroke-dashoffset:1}
.zapline{stroke-dasharray:.02 .05;opacity:0;mix-blend-mode:screen}
.pframe path,.badge .draw{filter:drop-shadow(0 0 6px currentColor)}
#pm-pb-edge{color:#3fb6ff}#pm-pr-edge{color:#ff7a2a}
.vsl{font:900 italic 200px 'Kanit';line-height:1;opacity:0}
.vsl.ice{filter:drop-shadow(0 6px 0 #050b18) drop-shadow(0 0 16px rgba(120,200,255,.8))}
.vsl.fire{filter:drop-shadow(0 6px 0 #1a0401) drop-shadow(0 0 16px rgba(255,120,30,.85))}
#pm-vs-hex path{filter:drop-shadow(0 0 8px currentColor)}#pm-hex-l{color:#3fb6ff}#pm-hex-r{color:#ff7a2a}
.t-title{font:900 italic 178px 'Kanit';letter-spacing:-2px}
.t-title .ch{filter:drop-shadow(0 7px 0 #060a14) drop-shadow(0 0 18px rgba(140,200,255,.55))}
.t-title2{font:900 italic 190px 'Kanit';letter-spacing:-2px}
.t-title2 .ch{filter:drop-shadow(0 7px 0 #1a0401) drop-shadow(0 0 22px rgba(255,110,20,.75))}
#pm-friendly,#pm-match,#pm-malam,#pm-t1,#pm-b-w2,#pm-r-w2{-webkit-mask-image:url(assets/fx/grunge.png);mask-image:url(assets/fx/grunge.png);-webkit-mask-size:520px 260px;mask-size:520px 260px}
.t-brush{font:400 122px 'Permanent Marker';color:#f4f6fa;letter-spacing:2px}
.t-brush .ch{filter:drop-shadow(0 6px 0 rgba(0,0,0,.65)) drop-shadow(0 0 12px rgba(255,255,255,.35))}
#pm-banner,#pm-jam{opacity:0}
.t-jam{font:800 italic 29px 'Kanit';color:#fff;letter-spacing:1px}
.t-tagb{font:600 19px 'Rajdhani';color:#d9deea;letter-spacing:6px}
.t-tagb .tw{display:inline-block;opacity:0}
.t-tagb .dot{display:inline-block;color:#ff8a3a;margin:0 14px;opacity:0}
.t-tagb .dash{color:#8792a8;letter-spacing:0;margin:0 16px;font-size:14px;display:inline-block;opacity:0}
.lane{opacity:0;overflow:visible}
.lane path{filter:drop-shadow(0 0 5px rgba(255,255,255,.6))}
.t-lane{font:600 21px 'Teko';color:#f2f4f8;letter-spacing:1px}
.t-foot{font:700 17px 'Rajdhani';letter-spacing:9px}
.t-foot .fb{color:#5fa8ff}.t-foot .fo{color:#ff7a45}
.t-t0{font:800 italic 92px 'Kanit';color:#fff;letter-spacing:10px;filter:drop-shadow(0 0 14px rgba(140,200,255,.6))}
.t-t1{font:400 176px 'Permanent Marker';color:#fff;filter:drop-shadow(0 8px 0 rgba(0,0,0,.7)) drop-shadow(0 0 20px rgba(255,255,255,.35))}
.t-t2{font:900 italic 96px 'Kanit';letter-spacing:2px}
.t-t2 .ch{filter:drop-shadow(0 5px 0 #1a0401) drop-shadow(0 0 16px rgba(255,110,20,.75))}
#pm-dim{z-index:150}#pm-fog-front{z-index:160}#pm-embers{z-index:170}.streak{z-index:180}.rim{z-index:185}#pm-vig{z-index:190}
#pm-flash-b,#pm-flash-o{z-index:195}#pm-flash{z-index:196}#pm-black{z-index:199}#pm-teaser{z-index:205}
.flash{opacity:0;mix-blend-mode:screen}
.streak{position:absolute;left:0;top:-200px;width:260px;height:${H + 400}px;opacity:0;mix-blend-mode:screen}
.rim{position:absolute;top:0;width:90px;height:${H}px;opacity:.35;mix-blend-mode:screen}
#pm-vig{background:radial-gradient(ellipse 75% 68% at 50% 48%,rgba(0,0,0,0) 55%,rgba(0,0,0,.55) 100%)}
`;

// ------------------------------------------------------------------ timeline
const DATA = { W, H, DUR, Q, BOLTS, EMB, BURSTS, FLAMES, L: LETTERS, DEBUG: DEBUG == null ? null : +DEBUG };

const script = `
(function () {
const D = ${JSON.stringify(DATA)};
const Q = D.Q, L = D.L;
const tl = gsap.timeline({ paused: true });
function mulberry(a){return function(){a|=0;a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const rnd = mulberry(4242);
const NS = "http://www.w3.org/2000/svg";
const $ = (id) => "#" + id;

// ---------- lightning (seeded, built once)
function boltPts(a, b, rough, depth) {
  let pts = [a, b], off = rough;
  for (let d = 0; d < depth; d++) {
    const np = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
      const dx = q[0] - p[0], dy = q[1] - p[1], Ln = Math.hypot(dx, dy) || 1;
      const k = (rnd() - 0.5) * off;
      np.push([mx - dy / Ln * k, my + dx / Ln * k], q);
    }
    pts = np; off *= 0.55;
  }
  return pts;
}
function addBolt(g, a, b, w, branches) {
  const Ln = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const main = boltPts(a, b, Ln * 0.32, 7);
  const paths = [main];
  for (let k = 0; k < branches; k++) {
    const s = main[Math.floor(main.length * (0.2 + rnd() * 0.55))];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd() * 0.7);
    const len = Ln * (0.18 + rnd() * 0.25);
    paths.push(boltPts(s, [s[0] + Math.cos(ang) * len, s[1] + Math.sin(ang) * len], len * 0.4, 5));
  }
  const strokes = [[18 * w, "rgba(110,170,255,0.20)"], [7 * w, "rgba(150,205,255,0.55)"], [2.4 * w, "#ffffff"]];
  paths.forEach((pts, pi) => {
    const d = "M" + pts.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" L");
    strokes.forEach(([sw, col]) => {
      const el = document.createElementNS(NS, "path");
      el.setAttribute("d", d); el.setAttribute("fill", "none"); el.setAttribute("stroke", col);
      el.setAttribute("stroke-width", String(pi ? sw * 0.55 : sw));
      el.setAttribute("stroke-linecap", "round"); el.setAttribute("stroke-linejoin", "round");
      g.appendChild(el);
    });
  });
}
for (const [k, b] of Object.entries(D.BOLTS)) {
  for (let i = 0; i < b.n; i++) {
    const g = document.getElementById("pm-b-" + k + i);
    if (k === "vs") {
      const ang = (i / b.n) * Math.PI * 2 + 0.6 + rnd() * 0.5, r = 210 + rnd() * 120;
      addBolt(g, b.a, [b.a[0] + Math.cos(ang) * r, b.a[1] + Math.sin(ang) * r], b.w, 1);
    } else {
      const j = (rnd() - 0.5) * 60;
      addBolt(g, [b.a[0] + j, b.a[1]], [b.b[0] - j, b.b[1]], b.w, 2);
    }
  }
}
const FL = [[0, 0], [0.035, -1], [0.07, 1], [0.11, 2], [0.15, -1], [0.19, 0], [0.26, -1]];
function flick(set, n, t, pat, keep) {
  for (const [dt, v] of (pat || FL))
    for (let i = 0; i < n; i++) tl.set("#pm-b-" + set + i, { attr: { opacity: v === i || (keep && v >= 0) ? 1 : 0 } }, t + dt);
}

// ---------- camera: arrive at [cx, cy, zoom] at time t
function camAt(cx, cy, z) { return { x: 540 - cx * z, y: 675 - cy * z, scale: z }; }
const CAM = [
  [0, 540, 420, 1.6, "none"],
  [1.5, 540, 430, 1.62, "sine.inOut"],
  [3.75, 545, 455, 1.5, "sine.inOut"],
  [4.0, 543, 200, 1.75, "power3.inOut"],
  [4.75, 540, 195, 1.8, "sine.inOut"],
  [5.0, 145, 375, 1.8, "power3.inOut"],
  [7.4, 140, 390, 1.9, "sine.inOut"],
  [7.9, 235, 775, 1.85, "power2.inOut"],
  [9.6, 240, 775, 1.97, "sine.inOut"],
  [10.0, 945, 375, 1.8, "power3.inOut"],
  [12.4, 950, 390, 1.9, "sine.inOut"],
  [12.9, 845, 760, 1.85, "power2.inOut"],
  [14.0, 840, 765, 1.97, "sine.inOut"],
  [14.6, 540, 690, 1.15, "power2.inOut"],
  [17.6, 540, 700, 1.3, "sine.inOut"],
  [18.0, 543, 694, 1.72, "power3.in"],
  [18.9, 543, 700, 1.4, "power2.out"],
  [19.1, 560, 400, 1.55, "power3.inOut"],
  [20.95, 560, 390, 1.62, "sine.inOut"],
  [21.5, 558, 395, 1.7, "power4.out"],
  [21.9, 555, 420, 1.56, "power2.out"],
  [22.05, 540, 860, 1.38, "power3.inOut"],
  [23.1, 540, 855, 1.42, "sine.inOut"],
  [23.4, 540, 900, 1.52, "power2.inOut"],
  [27.0, 540, 905, 1.56, "sine.inOut"],
  [27.85, 540, 675, 1.035, "power2.inOut"],
  [28.0, 540, 675, 1.075, "power4.out"],
  [28.6, 540, 675, 1.045, "power2.out"],
  [30.0, 540, 668, 1.07, "sine.inOut"],
];
if (D.DEBUG != null) CAM.forEach((c) => { c[1] = 540; c[2] = 675; c[3] = 1; });
tl.set("#pm-cam", camAt(CAM[0][1], CAM[0][2], CAM[0][3]), 0);
for (let i = 1; i < CAM.length; i++) {
  const [t, cx, cy, z, ease] = CAM[i], t0 = CAM[i - 1][0];
  tl.to("#pm-cam", Object.assign(camAt(cx, cy, z), { duration: t - t0, ease }), t0);
}
tl.fromTo("#pm-hand", { x: -2.5 }, { x: 2.5, duration: 1.7, ease: "sine.inOut", yoyo: true, repeat: 17 }, 0);
tl.fromTo("#pm-hand", { y: -2 }, { y: 2, duration: 2.3, ease: "sine.inOut", yoyo: true, repeat: 12 }, 0);
tl.fromTo("#pm-hand", { rotation: -0.12 }, { rotation: 0.12, duration: 2.9, ease: "sine.inOut", yoyo: true, repeat: 10 }, 0);

// ---------- shakes [t, px, s]
const SH = [[Q.strike, 12, 0.4], [Q.mlbb, 8, 0.3], [Q.blue.shield, 13, 0.35], [Q.blue.panel, 18, 0.4],
  [Q.red.shield, 13, 0.35], [Q.red.panel, 18, 0.4], [Q.vs, 32, 0.7], [Q.match + 4 * Q.match_step, 22, 0.45],
  [Q.banner, 14, 0.35], [Q.jam, 6, 0.25], [Q.final, 9, 0.5]];
Q.zaps.forEach((t, i) => SH.push([t, 4 + i, 0.2]));
L.t1.forEach((_, i) => SH.push([Q.teaser[1].t + i * Q.teaser[1].step, 5, 0.12]));
L.fr.forEach((_, i) => SH.push([Q.friendly + i * Q.friendly_step, 5 + i * 0.6, 0.2]));
L.bw2.forEach((_, i) => SH.push([Q.blue.word2 + i * Q.blue.word2_step, 4, 0.12]));
L.rw2.forEach((_, i) => SH.push([Q.red.word2 + i * Q.red.word2_step, 4, 0.12]));
L.mn.forEach((_, i) => SH.push([Q.banner_letters + i * Q.banner_step, 3, 0.12]));
Q.lanes.forEach((t) => SH.push([t, 3, 0.15]));
SH.sort((a, b) => a[0] - b[0]);
if (D.DEBUG != null) SH.length = 0;
const SH2 = (SH.length ? SH : []).filter((s, i) => i === 0 || s[0] - SH[i - 1][0] > 0.02);
SH2.forEach(([t, a, len], i) => {
  const next = i + 1 < SH2.length ? SH2[i + 1][0] : D.DUR;
  len = Math.min(len, next - t - 0.01);
  const n = Math.max(2, Math.round(len / 0.06));
  const keys = [];
  for (let k = 0; k < n; k++) {
    const f = Math.pow(1 - k / n, 1.6), ang = rnd() * Math.PI * 2;
    keys.push([t + (k / n) * len, Math.cos(ang) * a * f, Math.sin(ang) * a * f, (rnd() - 0.5) * a * 0.06 * f]);
  }
  tl.set("#pm-shake", { x: keys[0][1], y: keys[0][2], rotation: keys[0][3] }, t);
  for (let k = 1; k < keys.length; k++)
    tl.to("#pm-shake", { x: keys[k][1], y: keys[k][2], rotation: keys[k][3], duration: keys[k][0] - keys[k - 1][0], ease: "sine.inOut" }, keys[k - 1][0]);
  tl.to("#pm-shake", { x: 0, y: 0, rotation: 0, duration: len / n, ease: "sine.out" }, keys[keys.length - 1][0]);
});

// ---------- helpers
const IR = { immediateRender: false };
function flash(sel, t, v, d) { tl.fromTo(sel, { opacity: v }, Object.assign({ opacity: 0, duration: d, ease: "power2.out" }, IR), t); }
function ringAt(id, t, s1, d) { tl.fromTo("#pm-ring-" + id, { scale: 0.12, opacity: 1 }, Object.assign({ scale: s1, opacity: 0, duration: d, ease: "power2.out" }, IR), t); }
function draw(sel, t, d, ease) { tl.fromTo(sel, { strokeDashoffset: 1 }, Object.assign({ strokeDashoffset: 0, duration: d, ease: ease || "power2.inOut" }, IR), t); }
function show(sel, t, d) { tl.fromTo(sel, { opacity: 0 }, Object.assign({ opacity: 1, duration: d || 0.2, ease: "power1.out" }, IR), t); }
function burst(k, dur) {
  const b = D.BURSTS[k];
  for (let i = 0; i < b.n; i++) {
    const ang = rnd() * Math.PI * 2, r = b.dist[0] + rnd() * (b.dist[1] - b.dist[0]);
    const d = (dur || 1.0) * (0.7 + rnd() * 0.6);
    tl.fromTo("#pm-p-" + k + i, { x: 0, y: 0, opacity: 1, scale: 1.2 },
      Object.assign({ x: Math.cos(ang) * r, y: Math.sin(ang) * r - 60 * rnd(), opacity: 0, scale: 0.3, duration: d, ease: "power2.out" }, IR), b.t);
  }
}
// letter animations
function typeIn(group, t0, step, opt) {
  opt = opt || {};
  L[group].forEach((id, i) => {
    const t = t0 + i * step;
    tl.fromTo($(id), { opacity: 0, y: opt.y == null ? 18 : opt.y, scale: opt.s == null ? 0.6 : opt.s },
      Object.assign({ opacity: 1, y: 0, scale: 1, duration: opt.d || 0.14, ease: "back.out(2.2)" }, IR), t);
  });
}
function slamIn(group, t0, step, opt) {
  opt = opt || {};
  L[group].forEach((id, i) => {
    const t = t0 + i * step, d = opt.d || 0.14;
    tl.fromTo($(id), { opacity: 0, scale: opt.s || 2.6, y: opt.y == null ? -24 : opt.y, rotation: opt.r == null ? -6 : opt.r },
      Object.assign({ opacity: 1, scale: 1, y: 0, rotation: 0, duration: d, ease: "power3.in" }, IR), t - d);
  });
}
function riseIn(group, t0, step) {
  L[group].forEach((id, i) => {
    const t = t0 + i * step;
    tl.fromTo($(id), { opacity: 0, y: 70, scaleY: 0.2, scaleX: 1.2 },
      Object.assign({ opacity: 1, y: 0, scaleY: 1, scaleX: 1, duration: 0.18, ease: "back.out(2)" }, IR), t - 0.06);
  });
}
function brushIn(group, t0, step) {
  L[group].forEach((id, i) => {
    const t = t0 + i * step;
    tl.fromTo($(id), { opacity: 1, clipPath: "inset(0% 100% 0% 0%)", x: -14, skewX: -12 },
      Object.assign({ clipPath: "inset(0% 0% 0% 0%)", x: 0, skewX: 0, duration: 0.12, ease: "power2.out" }, IR), t - 0.04);
  });
}
function sweepIce(sel, t, d) { tl.fromTo(sel, { "--sx": "120%" }, Object.assign({ "--sx": "-20%", duration: d || 0.8, ease: "power2.inOut" }, IR), t); }

// ---------- background life
tl.set("#pm-black", { opacity: 1 }, 0);
tl.set("#pm-embers", { opacity: 0.3 }, 0);
tl.fromTo("#pm-glb", { opacity: 0 }, { opacity: 0.55, duration: 2.5, ease: "sine.inOut" }, Q.strike);
tl.fromTo("#pm-glr", { opacity: 0 }, { opacity: 0.5, duration: 2.5, ease: "sine.inOut" }, Q.strike);
tl.fromTo("#pm-glb", { scale: 0.95 }, { scale: 1.05, duration: 1, ease: "sine.inOut", yoyo: true, repeat: 25 }, Q.strike);
tl.fromTo("#pm-glr", { scale: 1.04 }, { scale: 0.96, duration: 0.7, ease: "sine.inOut", yoyo: true, repeat: 37 }, Q.strike);
tl.fromTo("#pm-moonglow", { opacity: 0.5 }, { opacity: 0.8, duration: 2, ease: "sine.inOut", yoyo: true, repeat: 14 }, 0);
tl.fromTo("#pm-stars", { opacity: 0.55 }, { opacity: 0.9, duration: 1.3, ease: "sine.inOut", yoyo: true, repeat: 22 }, 0);
tl.fromTo("#pm-bokeh", { x: 0 }, { x: 160, duration: D.DUR, ease: "none" }, 0);
[[14, 3.3], [-18, 3.1], [10, 3.7], [-10, 3.4], [18, 2.9], [-14, 3.5]].forEach(([a, d], i) =>
  tl.fromTo("#pm-beam" + i, { rotation: a }, { rotation: -a, duration: d, ease: "sine.inOut", yoyo: true, repeat: Math.ceil(D.DUR / d) }, 0));
tl.fromTo("#pm-fogb", { x: -60, opacity: 0 }, { x: 140, opacity: 0.3, duration: 6, ease: "sine.inOut" }, 0);
tl.to("#pm-fogb", { x: 260, opacity: 0.18, duration: 24, ease: "none" }, 6);
tl.fromTo("#pm-fogr", { x: 60, opacity: 0 }, { x: -120, opacity: 0.28, duration: 6, ease: "sine.inOut" }, 0);
tl.to("#pm-fogr", { x: -260, opacity: 0.18, duration: 24, ease: "none" }, 6);
tl.fromTo("#pm-fog-front", { x: 0, opacity: 0 }, { x: -220, opacity: 0.2, duration: 10, ease: "sine.inOut" }, 0);
tl.to("#pm-fog-front", { x: -60, opacity: 0.1, duration: 20, ease: "none" }, 10);
for (let i = 0; i < 6; i++) {
  const blue = i < 3, d = 1.1 + rnd() * 0.8;
  tl.fromTo("#pm-streak" + i, { rotation: blue ? -28 : 208, x: blue ? -260 : 260, opacity: 0.9 },
    { x: blue ? 420 : -420, opacity: 0.9, duration: d, ease: "none", repeat: Math.ceil((D.DUR - 4) / d) }, 4 + rnd());
}
// flames (red side) flicker forever once lit
D.FLAMES.forEach((f, i) => {
  const t0 = Q.red.panel - 0.05 + i * 0.03;
  tl.fromTo("#" + f.id, { opacity: 0, scaleY: 0.2 }, Object.assign({ opacity: 0.95, scaleY: 1, duration: 0.3, ease: "power2.out" }, IR), t0);
  const n = Math.ceil((D.DUR - t0) / f.d);
  tl.fromTo("#" + f.id, { scaleY: 0.82, scaleX: 1.06 }, Object.assign({ scaleY: 1.16, scaleX: 0.94, duration: f.d, ease: "sine.inOut", yoyo: true, repeat: n }, IR), t0 + 0.3);
  tl.fromTo("#" + f.id, { skewX: -6 }, Object.assign({ skewX: 6, duration: f.sw, ease: "sine.inOut", yoyo: true, repeat: Math.ceil((D.DUR - t0) / f.sw) }, IR), t0 + 0.3);
});
// moving fire inside all fire letters, shimmer for ice
tl.fromTo("#root", { "--fy": "0px" }, { "--fy": "-2080px", duration: D.DUR, ease: "none" }, 0);

// ---------- ACT 1: teaser
const T0 = Q.teaser[0], T1 = Q.teaser[1], T2 = Q.teaser[2];
typeIn("t0", T0.t, T0.step, { y: 0, s: 1.5, d: 0.08 });
L.t0.forEach((id, i) => flash("#pm-flash", T0.t + i * T0.step, 0.06, 0.1));
tl.set("#pm-black", { opacity: 0 }, Q.strike);
flash("#pm-flash", Q.strike, 1, 0.24);
flash("#pm-flash-b", Q.strike + 0.02, 0.9, 0.7);
flick("sky", 3, Q.strike, [[0, 0], [0.05, -1], [0.09, 1], [0.14, 0], [0.2, 2], [0.28, -1], [0.42, 1], [0.47, -1]], true);
tl.to("#pm-t0", { y: -40, opacity: 0.55, duration: 0.4, ease: "power2.out" }, Q.strike);
slamIn("t1", T1.t, T1.step, { s: 2.8, d: 0.12 });
L.t1.forEach((id, i) => flash("#pm-flash", T1.t + i * T1.step, 0.14, 0.15));
typeIn("t2", T2.t, T2.step, { y: 30, s: 0.3, d: 0.1 });
flick("sky", 3, T2.t + 0.3, [[0, 1], [0.05, -1], [0.09, 2], [0.14, -1]]);
tl.to("#pm-teaser", { opacity: 0, scale: 0.55, y: -330, duration: 0.3, ease: "power2.in" }, Q.header - 0.05);

// ---------- header + MLBB
typeIn("head", Q.header, 0.018, { y: -10, s: 1.4, d: 0.1 });
tl.fromTo("#pm-head .deco", { opacity: 0, x: -20 }, Object.assign({ opacity: 0.8, x: 0, duration: 0.2, ease: "power2.out" }, IR), Q.header + 0.5);
tl.fromTo("#pm-mlbb", { opacity: 0, scale: 2.2 }, Object.assign({ opacity: 1, scale: 1, duration: 0.22, ease: "power3.in" }, IR), Q.mlbb - 0.22);
ringAt("mlbb", Q.mlbb, 2.4, 0.7);
flash("#pm-flash", Q.mlbb, 0.4, 0.45);
tl.set("#pm-sw-mlbb", { opacity: 1 }, Q.mlbb + 0.35);
tl.fromTo("#pm-sb-mlbb", { x: -150, skewX: -20 }, Object.assign({ x: 380, skewX: -20, duration: 0.75, ease: "power2.inOut" }, IR), Q.mlbb + 0.35);
tl.set("#pm-sw-mlbb", { opacity: 0 }, Q.mlbb + 1.1);

// ---------- whips
function whip(t, streak, dir) {
  tl.fromTo("#pm-world", { filter: "blur(0px)" }, Object.assign({ filter: "blur(7px)", duration: 0.18, ease: "power2.in" }, IR), t - 0.12);
  tl.to("#pm-world", { filter: "blur(0px)", duration: 0.22, ease: "power2.out" }, t + 0.08);
  tl.fromTo(streak, { x: dir > 0 ? -300 : 1120, opacity: 1, skewX: -18 }, Object.assign({ x: dir > 0 ? 1120 : -300, opacity: 1, skewX: -18, duration: 0.36, ease: "power2.inOut" }, IR), t - 0.16);
  tl.set(streak, { opacity: 0 }, t + 0.21);
}

// ---------- ACT 2/3: teams
function team(s, C, dirWhip, streak, flashSel, ringId) {
  whip(C.whip + 0.2, streak, dirWhip);
  const S = s === "b" ? "b" : "r";
  draw("#pm-" + S + "-rim", C.draw, 0.42, "power2.inOut");
  draw("#pm-" + S + "-rim2", C.draw + 0.12, 0.38, "power2.inOut");
  for (let i = 0; i < 6; i++)
    tl.fromTo("#pm-" + S + "-sp" + i, { scale: 0, opacity: 0, transformOrigin: i < 3 ? "100% 50%" : "0% 50%" },
      Object.assign({ scale: 1, opacity: 1, duration: 0.18, ease: "back.out(3)" }, IR), C.draw + 0.22 + (i % 3) * 0.06);
  // the hit: fill, emblem builds segment by segment
  show("#pm-" + S + "-fill", C.shield - 0.04, 0.1);
  show("#pm-" + S + "-notch", C.shield, 0.1);
  for (let k = 0; k < 7; k++)
    tl.fromTo("#pm-" + S + "-seg" + k, { scale: 0, opacity: 0, transformOrigin: "50% 50%" },
      Object.assign({ scale: 1, opacity: 1, duration: 0.16, ease: "back.out(3)" }, IR), C.shield + 0.02 + k * 0.045);
  tl.fromTo("#pm-" + S + "-head", { scale: 0, opacity: 0, transformOrigin: "50% 50%" }, Object.assign({ scale: 1, opacity: 1, duration: 0.2, ease: "back.out(3)" }, IR), C.shield - 0.02);
  tl.fromTo("#pm-" + S + "-tail", { scale: 0, opacity: 0, transformOrigin: "50% 50%" }, Object.assign({ scale: 1, opacity: 1, duration: 0.2, ease: "back.out(3)" }, IR), C.shield + 0.34);
  draw("#pm-" + S + "-ant", C.shield + 0.2, 0.3, "power2.out");
  flash(flashSel, C.shield, 0.85, 0.8);
  tl.fromTo("#pm-bglow-" + S, { opacity: 0, scale: 0.4 }, Object.assign({ opacity: 0.9, scale: 1, duration: 0.5, ease: "power2.out" }, IR), C.shield);
  tl.fromTo("#pm-bglow-" + S, { opacity: 0.9 }, Object.assign({ opacity: 0.45, duration: 0.5, ease: "sine.inOut", yoyo: true, repeat: Math.floor((D.DUR - C.shield - 0.5) / 0.5) - 1 }, IR), C.shield + 0.5);
  ringAt(ringId, C.shield, 2.6, 0.7);
  burst(s === "b" ? "blue" : "red", 0.9);
  tl.fromTo("#pm-" + S + "-crown", { opacity: 0, y: -30, scale: 2 }, Object.assign({ opacity: 1, y: 0, scale: 1, duration: 0.25, ease: "bounce.out" }, IR), C.ribbon + 0.15);
  typeIn(S + "w1", C.word1, C.word1_step, { y: 14, s: 0.5 });
  slamIn(S + "w2", C.word2, C.word2_step, { s: 2.4, r: -8 });
  sweepIce("#pm-" + S + "-w2 .ch", C.word2 + 0.75, 0.7);
  tl.fromTo("#pm-" + S + "-ribbon", { opacity: 1, scaleX: 0 }, Object.assign({ scaleX: 1, duration: 0.3, ease: "back.out(1.8)" }, IR), C.ribbon - 0.1);
  typeIn(S + "rib", C.ribbon + 0.05, 0.022, { y: 6, s: 0.8, d: 0.08 });
  // line-up panel
  const P = s === "b" ? "pb" : "pr";
  draw("#pm-" + P + "-edge", C.panel_draw, 0.45, "power2.inOut");
  tl.fromTo("#pm-" + P + "-in", { clipPath: s === "b" ? "inset(0% 100% 0% 0%)" : "inset(0% 0% 0% 100%)" },
    Object.assign({ clipPath: "inset(0% 0% 0% 0%)", duration: 0.3, ease: "power3.in" }, IR), C.panel - 0.3);
  tl.fromTo("#pm-" + P + "-scan", { x: s === "b" ? -60 : 470, opacity: 1 }, Object.assign({ x: s === "b" ? 470 : -60, duration: 0.3, ease: "power3.in" }, IR), C.panel - 0.3);
  tl.set("#pm-" + P + "-scan", { opacity: 0 }, C.panel + 0.01);
  tl.fromTo("#pm-" + P + "-img", { scale: 1.16 }, Object.assign({ scale: 1.0, duration: 6, ease: "power1.out" }, IR), C.panel - 0.3);
  flash(flashSel, C.panel, 0.6, 0.6);
  flash("#pm-flash", C.panel, 0.3, 0.3);
  ringAt(P, C.panel, 1.8, 0.6);
  tl.fromTo("#pm-" + P + "-zap", { opacity: 0.9, strokeDashoffset: 0 }, Object.assign({ opacity: 0.9, strokeDashoffset: -1, duration: 1.6, ease: "none", repeat: Math.ceil((Q.final - C.panel) / 1.6) }, IR), C.panel);
}
team("b", Q.blue, -1, "#pm-streak-b", "#pm-flash-b", "b");
flick("blue", 3, Q.blue.shield + 0.02);
flick("blue", 3, Q.blue.panel + 0.02, [[0, 2], [0.04, -1], [0.08, 0], [0.13, -1]]);
flick("blue", 3, Q.blue.panel + 0.9, [[0, 1], [0.05, -1]]);
team("r", Q.red, 1, "#pm-streak-r", "#pm-flash-o", "r");

// ---------- ACT 4: face-off, gap
const FO = Q.faceoff;
tl.fromTo("#pm-pb", { x: 0 }, { x: 16, duration: Q.gap - FO, ease: "power1.in" }, FO);
tl.fromTo("#pm-pr", { x: 0 }, { x: -16, duration: Q.gap - FO, ease: "power1.in" }, FO);
tl.fromTo("#pm-pb-frame", { x: 0 }, { x: 16, duration: Q.gap - FO, ease: "power1.in" }, FO);
tl.fromTo("#pm-pr-frame", { x: 0 }, { x: -16, duration: Q.gap - FO, ease: "power1.in" }, FO);
Q.zaps.forEach((t, i) => { flick("seam", 3, t, [[0, i % 3], [0.04, -1], [0.08, (i + 1) % 3], [0.13, -1], [0.17, (i + 2) % 3], [0.24, -1]]); flash("#pm-flash", t, 0.15 + i * 0.05, 0.25); });
tl.to("#pm-dim", { opacity: 0.25, duration: 1.2, ease: "power1.in" }, FO + 2.2);
tl.to("#pm-dim", { opacity: 0.75, duration: 0.08, ease: "power2.out" }, Q.gap);
tl.set("#pm-dim", { opacity: 0 }, Q.vs);

// ---------- ACT 5: VS
tl.fromTo("#pm-vs-v", { opacity: 0, x: -340, rotation: -16, scale: 1.4 }, Object.assign({ opacity: 1, x: 0, rotation: 0, scale: 1, duration: 0.22, ease: "power4.in" }, IR), Q.vs - 0.22);
tl.fromTo("#pm-vs-s", { opacity: 0, x: 340, rotation: 16, scale: 1.4 }, Object.assign({ opacity: 1, x: 0, rotation: 0, scale: 1, duration: 0.22, ease: "power4.in" }, IR), Q.vs - 0.22);
draw("#pm-hex-l", Q.vs, 0.35, "power2.out"); draw("#pm-hex-r", Q.vs, 0.35, "power2.out");
tl.fromTo("#pm-vsglow", { opacity: 1, scale: 0.4 }, Object.assign({ opacity: 0.45, scale: 1.2, duration: 1.0, ease: "power2.out" }, IR), Q.vs);
flash("#pm-flash", Q.vs, 1, 0.9);
flash("#pm-flash-b", Q.vs + 0.04, 0.7, 1.0); flash("#pm-flash-o", Q.vs + 0.04, 0.7, 1.0);
ringAt("v1", Q.vs, 3.6, 0.8); ringAt("v2", Q.vs + 0.07, 3.0, 0.8); ringAt("v3", Q.vs + 0.14, 2.4, 0.8);
burst("vs", 1.4);
flick("vs", 4, Q.vs + 0.02, [[0, 0], [0.05, 1], [0.1, 2], [0.15, 3], [0.2, -1], [0.3, 1], [0.36, -1], [0.5, 3], [0.55, -1]], true);
flick("seam", 3, Q.vs + 0.02, [[0, 0], [0.06, 1], [0.12, -1], [0.2, 2], [0.3, -1], [0.62, 0], [0.68, -1]]);
tl.to("#pm-pb", { x: 0, duration: 0.5, ease: "power3.out" }, Q.vs);
tl.to("#pm-pr", { x: 0, duration: 0.5, ease: "power3.out" }, Q.vs);
tl.to("#pm-pb-frame", { x: 0, duration: 0.5, ease: "power3.out" }, Q.vs);
tl.to("#pm-pr-frame", { x: 0, duration: 0.5, ease: "power3.out" }, Q.vs);
for (let t = Q.vs + 1.0; t < Q.final - 0.3; t += 0.5)
  tl.fromTo("#pm-vsglow", { opacity: 0.7 }, Object.assign({ opacity: 0.35, duration: 0.45, ease: "power2.out" }, IR), t);

// ---------- ACT 6: title
slamIn("fr", Q.friendly, Q.friendly_step, { s: 2.6, d: 0.16 });
L.fr.forEach((id, i) => {
  const t = Q.friendly + i * Q.friendly_step;
  tl.fromTo($(id), { filter: "brightness(2.6)" }, Object.assign({ filter: "brightness(1)", duration: 0.3, ease: "power2.out" }, IR), t);
  flash("#pm-flash", t, 0.12, 0.2);
});
riseIn("mt", Q.match, Q.match_step);
const MH = Q.match + 4 * Q.match_step;
flash("#pm-flash", MH, 0.85, 0.7); flash("#pm-flash-o", MH + 0.04, 0.8, 1.0);
ringAt("m1", MH, 3.2, 0.8);
burst("match", 1.2);
sweepIce("#pm-friendly .ch", MH + 0.3, 0.8);

// ---------- ACT 7: details
const BN = Q.banner;
tl.fromTo("#pm-banner", { opacity: 1, clipPath: "inset(0% 50% 0% 50%)", scaleY: 0.3 }, Object.assign({ clipPath: "inset(0% 0% 0% 0%)", scaleY: 1, duration: 0.28, ease: "power3.in" }, IR), BN - 0.28);
flash("#pm-flash", BN, 0.5, 0.5); flash("#pm-flash-b", BN + 0.03, 0.4, 0.6); flash("#pm-flash-o", BN + 0.03, 0.4, 0.6);
ringAt("ban", BN, 2.2, 0.7);
brushIn("mn", Q.banner_letters, Q.banner_step);
tl.fromTo("#pm-jam", { opacity: 0, scaleX: 0.05 }, Object.assign({ opacity: 1, scaleX: 1, duration: 0.3, ease: "power3.out" }, IR), Q.clock - 0.15);
tl.fromTo("#pm-hand-m", { rotation: 0 }, Object.assign({ rotation: 720, svgOrigin: "0 0", duration: Q.jam - Q.clock, ease: "power2.inOut" }, IR), Q.clock);
tl.fromTo("#pm-hand-h", { rotation: 200 }, Object.assign({ rotation: 270, svgOrigin: "0 0", duration: Q.jam - Q.clock, ease: "power2.inOut" }, IR), Q.clock);
ringAt("jam", Q.jam, 1.6, 0.5);
flash("#pm-flash", Q.jam, 0.25, 0.3);
typeIn("jam", Q.jam, Q.jam_step, { y: 10, s: 1.6, d: 0.1 });
tl.fromTo("#pm-tagb .dash", { opacity: 0, scaleX: 0 }, Object.assign({ opacity: 1, scaleX: 1, duration: 0.3, ease: "power2.out" }, IR), Q.tag_words[0] - 0.15);
Q.tag_words.forEach((t, i) => {
  tl.fromTo("#pm-tw" + i, { opacity: 0, y: 12 }, Object.assign({ opacity: 1, y: 0, duration: 0.2, ease: "power2.out" }, IR), t);
  if (i) tl.fromTo("#pm-dot" + i, { opacity: 0, scale: 3 }, Object.assign({ opacity: 1, scale: 1, duration: 0.15, ease: "back.out(3)" }, IR), t - 0.08);
});
Q.lanes.forEach((t, i) => {
  tl.fromTo("#pm-lane" + i, { opacity: 0, scale: 0.2, y: 20 }, Object.assign({ opacity: 1, scale: 1, y: 0, duration: 0.28, ease: "back.out(2.6)" }, IR), t - 0.06);
  draw("#pm-lanep" + i, t - 0.06, 0.35, "power2.out");
  ringAt("l" + i, t, 1.6, 0.5);
  typeIn("ln" + i, t + 0.08, 0.03, { y: 8, s: 0.6, d: 0.1 });
});
typeIn("ftb", Q.footer, 0.02, { y: 6, s: 0.6, d: 0.08 });
typeIn("fto", Q.footer + 0.3, 0.02, { y: 6, s: 0.6, d: 0.08 });

// ---------- ACT 8: the poster itself
tl.fromTo("#pm-poster", { opacity: 0 }, Object.assign({ opacity: D.DEBUG == null ? 1 : D.DEBUG, duration: 0.2, ease: "none" }, IR), Q.final - 0.1);
flash("#pm-flash", Q.final, 0.95, 0.9);
flash("#pm-flash-b", Q.final + 0.04, 0.5, 1.0); flash("#pm-flash-o", Q.final + 0.04, 0.5, 1.0);
ringAt("fin", Q.final, 2.2, 0.9);
flick("sky", 3, Q.final, [[0, 1], [0.05, -1], [0.1, 2], [0.18, -1]]);
tl.fromTo("#pm-sweep", { x: -400, opacity: 1, skewX: -20 }, Object.assign({ x: 1200, opacity: 1, skewX: -20, duration: 0.9, ease: "power2.inOut" }, IR), Q.final + 0.45);
tl.set("#pm-sweep", { opacity: 0 }, Q.final + 1.36);

// ---------- rim + embers
tl.fromTo(".rim", { opacity: 0.1 }, { opacity: 0.4, duration: 3.9, ease: "sine.in", immediateRender: false }, 0.1);
for (let t = Q.mlbb; t < D.DUR - 0.3; t += 0.5) {
  if (t >= Q.gap && t < Q.vs) continue;
  const strong = Math.abs((t - Q.mlbb) % 2) < 0.01;
  tl.fromTo(".rim", { opacity: strong ? 1 : 0.75 }, Object.assign({ opacity: 0.35, duration: 0.45, ease: "power2.out" }, IR), t);
}
for (const e of D.EMB) {
  const reps = Math.ceil((D.DUR - e.off) / e.d);
  tl.fromTo("#" + e.id, { y: 0, x: 0 }, Object.assign({ y: -e.dist, x: e.drift, duration: e.d, ease: "none", repeat: reps - 1 }, IR), e.off);
  tl.fromTo("#" + e.id, { opacity: 0 }, Object.assign({ opacity: 0.95, duration: e.d / 2, ease: "sine.inOut", yoyo: true, repeat: reps * 2 - 1 }, IR), e.off);
}
tl.fromTo("#pm-embers", { opacity: 0.3 }, Object.assign({ opacity: 1, duration: 1.5, ease: "power2.out" }, IR), Q.blue.panel - 1.0);

tl.set({}, {}, D.DUR);
window.__timelines["poster"] = tl;
})();
`;

fs.mkdirSync("compositions", { recursive: true });
fs.writeFileSync("compositions/poster.html", `<template>\n<style>${style}</style>\n${markup}\n<script>${script}</script>\n</template>\n`);

fs.writeFileSync("index.html", `<!doctype html>
<html lang="ms">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <title>FRIENDLY MATCH — Budak Camar vs Warden Camar</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: #000; }
      #root { position: relative; width: 100%; height: 100%; overflow: hidden; background: #02040a; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${DUR}" data-width="${W}" data-height="${H}" data-fps="30">
      <div id="poster" data-composition-id="poster" data-composition-src="compositions/poster.html" data-start="0" data-duration="${DUR}"
        data-track-index="1" data-track-kind="graphics" data-width="${W}" data-height="${H}" style="z-index:1"></div>
      <audio id="music" class="clip" src="assets/audio/epic-battle.wav" data-start="0" data-duration="${DUR}" data-track-index="0" data-volume="1"></audio>
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`);
console.log("built", Object.entries(LETTERS).map(([k, v]) => k + ":" + v.length).join(" "));
