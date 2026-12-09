// FRIENDLY MATCH v2 — the 5 vs 5 line-up poster rebuilt as a motion graphic.
// Every text is live type animated letter by letter; badges, number plates, panels, VS, info bar
// and icons are vector graphics; the arena is generated. Taken from the poster: the MLBB mark, the
// two team emblems, the nine hero avatars (circles) and the closing full poster.
// The player names live in assets/src/roster.json (kept out of the repo, like the poster).
// Usage (from the project folder): node scripts/build.mjs
import fs from "node:fs";

const W = 1080, H = 1350;          // video
const PW = 1024, PH = 1280;        // poster: every coordinate below is in poster pixels
const S = W / PW;                  // world scale (1.0546875)
const man = JSON.parse(fs.readFileSync("assets/layers/layers.json", "utf8"));
const Q = JSON.parse(fs.readFileSync("cues.json", "utf8"));
const ROSTER = JSON.parse(fs.readFileSync("assets/src/roster.json", "utf8"));
const DUR = Q.duration;
// LAYOUT_DEBUG=<poster opacity> pins the camera at 1:1 and drops the shakes, to compare with the poster
const DEBUG = process.env.LAYOUT_DEBUG;

function mulberry(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const R = mulberry(77);
const esc = (c) => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c);

// ------------------------------------------------------------------ text helpers
const LETTERS = {}; // group -> [ids]
function chars(group, text, cls = "ch") {
  LETTERS[group] = LETTERS[group] || [];
  return [...text].map((c) => {
    if (c === " ") return `<span class="sp"> </span>`;
    const id = `pm-${group}-${LETTERS[group].length}`;
    LETTERS[group].push(id);
    return `<span id="${id}" class="${cls}">${esc(c)}</span>`;
  }).join("");
}
// absolutely placed text line, centred on cx (align "c") or starting at cx (align "l")
const line = (id, cx, top, w, cls, inner, extra = "", align = "c") =>
  `<div id="${id}" class="tline ${cls}" style="left:${align === "c" ? cx - w / 2 : cx}px;top:${top}px;width:${w}px;text-align:${align === "c" ? "center" : "left"}${extra}">${inner}</div>`;

// ------------------------------------------------------------------ layout constants
const ROWY = [655, 751, 846, 941, 1036];
const COL = {
  b: { num: 92, ava: 167.5, name: 220, panel: [98, 474], c1: "#3fa4ff", c2: "#9fdcff", dark: "rgba(3,12,34,.88)", accent: "#3fb6ff" },
  r: { num: 585, ava: 652.5, name: 703, panel: [588, 958], c1: "#ff3b3b", c2: "#ffb0a0", dark: "rgba(30,4,6,.88)", accent: "#ff3a3a" },
};
const AVA = man.avatars;
// per-name width fit to the poster (its designer squeezed the long names, widened the short ones)
const NAME_SX = { b: [0.913, 1.107, 1.035, 1.05, 1.03], r: [0.913, 0.99, 0.99, 0.99, 0.913] };
const ICONS = [ // lane icons (gold, exp, mid, jungle, roam), 60x60 box
  "M10,44 L10,22 L21,32 L30,13 L39,32 L50,22 L50,44 Z M10,51 L50,51",
  "M14,14 L46,46 M46,14 L14,46 M9,39 L21,51 M39,51 L51,39",
  "M30,5 L36,24 L55,30 L36,36 L30,55 L24,36 L5,30 L24,24 Z",
  "M15,11 Q29,30 17,50 M30,8 Q44,30 32,53 M45,11 Q56,30 46,48",
  "M30,5 L50,13 L48,34 Q44,48 30,55 Q16,48 12,34 L10,13 Z M30,19 L30,41 M19,30 L41,30",
];
const LANE_X = [193, 232, 270, 307, 346];
const CROWN = "M2,16 L2,6 L9,11 L15,2 L21,11 L28,6 L28,16 Z";

// lightning sets (poster coords)
const BOLTS = {
  sky: { n: 3, a: [470, -60], b: [560, 520], host: "front", w: 1.3 },
  crack: { n: 3, a: [586, 300], b: [452, 680], host: "front", w: 1.0 },
  seam: { n: 3, a: [530, 560], b: [495, 1100], host: "mid", w: 0.9 },
  blue: { n: 3, a: [-10, 380], b: [120, 820], host: "mid", w: 0.8 },
  vs: { n: 4, a: [515, 495], b: null, host: "front", w: 0.9 },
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

// spark bursts (poster coords)
const BURSTS = {
  mlbb: { c: [512, 77], col: "m", n: 14, t: Q.mlbb, dist: [90, 260] },
  malam: { c: [530, 300], col: "o", n: 22, t: Q.drop, dist: [150, 420] },
  eb: { c: [281, 420], col: "b", n: 16, t: Q.blue.emblem, dist: [100, 260] },
  er: { c: [747, 410], col: "o", n: 18, t: Q.red.emblem, dist: [100, 260] },
  vs: { c: [515, 495], col: "m", n: 26, t: Q.vs, dist: [180, 520] },
  done: { c: [512, 845], col: "m", n: 24, t: Q.roster_done, dist: [200, 560] },
};
Q.rows.forEach(([tb, tr], k) => {
  BURSTS["nb" + k] = { c: [COL.b.num, ROWY[k]], col: "b", n: 9, t: tb, dist: [40, 140] };
  BURSTS["nr" + k] = { c: [COL.r.num, ROWY[k]], col: "o", n: 9, t: tr, dist: [40, 140] };
});
BURSTS.special = { c: [AVA.b1[0], ROWY[4]], col: "b", n: 20, t: Q.special_reveal, dist: [60, 220] };
let bursts = "";
for (const [k, b] of Object.entries(BURSTS))
  for (let i = 0; i < b.n; i++) {
    const col = b.col === "m" ? (i % 2 ? "o" : "b") : b.col;
    const s = 8 + R() * 16;
    bursts += `<div id="pm-p-${k}${i}" class="bp" style="left:${(b.c[0] - s / 2).toFixed(0)}px;top:${(b.c[1] - s / 2).toFixed(0)}px;width:${s.toFixed(0)}px;height:${s.toFixed(0)}px;background-image:url(assets/fx/ember-${col}.png)"></div>`;
  }
const ring = (id, img, cx, cy, size) =>
  `<div id="pm-ring-${id}" class="ring" style="left:${cx - size / 2}px;top:${cy - size / 2}px;width:${size}px;height:${size}px;background-image:url(assets/fx/${img}.png)"></div>`;

// flames (red side): along the bottom right, bases hidden behind the info bar / crystals
const FLAMES = [];
let flames = "";
[[612, 1168, 70], [668, 1170, 90], [730, 1168, 76], [792, 1171, 96], [852, 1168, 80], [906, 1170, 88],
  [990, 760, 70], [1010, 900, 84], [996, 1040, 76], [1016, 1180, 92]].forEach(([x, y, w], i) => {
  const h = w * 1.6;
  FLAMES.push({ id: `pm-fl${i}`, d: 0.12 + R() * 0.1, sw: 0.35 + R() * 0.3 });
  flames += `<div id="pm-fl${i}" class="flame" style="left:${x - w / 2}px;top:${y - h}px;width:${w}px;height:${h}px;background-image:url(assets/fx/flame${i % 3}.png)"></div>`;
});

// ------------------------------------------------------------------ vector parts
const defs = `
<svg width="0" height="0" style="position:absolute"><defs>
  <linearGradient id="gnb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f7cf0"/><stop offset="1" stop-color="#0a2263"/></linearGradient>
  <linearGradient id="gnr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8262b"/><stop offset="1" stop-color="#5c0709"/></linearGradient>
  <linearGradient id="grb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfefff"/><stop offset=".5" stop-color="#3fa4ff"/><stop offset="1" stop-color="#0d3f9a"/></linearGradient>
  <linearGradient id="grr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd0c0"/><stop offset=".5" stop-color="#ff3b3b"/><stop offset="1" stop-color="#7a0a0a"/></linearGradient>
  <linearGradient id="gpb" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a1c4a" stop-opacity=".95"/><stop offset="1" stop-color="#030a1e" stop-opacity=".9"/></linearGradient>
  <linearGradient id="gpr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a070a" stop-opacity=".95"/><stop offset="1" stop-color="#1a0305" stop-opacity=".9"/></linearGradient>
  <linearGradient id="gbar" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3fa4ff"/><stop offset=".5" stop-color="#c9d3e6"/><stop offset="1" stop-color="#ff3b3b"/></linearGradient>
  <linearGradient id="gcrown" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2b8"/><stop offset="1" stop-color="#c88a1c"/></linearGradient>
  <linearGradient id="gcb" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#0b3a9e"/><stop offset=".6" stop-color="#47b4ff"/><stop offset="1" stop-color="#e6f7ff"/></linearGradient>
  <linearGradient id="gcr" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#6a0606"/><stop offset=".6" stop-color="#ff3030"/><stop offset="1" stop-color="#ffd9cc"/></linearGradient>
  <radialGradient id="gmys" cx=".5" cy=".42" r=".6"><stop offset="0" stop-color="#173a7a"/><stop offset=".7" stop-color="#071433"/><stop offset="1" stop-color="#02050d"/></radialGradient>
  <radialGradient id="geye" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#7ff3ff"/><stop offset="1" stop-color="#14b8ff" stop-opacity="0"/></radialGradient>
  <clipPath id="cmys"><circle cx="0" cy="0" r="31"/></clipPath>
</defs></svg>`;

function rowMarkup(side, k) {
  const C = COL[side], cy = ROWY[k], [x0, x1] = C.panel, w = x1 - x0;
  const blue = side === "b";
  const names = ROSTER[blue ? "blue" : "red"][k];
  const grp = `n${side}${k}`;
  const special = blue && k === 4;
  // panel: chamfered right end, outline drawn on
  const pd = `M0,2 L${w - 14},2 L${w - 2},14 L${w - 2},${86} L${w - 14},${98} L0,98`;
  const panel = `
  <svg id="pm-pn-${side}${k}" class="rpanel" viewBox="0 0 ${w} 100" style="left:${x0}px;top:${cy - 50}px;width:${w}px;height:100px">
    <path d="${pd} Z" fill="url(#gp${side})"/>
    <path d="M6,10 L${w - 20},10" stroke="${C.c2}" stroke-opacity=".18" stroke-width="1.5"/>
    <path id="pm-pe-${side}${k}" class="draw edge" pathLength="1" d="${pd}" fill="none" stroke="${C.c1}" stroke-width="2.6" style="color:${C.c1}"/>
  </svg>`;
  // number plate: shield hexagon with point at the bottom
  const nx = C.num - 34;
  const num = `
  <div id="pm-nm-${side}${k}" class="rnum" style="left:${nx}px;top:${cy - 47}px">
    <svg viewBox="0 0 68 94" width="68" height="94" style="position:absolute;left:0;top:0;overflow:visible">
      <path d="M8,3 L60,3 L66,11 L66,70 L34,91 L2,70 L2,11 Z" fill="url(#gn${side})" stroke="${C.c2}" stroke-width="2.4" style="color:${C.c1}"/>
      <path d="M10,9 L58,9 L61,13 L61,67 L34,85 L7,67 L7,13 Z" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1.4"/>
    </svg>
    <div class="numt">${k + 1}.</div>
  </div>`;
  // avatar: ring drawn on, picture inside
  const a = AVA[`${side}${k + 1}`] || [C.ava, cy];
  const ava = special ? `
  <div id="pm-av-${side}${k}" class="ava" style="left:${a[0] - 40}px;top:${cy - 40}px">
    <svg id="pm-mys" viewBox="-40 -40 80 80" width="80" height="80" style="position:absolute;left:0;top:0;overflow:visible">
      <circle r="31" fill="url(#gmys)"/>
      <g clip-path="url(#cmys)">
        <g id="pm-mys-fig" opacity="0">
          <path d="M0,-21 C-12,-21 -18,-9 -18,3 L-19,14 C-26,17 -31,22 -33,34 L33,34 C31,22 26,17 19,14 L18,3 C18,-9 12,-21 0,-21 Z" fill="#01040c"/>
          <path d="M0,-21 C-12,-21 -18,-9 -18,3 L-19,14" fill="none" stroke="#2f8dff" stroke-opacity=".55" stroke-width="1.2"/>
          <path d="M0,-21 C12,-21 18,-9 18,3 L19,14" fill="none" stroke="#2f8dff" stroke-opacity=".55" stroke-width="1.2"/>
          <ellipse cx="0" cy="2" rx="10" ry="12" fill="#000"/>
        </g>
        <g id="pm-mys-eyes" opacity="0">
          <ellipse cx="-4.6" cy="0" rx="6" ry="3.2" fill="url(#geye)"/>
          <ellipse cx="4.6" cy="0" rx="6" ry="3.2" fill="url(#geye)"/>
        </g>
        <rect id="pm-mys-static" x="-32" y="-32" width="64" height="64" fill="url(#gmys)" opacity="0"/>
      </g>
      <path id="pm-mys-crown" d="M-9,-27 L-9,-33 L-5,-30 L0,-36 L5,-30 L9,-33 L9,-27 Z" fill="url(#gcrown)" opacity="0"/>
      <circle id="pm-ar-${side}${k}" class="draw" pathLength="1" r="34" fill="none" stroke="url(#gr${side})" stroke-width="3" transform="rotate(-90)"/>
    </svg>
  </div>` : `
  <div id="pm-av-${side}${k}" class="ava" style="left:${a[0] - 40}px;top:${a[1] - 40}px">
    <div id="pm-ai-${side}${k}" class="avimg" style="background-image:url(assets/layers/avatar_${side}${k + 1}.jpg)"></div>
    <svg viewBox="-40 -40 80 80" width="80" height="80" style="position:absolute;left:0;top:0;overflow:visible">
      <circle id="pm-ar-${side}${k}" class="draw" pathLength="1" r="34" fill="none" stroke="url(#gr${side})" stroke-width="3" transform="rotate(-90)"/>
    </svg>
  </div>`;
  const nm = chars(grp, names[0], special ? "ch who" : "ch") + (names[1] ? `<span class="sp"> </span>` + chars(grp, names[1], `ch acc-${side}`) : "");
  const name = line(`pm-nt-${side}${k}`, C.name, cy - (k === 0 ? 16 : 21), 300, special ? "t-name t-who" : "t-name", nm, `;transform:scaleX(${NAME_SX[side][k]});transform-origin:0 50%`, "l");
  const slash = `<div id="pm-sl-${side}${k}" class="slash slash-${side}" style="left:${blue ? 40 : 500}px;top:${cy - 4}px"></div>`;
  return { panel, num, ava, name, slash };
}
const rows = { b: [], r: [] };
for (const side of ["b", "r"]) for (let k = 0; k < 5; k++) rows[side].push(rowMarkup(side, k));
const special = rows.b[4];

// team title blocks (TEAM / NAME / CAMAR) with an underline + wing streaks
function teamBlock(side) {
  const blue = side === "b";
  const K = blue
    ? { tm: [278.6, 448.4], w1: [268.5, 464.3, 63.5], w2: [292.2, 511.2, 59.7], ux: 278, uy: 587 }
    : { tm: [744.8, 450.8], w1: [745.1, 470.4, 65.7], w2: [745.1, 519.1, 60.4], ux: 744, uy: 584 };
  const w1 = blue ? "BUDAK" : "WARDEN";
  const col = blue ? "#3fa4ff" : "#ff3b3b";
  const cx = K.ux, uy = K.uy;
  const wings = blue
    ? "M196,548 L132,532 L190,560 Z M200,566 L140,566 L196,576 Z M378,548 L438,528 L384,562 Z M374,566 L430,568 L378,577 Z"
    : "M660,548 L598,532 L654,560 Z M662,566 L604,568 L660,577 Z M840,548 L900,530 L846,562 Z M838,566 L896,566 L842,576 Z";
  return `
  ${line(`pm-${side}-team`, K.tm[0], K.tm[1], 200, "t-team", chars(side + "tm", "TEAM"), ";transform:scaleX(.86)")}
  ${line(`pm-${side}-w1`, K.w1[0], K.w1[1], 400, `t-w1 t-w1${side}`, chars(side + "w1", w1, `ch w1${side}`), `;font-size:${K.w1[2]}px;transform:scaleX(.806)`)}
  ${line(`pm-${side}-w2`, K.w2[0], K.w2[1], 400, `t-w2 t-w2${side}`, chars(side + "w2", "CAMAR", `ch w2${side}`), `;font-size:${K.w2[2]}px;transform:scaleX(.817)`)}
  <svg id="pm-${side}-deco" class="abs" viewBox="0 0 ${PW} 80" style="left:0;top:${uy - 70}px;width:${PW}px;height:80px;overflow:visible">
    <g id="pm-${side}-wings" opacity="0" transform="translate(0 -${uy - 70})"><path d="${wings}" fill="${col}" opacity=".85"/></g>
    <path id="pm-${side}-under" class="draw" pathLength="1" transform="translate(0 -${uy - 70})"
      d="M${cx - 100},${uy} L${cx - 14},${uy} L${cx},${uy + 13} L${cx + 14},${uy} L${cx + 112},${uy}" fill="none" stroke="${col}" stroke-width="3.2" style="color:${col}"/>
  </svg>`;
}

const pb = man.emblem_blue, pr = man.emblem_red, ml = man.logo_mlbb;
const world = `
 <div id="pm-world" data-layout-ignore><div id="pm-w">
  <div id="pm-bg" class="abs" style="left:-700px;top:-600px;width:2424px;height:2600px"></div>
  <div id="pm-stars" class="abs" style="left:-700px;top:-600px;width:2424px;height:1300px;background-image:url(assets/fx/stars.png)"></div>
  <div id="pm-glb" class="gl" style="left:-640px;top:0px;width:1400px;height:1400px;background-image:url(assets/fx/glow-b.png)"></div>
  <div id="pm-glr" class="gl" style="left:260px;top:0px;width:1400px;height:1400px;background-image:url(assets/fx/glow-o.png)"></div>
  ${[[-260, "blue"], [140, "blue"], [330, "cyan"], [700, "white"], [890, "white"], [1260, "white"]].map(([x, c], i) =>
    `<div id="pm-beam${i}" class="beam" style="left:${x - 300}px;top:-460px;background-image:url(assets/lights/beam-${c}.png)"></div>`).join("")}
  <div id="pm-fogb" class="fog" style="left:-520px;top:560px;width:1400px;height:700px;background-image:url(assets/fx/fog-b.png)"></div>
  <div id="pm-fogr" class="fog" style="left:180px;top:600px;width:1400px;height:700px;background-image:url(assets/fx/fog-r.png)"></div>
  ${flames}
  <svg id="pm-bolts-mid" class="bolts" viewBox="0 0 ${PW} ${PH}">${boltsIn.mid}</svg>

  <!-- top: mark, side blocks, title -->
  <img id="pm-mlbb" class="abs" src="assets/layers/logo_mlbb.png" alt="" style="left:${ml.x}px;top:${ml.y}px;width:${ml.w}px;height:${ml.h}px;opacity:0">
  <div id="pm-sw-mlbb" class="sweep" style="left:${ml.x}px;top:${ml.y}px;width:${ml.w}px;height:${ml.h}px;-webkit-mask-image:url(assets/layers/logo_mlbb.png);mask-image:url(assets/layers/logo_mlbb.png)"><div id="pm-sb-mlbb" class="sb"></div></div>
  <svg id="pm-sl-deco" class="abs" viewBox="0 0 240 60" style="left:0;top:262px;width:240px;height:60px;opacity:0">
    <path d="${CROWN}" transform="translate(104 9) scale(.9)" fill="#e9eef7"/>
    <path d="M60,21 H92 M144,21 H176 M15,39 H43 M192,39 H220" stroke="#c9d3e6" stroke-width="1.6"/>
    <path d="M92,21 l4,-3 l4,3 l-4,3 Z M136,21 l4,-3 l4,3 l-4,3 Z" fill="#c9d3e6"/>
  </svg>
  ${line("pm-sl1", 118, 291, 220, "t-side1", chars("sl1", "MOBILE LEGENDS"))}
  ${line("pm-sl2", 127, 315, 240, "t-side2", chars("sl2", "FRIENDLY MATCH • TONIGHT"))}
  ${line("pm-sr1", 902, 278, 220, "t-side1 t-sideg", chars("sr1", "LAND OF DAWN"))}
  ${line("pm-sr2", 904, 302, 220, "t-side1", chars("sr2", "SQUAD VS SQUAD"))}
  ${[810, 973].map((x, i) => `<svg id="pm-sw${i}" class="abs swords" viewBox="0 0 24 24" style="left:${x}px;top:301px;width:24px;height:24px"><path d="M3,3 L15,15 M21,3 L9,15 M12,15 L5,22 M12,15 L19,22 M4,17 L8,21 M20,17 L16,21" stroke="#e9eef7" stroke-width="2" stroke-linecap="round"/><path d="M5,22 L3,20 M19,22 L21,20" stroke="#d9a35a" stroke-width="2.4"/></svg>`).join("")}
  ${line("pm-fm", 519, 105, 1200, "t-fm", chars("fm", "FRIENDLY MATCH", "ch ice"), ";transform:rotate(-3.3deg) scaleX(.675)")}
  ${line("pm-mn", 526, 165.5, 1000, "t-mn", chars("mn", "MALAM NI", "ch fire"), ";transform:rotate(-4deg) scaleX(.675)")}

  <!-- teams -->
  <div id="pm-gle-b" class="gl" style="left:61px;top:200px;width:440px;height:440px;background-image:url(assets/fx/glow-b.png)"></div>
  <div id="pm-gle-r" class="gl" style="left:527px;top:190px;width:440px;height:440px;background-image:url(assets/fx/glow-o.png)"></div>
  <svg id="pm-eo-b" class="abs eo" viewBox="0 0 ${PW} 200" style="left:0;top:340px;width:${PW}px;height:200px;overflow:visible">
    <path id="pm-eop-b" class="draw" pathLength="1" transform="translate(0 -340)" d="M281,368 L347,399 L344,456 L281,492 L216,453 L212,398 Z" fill="none" stroke="#7fd0ff" stroke-width="4" stroke-linejoin="round" style="color:#3fa4ff"/>
  </svg>
  <svg id="pm-eo-r" class="abs eo" viewBox="0 0 ${PW} 200" style="left:0;top:330px;width:${PW}px;height:200px;overflow:visible">
    <path id="pm-eop-r" class="draw" pathLength="1" transform="translate(0 -330)" d="M747,350 L806,382 L812,440 L772,470 L722,470 L682,440 L688,382 Z" fill="none" stroke="#ff8a7a" stroke-width="4" stroke-linejoin="round" style="color:#ff3b3b"/>
  </svg>
  <img id="pm-em-b" class="abs emb" src="assets/layers/emblem_blue.png" alt="" style="left:${pb.x}px;top:${pb.y}px;width:${pb.w}px;height:${pb.h}px">
  <img id="pm-em-r" class="abs emb" src="assets/layers/emblem_red.png" alt="" style="left:${pr.x}px;top:${pr.y}px;width:${pr.w}px;height:${pr.h}px">
  ${teamBlock("b")}
  ${teamBlock("r")}

  <!-- VS -->
  <div id="pm-vsglow" class="gl" style="left:315px;top:295px;width:400px;height:400px;background-image:url(assets/fx/glow-w.png)"></div>
  <div id="pm-vs-v" class="vsl ice" style="left:${494 - 62}px;top:${497 - 72}px">V</div>
  <div id="pm-vs-s" class="vsl ice" style="left:${555 - 50}px;top:${502 - 68}px">S</div>

  <!-- roster -->
  ${["b", "r"].map((s) => rows[s].map((r, k) => (s === "b" && k === 4 ? r.panel + r.num + r.slash : r.panel + r.num + r.ava + r.name + r.slash)).join("")).join("")}

  <!-- bottom -->
  <svg id="pm-cry-b" class="abs cry" viewBox="0 0 400 90" style="left:80px;top:1062px;width:400px;height:90px;overflow:visible">
    ${["M20,88 L40,8 L52,88 Z", "M44,88 L72,22 L76,88 Z", "M70,88 L84,42 L92,88 Z", "M6,88 L14,46 L26,88 Z", "M96,88 L104,58 L112,88 Z",
      "M300,88 L330,10 L338,88 Z", "M330,88 L352,30 L356,88 Z", "M286,88 L296,50 L306,88 Z", "M352,88 L366,48 L374,88 Z"].map((d, i) =>
      `<path d="${d}" fill="url(#gcb)" opacity="${0.55 + (i % 3) * 0.15}"/>`).join("")}
  </svg>
  <svg id="pm-cry-r" class="abs cry" viewBox="0 0 400 90" style="left:560px;top:1060px;width:400px;height:90px;overflow:visible">
    ${["M40,88 L56,20 L66,88 Z", "M64,88 L80,40 L88,88 Z", "M150,88 L170,6 L180,88 Z", "M176,88 L192,34 L200,88 Z", "M126,88 L138,46 L148,88 Z",
      "M260,88 L284,16 L292,88 Z", "M290,88 L310,38 L318,88 Z", "M316,88 L338,22 L346,88 Z", "M344,88 L356,52 L366,88 Z"].map((d, i) =>
      `<path d="${d}" fill="url(#gcr)" opacity="${0.55 + (i % 3) * 0.15}"/>`).join("")}
  </svg>
  ${ICONS.map((d, i) => `
  <svg id="pm-lane${i}" class="abs lane" viewBox="0 0 60 60" style="left:${LANE_X[i] - 12}px;top:1096px;width:24px;height:24px"><path id="pm-lanep${i}" class="draw" pathLength="1" d="${d}" fill="rgba(160,200,255,.12)" stroke="#bfe0ff" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/></svg>
  ${ring("l" + i, "ring-b", LANE_X[i], 1108, 90)}`).join("")}
  <svg id="pm-bar" class="abs" viewBox="0 0 ${PW} 100" style="left:0;top:1140px;width:${PW}px;height:100px;overflow:visible">
    <path id="pm-barfill" d="M170,8 L852,8 L905,82 L117,82 Z" fill="rgba(3,6,16,.93)" opacity="0"/>
    <path id="pm-baredge" class="draw" pathLength="1" d="M117,82 L170,8 L852,8 L905,82" fill="none" stroke="url(#gbar)" stroke-width="2.6" style="color:#9fb4ff"/>
    <path id="pm-bardiv" d="M387,25 V67 M620,25 V67" stroke="#c9d3e6" stroke-opacity=".55" stroke-width="1.6" opacity="0"/>
  </svg>
  <svg id="pm-ic0" class="abs icon" viewBox="0 0 32 32" style="left:206px;top:1170px;width:32px;height:32px"><rect x="2" y="5" width="28" height="25" rx="3" fill="none" stroke="#c9d3e6" stroke-width="2.4"/><path d="M2,12 H30 M9,2 V8 M23,2 V8" stroke="#c9d3e6" stroke-width="2.4"/>${[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => `<rect x="${7 + c * 5}" y="${15 + r * 4.5}" width="2.6" height="2.6" fill="#c9d3e6"/>`).join("")).join("")}</svg>
  <svg id="pm-ic1" class="abs icon" viewBox="0 0 44 32" style="left:409px;top:1170px;width:44px;height:32px"><path d="M10,6 H34 Q41,6 42,15 L43,24 Q43,31 37,30 L31,24 H13 L7,30 Q1,31 1,24 L2,15 Q3,6 10,6 Z" fill="#c9d3e6"/><path d="M8,16 H16 M12,12 V20" stroke="#0a1020" stroke-width="2.4"/><circle cx="31" cy="13.5" r="2" fill="#0a1020"/><circle cx="35" cy="18" r="2" fill="#0a1020"/><path d="M17,21 Q22,25 27,21" stroke="#0a1020" stroke-width="1.8" fill="none"/></svg>
  <svg id="pm-ic2" class="abs icon" viewBox="0 0 32 32" style="left:644px;top:1170px;width:32px;height:32px"><path d="M8,3 H24 V12 Q24,21 16,22 Q8,21 8,12 Z" fill="#d9b56a"/><path d="M8,6 H3 Q2,14 9,15 M24,6 H29 Q30,14 23,15" stroke="#d9b56a" stroke-width="2.2" fill="none"/><path d="M16,22 V27 M10,29 H22" stroke="#d9b56a" stroke-width="3"/><path d="M13,8 L16,6 V16" stroke="#5a3a10" stroke-width="1.8" fill="none"/></svg>
  ${line("pm-i0a", 250, 1165, 140, "t-ia", chars("i0a", "TONIGHT"), "", "l")}
  ${line("pm-i0b", 251, 1188, 140, "t-ib", chars("i0b", "MALAM NI • JOM!"), "", "l")}
  ${line("pm-i1a", 463, 1165, 160, "t-ia", chars("i1a", "MOBILE LEGENDS"), "", "l")}
  ${line("pm-i1b", 464, 1188, 160, "t-ib", chars("i1b", "5 VS 5 • BO1"), "", "l")}
  ${line("pm-i2a", 690, 1165, 160, "t-ia", chars("i2a", "FRIENDLY MATCH"), "", "l")}
  ${line("pm-i2b", 691, 1188, 170, "t-ib", chars("i2b", "GOOD GAME • RESPECT"), "", "l")}
  <svg id="pm-foot-deco" class="abs" viewBox="0 0 ${PW} 10" style="left:0;top:1246px;width:${PW}px;height:10px;opacity:0"><path d="M193,5 H237 M776,5 H817" stroke="#8d96aa" stroke-width="1.4"/></svg>
  ${line("pm-foot", 514.6, 1240, 800, "t-foot", chars("ft", "BUDAK CAMAR vs WARDEN CAMAR • MAIN HALL"))}

  <!-- the poster itself, then the new 5th blue slot on top of it -->
  <div id="pm-poster" class="abs" style="left:0;top:0;width:${PW}px;height:${PH}px;background-image:url(assets/layers/poster.jpg);background-size:100% 100%;opacity:0"></div>
  ${special.ava}${special.name}
  ${ring("mlbb", "ring-w", 512, 77, 360)}
  ${ring("eb", "ring-b", 281, 420, 380)}${ring("er", "ring-o", 747, 410, 380)}
  ${ring("v1", "ring-w", 515, 495, 560)}${ring("v2", "ring-o", 515, 495, 560)}${ring("v3", "ring-b", 515, 495, 560)}
  ${ring("m1", "ring-o", 530, 300, 640)}
  ${Q.rows.map((_, k) => ring("ab" + k, "ring-b", AVA["b" + (k + 1)] ? AVA["b" + (k + 1)][0] : COL.b.ava, ROWY[k], 170) + ring("ar" + k, "ring-o", AVA["r" + (k + 1)][0], ROWY[k], 170)).join("")}
  ${ring("sp1", "ring-w", COL.b.ava, ROWY[4], 300)}${ring("sp2", "ring-b", COL.b.ava, ROWY[4], 300)}
  ${ring("done", "ring-w", 512, 845, 1000)}
  ${ring("bar", "ring-w", 512, 1185, 700)}
  ${[222, 430, 660].map((x, i) => ring("it" + i, "ring-w", x, 1186, 150)).join("")}
  ${ring("fin", "ring-w", 512, 420, 900)}
  ${bursts}
  <svg id="pm-bolts-front" class="bolts" viewBox="0 0 ${PW} ${PH}">${boltsIn.front}</svg>
 </div></div>`;

const teaser = `
<div id="pm-teaser" class="full" data-layout-ignore>
  ${line("pm-t0", 540, 455, 1000, "t-t0", chars("t0", Q.teaser[0].text))}
  ${line("pm-t1", 540, 560, 1060, "t-t1", chars("t1", Q.teaser[1].text))}
  ${line("pm-t2", 540, 760, 1060, "t-t2", chars("t2", Q.teaser[2].text, "ch fire"))}
</div>`;

const markup = `
<div id="root" data-composition-id="poster" data-width="${W}" data-height="${H}" data-layout-allow-overflow data-layout-allow-overlap>
 ${defs}
 <div id="pm-cam" data-layout-ignore><div id="pm-hand" data-layout-ignore><div id="pm-shake" data-layout-ignore>${world}</div></div></div>
 <div id="pm-dim" class="full" data-layout-ignore style="background:#000;opacity:0"></div>
 <div id="pm-fog-front" class="fog" data-layout-ignore style="left:-200px;top:820px;width:1400px;height:700px;background-image:url(assets/fx/smoke.png)"></div>
 <div id="pm-embers" class="full" data-layout-ignore>${embers}</div>
 <div id="pm-streak-b" class="streak" data-layout-ignore style="background:linear-gradient(90deg,rgba(0,0,0,0),rgba(90,180,255,.55) 40%,rgba(235,248,255,.95) 50%,rgba(90,180,255,.55) 60%,rgba(0,0,0,0))"></div>
 <div id="pm-streak-r" class="streak" data-layout-ignore style="background:linear-gradient(90deg,rgba(0,0,0,0),rgba(255,90,60,.55) 40%,rgba(255,235,225,.95) 50%,rgba(255,90,60,.55) 60%,rgba(0,0,0,0))"></div>
 <div id="pm-sweep" class="streak" data-layout-ignore style="width:340px;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.55) 50%,rgba(255,255,255,0))"></div>
 <div id="pm-rim-l" class="rim" data-layout-ignore style="left:0;background:linear-gradient(90deg,rgba(60,160,255,.85),rgba(60,160,255,.25) 30%,rgba(0,0,0,0))"></div>
 <div id="pm-rim-r" class="rim" data-layout-ignore style="right:0;background:linear-gradient(270deg,rgba(255,60,40,.85),rgba(255,60,40,.25) 30%,rgba(0,0,0,0))"></div>
 <div id="pm-vig" class="full" data-layout-ignore></div>
 <div id="pm-flash-b" class="full flash" data-layout-ignore style="background:radial-gradient(ellipse 70% 60% at 22% 45%,rgba(120,200,255,.95),rgba(40,120,255,.35) 45%,rgba(0,0,0,0) 80%)"></div>
 <div id="pm-flash-o" class="full flash" data-layout-ignore style="background:radial-gradient(ellipse 70% 60% at 78% 45%,rgba(255,170,140,.95),rgba(255,50,30,.35) 45%,rgba(0,0,0,0) 80%)"></div>
 <div id="pm-flash" class="full flash" data-layout-ignore style="background:radial-gradient(ellipse 80% 70% at 50% 45%,rgba(255,255,255,1),rgba(210,230,255,.75) 50%,rgba(120,160,255,.25) 85%)"></div>
 <div id="pm-black" class="full" data-layout-ignore style="background:#000"></div>
 ${teaser}
</div>`;

const font = (fam, file, w, st = "normal") => `@font-face{font-family:'${fam}';font-style:${st};font-weight:${w};src:url(assets/fonts/${file}) format('woff2')}`;
const style = `
${font("Kanit", "Kanit-700i.woff2", 700, "italic")}${font("Kanit", "Kanit-800i.woff2", 800, "italic")}${font("Kanit", "Kanit-900i.woff2", 900, "italic")}
${font("Permanent Marker", "PermanentMarker-400.woff2", 400)}${font("Rajdhani", "Rajdhani-600.woff2", 600)}${font("Rajdhani", "Rajdhani-700.woff2", 700)}
${font("Barlow Condensed", "BarlowCondensed-600i.woff2", 600, "italic")}${font("Barlow Condensed", "BarlowCondensed-700i.woff2", 700, "italic")}
#root{position:absolute;inset:0;overflow:hidden;background:#02040a}
#pm-cam,#pm-hand,#pm-shake,#pm-world{position:absolute;left:0;top:0;width:${W}px;height:${H}px}
#pm-cam{transform-origin:0 0}
#pm-hand,#pm-shake{transform-origin:540px 675px}
#pm-w{position:absolute;left:0;top:0;width:${PW}px;height:${PH}px;transform:scale(${S});transform-origin:0 0}
.abs,.gl,.fog,.beam,.ring,.bp,.em,.flame,.sweep,.vsl,.rpanel,.rnum,.ava,.slash,.lane,.icon,.cry{position:absolute;display:block}
.full{position:absolute;left:0;top:0;width:${W}px;height:${H}px}
#pm-bg{background:
  radial-gradient(ellipse 820px 760px at 760px 1260px,rgba(30,80,230,.38),rgba(0,0,0,0) 70%),
  radial-gradient(ellipse 820px 760px at 1660px 1260px,rgba(210,24,24,.36),rgba(0,0,0,0) 70%),
  linear-gradient(180deg,rgba(0,0,0,.55) 0%,rgba(0,0,0,0) 30%,rgba(0,0,0,0) 72%,rgba(0,0,0,.6) 100%),
  linear-gradient(90deg,#020718 0%,#061238 28%,#050a1c 44%,#07050a 50%,#1a0406 56%,#3a080a 72%,#160203 100%)}
#pm-stars{background-size:1100px 700px;opacity:.55}
.gl,.ring,.bp,.em{background-size:100% 100%;opacity:0;mix-blend-mode:screen}
.beam{width:600px;height:1300px;background-size:100% 100%;transform-origin:300px 0;opacity:.22;mix-blend-mode:screen}
.fog{background-size:100% 100%;opacity:0;mix-blend-mode:screen}
.flame{background-size:100% 100%;opacity:0;mix-blend-mode:screen;transform-origin:50% 100%}
.bolts{position:absolute;left:0;top:0;width:${PW}px;height:${PH}px;mix-blend-mode:screen;overflow:visible}
.sweep{mix-blend-mode:screen;overflow:hidden;-webkit-mask-size:100% 100%;mask-size:100% 100%;opacity:0}
.sb{position:absolute;left:0;top:-20%;width:38%;height:140%;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.95) 50%,rgba(255,255,255,0))}
.tline{position:absolute;white-space:nowrap;line-height:1}
.ch{display:inline-block;opacity:0}
.sp{display:inline-block;width:.26em}
.ice{background-image:linear-gradient(100deg,rgba(255,255,255,0) 42%,rgba(255,255,255,.95) 50%,rgba(255,255,255,0) 58%),linear-gradient(180deg,#ffffff 0%,#f1f5fb 30%,#b9c4d6 48%,#6b7890 54%,#dfe6f1 74%,#ffffff 100%);
  background-size:400% 100%,100% 100%;background-position:var(--sx,120%) 0,0 0;-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-stroke:2px #0b1222}
.fire{background-image:linear-gradient(180deg,rgba(255,255,190,.55),rgba(255,120,20,0) 45%,rgba(120,10,0,.55)),url(assets/fx/fire-tex.jpg);background-size:100% 100%,260px 520px;background-position:0 0,0 var(--fy,0px);
  -webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-stroke:2px #2a0702}
.t-side1{font:600 17px 'Rajdhani';color:#eef2f8;letter-spacing:1.2px}
.t-sideg{color:#c9cfdb}
.t-side2{font:600 14px 'Rajdhani';color:#e3e8f1;letter-spacing:.8px}
.swords,#pm-sl-deco{opacity:0}
.t-fm{font:900 italic 120px 'Kanit';letter-spacing:-1px}
.t-fm .ch{filter:drop-shadow(0 6px 0 #060a14) drop-shadow(0 0 16px rgba(140,200,255,.55))}
.t-mn{font:900 italic 160px 'Kanit';letter-spacing:-1px}
.t-mn .ch{filter:drop-shadow(0 6px 0 #1a0401) drop-shadow(0 0 22px rgba(255,110,20,.8))}
#pm-fm,#pm-mn,#pm-t1{-webkit-mask-image:url(assets/fx/grunge.png);mask-image:url(assets/fx/grunge.png);-webkit-mask-size:520px 260px;mask-size:520px 260px}
.emb,.eo{opacity:0}
.eo path{filter:drop-shadow(0 0 8px currentColor)}
.t-team{font:800 italic 35px 'Kanit';color:#fff;letter-spacing:1px;filter:drop-shadow(0 3px 0 #02060f)}
.t-w1{font:900 italic 76px 'Kanit';letter-spacing:0}
.t-w2{font:900 italic 64px 'Kanit';letter-spacing:0}
.w1b,.w1r,.w2b,.w2r{-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-stroke:2px #050a16}
.w1b{background-image:linear-gradient(180deg,#ffffff 0%,#ffffff 45%,#cfe6ff 70%,#86b9f0 100%)}
.w1r{background-image:linear-gradient(180deg,#ffffff 0%,#ffffff 45%,#ffd7d2 70%,#e89a93 100%)}
.w2b{background-image:linear-gradient(180deg,#a6e4ff 0%,#3fa4ff 50%,#1559d6 100%)}
.w2r{background-image:linear-gradient(180deg,#ffb4a4 0%,#ff3434 50%,#b30d0d 100%)}
.t-w1 .ch,.t-w2 .ch{filter:drop-shadow(0 4px 0 #02060f)}
.t-w2b .ch{filter:drop-shadow(0 4px 0 #02060f) drop-shadow(0 0 12px rgba(60,160,255,.75))}
.t-w2r .ch{filter:drop-shadow(0 4px 0 #120203) drop-shadow(0 0 12px rgba(255,50,40,.75))}
#pm-b-under,#pm-r-under{filter:drop-shadow(0 0 6px currentColor)}
.vsl{font:900 italic 150px 'Kanit';line-height:1;opacity:0;filter:drop-shadow(0 6px 0 #050b18) drop-shadow(0 0 18px rgba(200,225,255,.85))}
.rpanel{opacity:0;overflow:visible}
.rpanel .edge{filter:drop-shadow(0 0 5px currentColor)}
.rnum{width:68px;height:94px;opacity:0}
.rnum svg path:first-child{filter:drop-shadow(0 0 6px currentColor)}
.numt{position:absolute;left:0;top:15px;width:68px;text-align:center;font:800 italic 62px 'Kanit';line-height:1;color:#f4f8ff;transform:scaleX(.82);
  text-shadow:0 3px 0 rgba(0,0,0,.45)}
.ava{width:80px;height:80px}
#pm-av-b4{opacity:0}
.avimg{position:absolute;left:9px;top:9px;width:62px;height:62px;border-radius:50%;background-size:100% 100%;opacity:0}
.ava .draw{filter:drop-shadow(0 0 5px rgba(160,210,255,.8))}
.t-name{font:700 italic 37px 'Barlow Condensed';color:#fff;letter-spacing:.2px;filter:drop-shadow(0 2px 0 rgba(0,0,0,.6))}
.acc-b{color:#3fb6ff}.acc-r{color:#ff3a3a}
.t-who .ch{color:#eaffff;text-shadow:0 0 10px rgba(80,220,255,.95),0 0 22px rgba(40,140,255,.8)}
.slash{width:480px;height:7px;border-radius:4px;opacity:0;mix-blend-mode:screen}
.slash-b{background:linear-gradient(90deg,rgba(120,200,255,0),rgba(150,215,255,.85) 60%,#fff 94%,rgba(255,255,255,0));box-shadow:0 0 16px 4px rgba(60,160,255,.75);transform-origin:0 50%}
.slash-r{background:linear-gradient(270deg,rgba(255,140,120,0),rgba(255,150,130,.85) 60%,#fff 94%,rgba(255,255,255,0));box-shadow:0 0 16px 4px rgba(255,50,40,.75);transform-origin:100% 50%}
.draw{stroke-dasharray:1 1;stroke-dashoffset:1}
.cry{opacity:0;transform-origin:50% 100%}
.cry path{filter:drop-shadow(0 0 6px rgba(255,255,255,.35))}
.lane{opacity:0;overflow:visible}
.lane path{filter:drop-shadow(0 0 4px rgba(120,190,255,.8))}
.icon{opacity:0}
.t-ia{font:700 19px 'Rajdhani';color:#f1f4fa;letter-spacing:0}
.t-ib{font:600 14px 'Rajdhani';color:#b9c1d0;letter-spacing:.8px}
.t-foot{font:700 15px 'Rajdhani';color:#a3abbc;letter-spacing:8.1px}
.t-t0{font:800 italic 92px 'Kanit';color:#fff;letter-spacing:10px;filter:drop-shadow(0 0 14px rgba(140,200,255,.6))}
.t-t1{font:400 176px 'Permanent Marker';color:#fff;filter:drop-shadow(0 8px 0 rgba(0,0,0,.7)) drop-shadow(0 0 20px rgba(255,255,255,.35))}
.t-t2{font:900 italic 92px 'Kanit';letter-spacing:2px}
.t-t2 .ch{filter:drop-shadow(0 5px 0 #1a0401) drop-shadow(0 0 16px rgba(255,110,20,.75))}
#pm-dim{z-index:150}#pm-fog-front{z-index:160}#pm-embers{z-index:170}.streak{z-index:180}.rim{z-index:185}#pm-vig{z-index:190}
#pm-flash-b,#pm-flash-o{z-index:195}#pm-flash{z-index:196}#pm-black{z-index:199}#pm-teaser{z-index:205}
.flash{opacity:0;mix-blend-mode:screen}
.streak{position:absolute;left:0;top:-200px;width:260px;height:${H + 400}px;opacity:0;mix-blend-mode:screen}
.rim{position:absolute;top:0;width:90px;height:${H}px;opacity:.35;mix-blend-mode:screen}
#pm-vig{background:radial-gradient(ellipse 75% 68% at 50% 48%,rgba(0,0,0,0) 55%,rgba(0,0,0,.55) 100%)}
`;

// ------------------------------------------------------------------ timeline
const ENTRIES = []; // [time, side, row]
Q.rows.forEach(([tb, tr], k) => { ENTRIES.push([tb, "b", k]); ENTRIES.push([tr, "r", k]); });
ENTRIES.sort((a, b) => a[0] - b[0]);
const DATA = { W, H, S, DUR, Q, BOLTS, EMB, BURSTS, FLAMES, L: LETTERS, ROWY, COL, ENTRIES, LANE_X, DEBUG: DEBUG == null ? null : +DEBUG };

const script = `
(function () {
const D = ${JSON.stringify(DATA)};
const Q = D.Q, L = D.L, S = D.S;
const tl = gsap.timeline({ paused: true });
function mulberry(a){return function(){a|=0;a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const rnd = mulberry(4242);
const NS = "http://www.w3.org/2000/svg";
const $ = (id) => "#" + id;
const IR = { immediateRender: false };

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
  const main = boltPts(a, b, Ln * 0.3, 7);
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
      const j = (rnd() - 0.5) * 50;
      addBolt(g, [b.a[0] + j, b.a[1]], [b.b[0] - j, b.b[1]], b.w, 2);
    }
  }
}
const FL = [[0, 0], [0.035, -1], [0.07, 1], [0.11, 2], [0.15, -1], [0.19, 0], [0.26, -1]];
function flick(set, n, t, pat, keep) {
  for (const [dt, v] of (pat || FL))
    for (let i = 0; i < n; i++) tl.set("#pm-b-" + set + i, { attr: { opacity: v === i || (keep && v >= 0) ? 1 : 0 } }, t + dt);
}

// ---------- camera: arrive at poster point (cx, cy) with zoom z at time t
function camAt(cx, cy, z) { return { x: 540 - cx * S * z, y: 675 - cy * S * z, scale: z }; }
const CAM = [
  [0, 512, 420, 1.6, "none"],
  [1.5, 512, 430, 1.62, "sine.inOut"],
  [3.75, 515, 455, 1.5, "sine.inOut"],
  [4.0, 512, 100, 1.95, "power3.inOut"],
  [4.35, 512, 104, 2.0, "sine.inOut"],
  [4.95, 512, 250, 1.12, "power3.inOut"],
  [5.95, 512, 242, 1.18, "sine.inOut"],
  [6.95, 515, 255, 1.24, "sine.inOut"],
  [7.9, 520, 278, 1.32, "sine.inOut"],
  [8.0, 520, 283, 1.43, "power4.out"],
  [8.65, 520, 288, 1.36, "power2.out"],
  [8.8, 282, 470, 2.0, "power3.inOut"],
  [11.25, 282, 490, 2.1, "sine.inOut"],
  [11.55, 747, 470, 2.0, "power3.inOut"],
  [13.95, 747, 490, 2.1, "sine.inOut"],
  [14.5, 512, 480, 1.25, "power2.inOut"],
  [15.6, 512, 486, 1.38, "sine.inOut"],
  [16.0, 515, 495, 1.95, "power3.in"],
  [16.6, 515, 520, 1.45, "power2.out"],
];
// roster: the camera swings to each side as a name lands (hold, then a quick move)
const clampY = (cy, z) => Math.min(cy, 1285 - 640 / z);
let prev = null;
D.ENTRIES.forEach(([t, side, k], i) => {
  let x = side === "b" ? 360 : 664, z = 1.3 + k * 0.025, y = clampY(D.ROWY[k] - 40, z);
  if (side === "b" && k === 4) { x = 300; z = 2.0; y = clampY(990, z); }
  if (prev) CAM.push([prev[0] + 0.14, prev[1], prev[2], prev[3], "none"]);
  CAM.push([t - 0.05, x, y, z, "power3.inOut"]);
  prev = [t - 0.05, x, y, z];
  if (side === "b" && k === 4) {
    CAM.push([Q.special_reveal - 0.02, 296, y, 2.12, "sine.inOut"]);
    CAM.push([Q.special_reveal + 0.1, 296, y, 2.3, "power4.out"]);
    prev = [Q.special_reveal + 0.1, 296, y, 2.3];
  }
});
CAM.push(
  [prev[0] + 0.12, prev[1], prev[2], prev[3], "none"],
  [Q.roster_done - 0.05, 512, clampY(720, 1.12), 1.12, "power3.inOut"],
  [Q.roster_done + 0.4, 512, clampY(720, 1.16), 1.16, "power2.out"],
  [Q.lanes[0] - 0.02, 300, clampY(1000, 2.1), 2.1, "power3.inOut"],
  [Q.bar - 0.02, 300, clampY(1000, 2.16), 2.16, "sine.inOut"],
  [Q.items[0] - 0.02, 330, clampY(960, 1.9), 1.9, "power2.inOut"],
  [Q.items[1] - 0.02, 520, clampY(960, 1.9), 1.9, "power2.inOut"],
  [Q.items[2] - 0.02, 720, clampY(960, 1.9), 1.9, "power2.inOut"],
  [Q.footer + 0.05, 512, clampY(960, 1.6), 1.6, "power2.inOut"],
  [26.2, 512, clampY(800, 1.3), 1.3, "power2.inOut"],
  [27.0, 512, clampY(780, 1.27), 1.27, "sine.inOut"],
  [27.85, 512, 640, 1.035, "power2.inOut"],
  [28.0, 512, 640, 1.075, "power4.out"],
  [28.6, 512, 640, 1.045, "power2.out"],
  [D.DUR, 512, 634, 1.07, "sine.inOut"],
);
if (D.DEBUG != null) CAM.forEach((c) => { c[1] = 512; c[2] = 640; c[3] = 1; });
tl.set("#pm-cam", camAt(CAM[0][1], CAM[0][2], CAM[0][3]), 0);
for (let i = 1; i < CAM.length; i++) {
  const [t, cx, cy, z, ease] = CAM[i], t0 = CAM[i - 1][0];
  if (t - t0 < 0.005) continue;
  tl.to("#pm-cam", Object.assign(camAt(cx, cy, z), { duration: t - t0, ease }), t0);
}
tl.fromTo("#pm-hand", { x: -2.5 }, { x: 2.5, duration: 1.7, ease: "sine.inOut", yoyo: true, repeat: 17 }, 0);
tl.fromTo("#pm-hand", { y: -2 }, { y: 2, duration: 2.3, ease: "sine.inOut", yoyo: true, repeat: 12 }, 0);
tl.fromTo("#pm-hand", { rotation: -0.12 }, { rotation: 0.12, duration: 2.9, ease: "sine.inOut", yoyo: true, repeat: 10 }, 0);

// ---------- shakes [t, px, s]
const SH = [[Q.strike, 12, 0.4], [Q.mlbb, 8, 0.3], [Q.drop, 22, 0.45], [Q.blue.emblem, 13, 0.35],
  [Q.red.emblem, 13, 0.35], [Q.vs, 32, 0.7], [Q.special_reveal, 14, 0.35], [Q.roster_done, 18, 0.4],
  [Q.bar, 8, 0.3], [Q.final, 9, 0.5]];
Q.zaps.forEach((t, i) => SH.push([t, 4 + i, 0.2]));
L.t1.forEach((_, i) => SH.push([Q.teaser[1].t + i * Q.teaser[1].step, 5, 0.12]));
L.fm.forEach((_, i) => SH.push([Q.friendly + i * Q.friendly_step + (i >= 8 ? 0.125 : 0), 4 + (i % 4), 0.12]));
L.bw1.forEach((_, i) => SH.push([Q.blue.word1 + i * Q.blue.word1_step, 4, 0.12]));
L.rw1.forEach((_, i) => SH.push([Q.red.word1 + i * Q.red.word1_step, 4, 0.12]));
D.ENTRIES.forEach(([t, side, k]) => { if (!(side === "b" && k === 4)) SH.push([t, 7 + k, 0.22]); });
Q.items.forEach((t) => SH.push([t, 4, 0.15]));
SH.sort((a, b) => a[0] - b[0]);
if (D.DEBUG != null) SH.length = 0;
const SH2 = SH.filter((s, i) => i === 0 || s[0] - SH[i - 1][0] > 0.02);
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
      Object.assign({ x: Math.cos(ang) * r, y: Math.sin(ang) * r - 50 * rnd(), opacity: 0, scale: 0.3, duration: d, ease: "power2.out" }, IR), b.t);
  }
}
function typeIn(group, t0, step, opt) {
  opt = opt || {};
  L[group].forEach((id, i) => {
    const t = t0 + i * step;
    tl.fromTo($(id), { opacity: 0, x: opt.x || 0, y: opt.y == null ? 18 : opt.y, scale: opt.s == null ? 0.6 : opt.s },
      Object.assign({ opacity: 1, x: 0, y: 0, scale: 1, duration: opt.d || 0.14, ease: opt.ease || "back.out(2.2)" }, IR), t);
  });
}
function slamIn(group, t0, step, opt) {
  opt = opt || {};
  L[group].forEach((id, i) => {
    const t = t0 + i * step + (opt.gapAfter != null && i >= opt.gapAfter ? opt.gap : 0), d = opt.d || 0.14;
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
function sweepIce(sel, t, d) { tl.fromTo(sel, { "--sx": "120%" }, Object.assign({ "--sx": "-20%", duration: d || 0.8, ease: "power2.inOut" }, IR), t); }
function whip(t, streak, dir) {
  tl.fromTo("#pm-world", { filter: "blur(0px)" }, Object.assign({ filter: "blur(7px)", duration: 0.18, ease: "power2.in" }, IR), t - 0.12);
  tl.to("#pm-world", { filter: "blur(0px)", duration: 0.22, ease: "power2.out" }, t + 0.08);
  tl.fromTo(streak, { x: dir > 0 ? -300 : 1120, opacity: 1, skewX: -18 }, Object.assign({ x: dir > 0 ? 1120 : -300, opacity: 1, skewX: -18, duration: 0.36, ease: "power2.inOut" }, IR), t - 0.16);
  tl.set(streak, { opacity: 0 }, t + 0.21);
}

// ---------- background life
tl.set("#pm-black", { opacity: 1 }, 0);
tl.set("#pm-embers", { opacity: 0.3 }, 0);
tl.fromTo("#pm-glb", { opacity: 0 }, { opacity: 0.55, duration: 2.5, ease: "sine.inOut" }, Q.strike);
tl.fromTo("#pm-glr", { opacity: 0 }, { opacity: 0.5, duration: 2.5, ease: "sine.inOut" }, Q.strike);
tl.fromTo("#pm-glb", { scale: 0.95 }, { scale: 1.05, duration: 1, ease: "sine.inOut", yoyo: true, repeat: 25 }, Q.strike);
tl.fromTo("#pm-glr", { scale: 1.04 }, { scale: 0.96, duration: 0.7, ease: "sine.inOut", yoyo: true, repeat: 37 }, Q.strike);
tl.fromTo("#pm-stars", { opacity: 0.4 }, { opacity: 0.75, duration: 1.3, ease: "sine.inOut", yoyo: true, repeat: 22 }, 0);
[[14, 3.3], [-18, 3.1], [10, 3.7], [-10, 3.4], [18, 2.9], [-14, 3.5]].forEach(([a, d], i) =>
  tl.fromTo("#pm-beam" + i, { rotation: a }, { rotation: -a, duration: d, ease: "sine.inOut", yoyo: true, repeat: Math.ceil(D.DUR / d) }, 0));
tl.fromTo("#pm-fogb", { x: -60, opacity: 0 }, { x: 140, opacity: 0.3, duration: 6, ease: "sine.inOut" }, 0);
tl.to("#pm-fogb", { x: 260, opacity: 0.18, duration: 24, ease: "none" }, 6);
tl.fromTo("#pm-fogr", { x: 60, opacity: 0 }, { x: -120, opacity: 0.28, duration: 6, ease: "sine.inOut" }, 0);
tl.to("#pm-fogr", { x: -260, opacity: 0.18, duration: 24, ease: "none" }, 6);
tl.fromTo("#pm-fog-front", { x: 0, opacity: 0 }, { x: -220, opacity: 0.2, duration: 10, ease: "sine.inOut" }, 0);
tl.to("#pm-fog-front", { x: -60, opacity: 0.1, duration: 20, ease: "none" }, 10);
D.FLAMES.forEach((f, i) => {
  const t0 = Q.red.emblem + i * 0.03;
  tl.fromTo("#" + f.id, { opacity: 0, scaleY: 0.2 }, Object.assign({ opacity: 0.9, scaleY: 1, duration: 0.3, ease: "power2.out" }, IR), t0);
  tl.fromTo("#" + f.id, { scaleY: 0.82, scaleX: 1.06 }, Object.assign({ scaleY: 1.16, scaleX: 0.94, duration: f.d, ease: "sine.inOut", yoyo: true, repeat: Math.ceil((D.DUR - t0) / f.d) }, IR), t0 + 0.3);
  tl.fromTo("#" + f.id, { skewX: -6 }, Object.assign({ skewX: 6, duration: f.sw, ease: "sine.inOut", yoyo: true, repeat: Math.ceil((D.DUR - t0) / f.sw) }, IR), t0 + 0.3);
});
tl.fromTo("#root", { "--fy": "0px" }, { "--fy": "-2080px", duration: D.DUR, ease: "none" }, 0);
// blue side: arcs crackle now and then
for (const t of [Q.blue.emblem + 0.02, Q.blue.word2 + 0.4, Q.red.emblem + 1.2, Q.vs + 2.3, 20.25, 23.6, 25.9])
  flick("blue", 3, t, [[0, 1], [0.04, -1], [0.08, 2], [0.13, -1], [0.17, 0], [0.22, -1]]);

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
L.t1.forEach((id, i) => flash("#pm-flash", T1.t + i * T1.step, 0.14, 0.12));
typeIn("t2", T2.t, T2.step, { y: 30, s: 0.3, d: 0.1 });
flick("sky", 3, T2.t + 0.3, [[0, 1], [0.05, -1], [0.09, 2], [0.14, -1]]);
tl.to("#pm-teaser", { opacity: 0, scale: 0.55, y: -330, duration: 0.3, ease: "power2.in" }, Q.header - 0.05);

// ---------- MLBB + side blocks
tl.fromTo("#pm-mlbb", { opacity: 0, scale: 2.2 }, Object.assign({ opacity: 1, scale: 1, duration: 0.22, ease: "power3.in" }, IR), Q.mlbb - 0.22);
ringAt("mlbb", Q.mlbb, 2.4, 0.7);
flash("#pm-flash", Q.mlbb, 0.4, 0.45);
burst("mlbb", 0.9);
tl.set("#pm-sw-mlbb", { opacity: 1 }, Q.mlbb + 0.35);
tl.fromTo("#pm-sb-mlbb", { x: -150, skewX: -20 }, Object.assign({ x: 380, skewX: -20, duration: 0.75, ease: "power2.inOut" }, IR), Q.mlbb + 0.35);
tl.set("#pm-sw-mlbb", { opacity: 0 }, Q.mlbb + 1.1);
tl.fromTo("#pm-sl-deco", { opacity: 0, y: -10 }, Object.assign({ opacity: 1, y: 0, duration: 0.25, ease: "power2.out" }, IR), Q.side_l - 0.1);
typeIn("sl1", Q.side_l, 0.025, { y: 6, s: 0.6, d: 0.08 });
typeIn("sl2", Q.side_l + 0.2, 0.02, { y: 6, s: 0.6, d: 0.08 });
typeIn("sr1", Q.side_r, 0.03, { y: 6, s: 0.6, d: 0.08 });
typeIn("sr2", Q.side_r + 0.2, 0.025, { y: 6, s: 0.6, d: 0.08 });
tl.fromTo("#pm-sw0", { opacity: 0, rotation: -90, scale: 0.3 }, Object.assign({ opacity: 1, rotation: 0, scale: 1, duration: 0.3, ease: "back.out(2)" }, IR), Q.side_r + 0.15);
tl.fromTo("#pm-sw1", { opacity: 0, rotation: 90, scale: 0.3 }, Object.assign({ opacity: 1, rotation: 0, scale: 1, duration: 0.3, ease: "back.out(2)" }, IR), Q.side_r + 0.5);

// ---------- ACT 2: title
slamIn("fm", Q.friendly, Q.friendly_step, { s: 2.6, d: 0.14, gapAfter: 8, gap: Q.match - Q.friendly - 8 * Q.friendly_step });
L.fm.forEach((id, i) => {
  const t = i < 8 ? Q.friendly + i * Q.friendly_step : Q.match + (i - 8) * Q.match_step;
  tl.fromTo($(id), { filter: "brightness(2.6)" }, Object.assign({ filter: "brightness(1)", duration: 0.3, ease: "power2.out" }, IR), t);
  flash("#pm-flash", t, 0.1, 0.12);
});
sweepIce("#pm-fm .ch", Q.match + 0.7, 0.8);
riseIn("mn", Q.malam, Q.malam_step);
flash("#pm-flash", Q.drop, 0.85, 0.7); flash("#pm-flash-o", Q.drop + 0.04, 0.8, 1.0);
ringAt("m1", Q.drop, 3.0, 0.8);
burst("malam", 1.2);
tl.fromTo("#pm-mn", { filter: "brightness(2.2)" }, Object.assign({ filter: "brightness(1)", duration: 0.6, ease: "power2.out" }, IR), Q.drop);

// ---------- ACT 3: the teams
function team(s, C, dirWhip, streak, flashSel) {
  whip(C.whip + 0.2, streak, dirWhip);
  draw("#pm-eop-" + s, C.draw, 0.45, "power2.inOut");
  tl.fromTo("#pm-eo-" + s, { opacity: 1 }, Object.assign({ opacity: 1, duration: 0.01 }, IR), C.draw);
  tl.fromTo("#pm-em-" + s, { opacity: 0, scale: 1.5, filter: "brightness(3)" },
    Object.assign({ opacity: 1, scale: 1, filter: "brightness(1)", duration: 0.24, ease: "power3.in" }, IR), C.emblem - 0.24);
  tl.to("#pm-eo-" + s, { opacity: 0, duration: 0.3, ease: "power2.out" }, C.emblem + 0.05);
  tl.fromTo("#pm-gle-" + s, { opacity: 0, scale: 0.4 }, Object.assign({ opacity: 0.9, scale: 1, duration: 0.5, ease: "power2.out" }, IR), C.emblem);
  tl.fromTo("#pm-gle-" + s, { opacity: 0.9 }, Object.assign({ opacity: 0.45, duration: 0.5, ease: "sine.inOut", yoyo: true, repeat: Math.floor((D.DUR - C.emblem - 0.5) / 0.5) - 1 }, IR), C.emblem + 0.5);
  flash(flashSel, C.emblem, 0.85, 0.8);
  ringAt("e" + s, C.emblem, 2.6, 0.7);
  burst("e" + s, 0.9);
  typeIn(s + "tm", C.team, 0.0625, { y: 14, s: 0.5 });
  slamIn(s + "w1", C.word1, C.word1_step, { s: 2.4, r: -8 });
  slamIn(s + "w2", C.word2, C.word2_step, { s: 2.4, r: -8 });
  draw("#pm-" + s + "-under", C.plate - 0.1, 0.4, "power2.out");
  tl.fromTo("#pm-" + s + "-wings", { opacity: 0, scaleX: 0.2, transformOrigin: "50% 50%" }, Object.assign({ opacity: 1, scaleX: 1, duration: 0.3, ease: "back.out(2)" }, IR), C.plate);
}
team("b", Q.blue, -1, "#pm-streak-b", "#pm-flash-b");
team("r", Q.red, 1, "#pm-streak-r", "#pm-flash-o");

// ---------- ACT 4: face-off, gap
const FO = Q.faceoff;
Q.zaps.forEach((t, i) => { flick("crack", 3, t, [[0, i % 3], [0.04, -1], [0.08, (i + 1) % 3], [0.13, -1], [0.17, (i + 2) % 3], [0.24, -1]]); flash("#pm-flash", t, 0.15 + i * 0.05, 0.22); });
tl.to("#pm-dim", { opacity: 0.25, duration: 1.0, ease: "power1.in" }, FO + 0.5);
tl.to("#pm-dim", { opacity: 0.75, duration: 0.08, ease: "power2.out" }, Q.gap);
tl.set("#pm-dim", { opacity: 0 }, Q.vs);

// ---------- ACT 5: VS
tl.fromTo("#pm-vs-v", { opacity: 0, x: -340, rotation: -16, scale: 1.4 }, Object.assign({ opacity: 1, x: 0, rotation: 0, scale: 1, duration: 0.22, ease: "power4.in" }, IR), Q.vs - 0.22);
tl.fromTo("#pm-vs-s", { opacity: 0, x: 340, rotation: 16, scale: 1.4 }, Object.assign({ opacity: 1, x: 0, rotation: 0, scale: 1, duration: 0.22, ease: "power4.in" }, IR), Q.vs - 0.22);
tl.fromTo("#pm-vsglow", { opacity: 1, scale: 0.4 }, Object.assign({ opacity: 0.45, scale: 1.2, duration: 1.0, ease: "power2.out" }, IR), Q.vs);
flash("#pm-flash", Q.vs, 1, 0.9);
flash("#pm-flash-b", Q.vs + 0.04, 0.7, 1.0); flash("#pm-flash-o", Q.vs + 0.04, 0.7, 1.0);
ringAt("v1", Q.vs, 3.6, 0.8); ringAt("v2", Q.vs + 0.07, 3.0, 0.8); ringAt("v3", Q.vs + 0.14, 2.4, 0.8);
burst("vs", 1.4);
flick("vs", 4, Q.vs + 0.02, [[0, 0], [0.05, 1], [0.1, 2], [0.15, 3], [0.2, -1], [0.3, 1], [0.36, -1], [0.5, 3], [0.55, -1]], true);
flick("crack", 3, Q.vs + 0.02, [[0, 0], [0.06, 1], [0.12, -1], [0.2, 2], [0.3, -1], [0.62, 0], [0.68, -1]]);
sweepIce("#pm-vs-v, #pm-vs-s", Q.vs + 0.5, 0.7);
for (let t = Q.vs + 1.0; t < Q.final - 0.3; t += 0.5)
  tl.fromTo("#pm-vsglow", { opacity: 0.7 }, Object.assign({ opacity: 0.35, duration: 0.45, ease: "power2.out" }, IR), t);
for (const t of [Q.vs + 1.25, Q.vs + 2.75, 19.6, 21.9, 24.35, 26.6])
  flick("crack", 3, t, [[0, 1], [0.04, -1], [0.08, 0], [0.12, -1], [0.2, 2], [0.26, -1]]);

// ---------- ACT 6: the line-ups, one name at a time
function entry(t, s, k, special) {
  const blue = s === "b", key = s + k, cy = D.ROWY[k];
  // sword slash across the row
  tl.fromTo("#pm-sl-" + key, { opacity: 1, scaleX: 0, x: 0, rotation: blue ? -5 : 5 },
    Object.assign({ scaleX: 1, duration: 0.12, ease: "power2.in" }, IR), t - 0.14);
  tl.to("#pm-sl-" + key, { opacity: 0, x: blue ? 60 : -60, scaleY: 0.4, duration: 0.25, ease: "power2.out" }, t - 0.02);
  // panel cut open along the slash, outline drawn
  tl.fromTo("#pm-pn-" + key, { opacity: 1, clipPath: blue ? "inset(0% 100% 0% 0%)" : "inset(0% 0% 0% 100%)" },
    Object.assign({ clipPath: "inset(0% 0% 0% 0%)", duration: 0.2, ease: "power3.out" }, IR), t - 0.04);
  draw("#pm-pe-" + key, t - 0.04, 0.3, "power2.out");
  // number plate slams
  tl.fromTo("#pm-nm-" + key, { opacity: 0, scale: 2.2, rotation: blue ? -10 : 10 },
    Object.assign({ opacity: 1, scale: 1, rotation: 0, duration: 0.12, ease: "power3.in" }, IR), t - 0.12);
  tl.fromTo("#pm-nm-" + key, { filter: "brightness(2.4)" }, Object.assign({ filter: "brightness(1)", duration: 0.35, ease: "power2.out" }, IR), t);
  burst("n" + key, 0.6);
  flash(blue ? "#pm-flash-b" : "#pm-flash-o", t, 0.32, 0.35);
  // avatar ring + picture
  draw("#pm-ar-" + key, t, 0.3, "power2.out");
  ringAt("a" + s + k, t + 0.05, 1.5, 0.45);
  if (!special) {
    tl.fromTo("#pm-ai-" + key, { opacity: 0, scale: 1.5 }, Object.assign({ opacity: 1, scale: 1, duration: 0.25, ease: "back.out(1.8)" }, IR), t + 0.04);
    typeIn("n" + key, t + 0.1, 0.022, { x: blue ? -18 : 18, y: 0, s: 1, d: 0.12, ease: "power3.out" });
  }
}
D.ENTRIES.forEach(([t, s, k]) => entry(t, s, k, s === "b" && k === 4));
// the 5th blue slot: someone special
const SP = Q.rows[4][0], SR = Q.special_reveal;
tl.fromTo("#pm-av-b4", { opacity: 0, scale: 0.4 }, Object.assign({ opacity: 1, scale: 1, duration: 0.2, ease: "back.out(2)" }, IR), SP);
tl.fromTo("#pm-mys-static", { opacity: 0.5 }, Object.assign({ opacity: 0.5, duration: 0.01 }, IR), SP);
[[0.08, 0.35], [0.16, 0.9], [0.22, 0.25], [0.3, 0.85], [0.36, 0.4], [0.42, 1]].forEach(([dt, v]) =>
  tl.set("#pm-mys-fig", { opacity: v * 0.6 }, SP + dt));
tl.set("#pm-mys-static", { opacity: 0 }, SR - 0.04);
tl.set("#pm-mys-fig", { opacity: 1 }, SR - 0.04);
tl.fromTo("#pm-mys-eyes", { opacity: 0, scale: 0.2, transformOrigin: "50% 50%" }, Object.assign({ opacity: 1, scale: 1, duration: 0.25, ease: "back.out(3)" }, IR), SR);
tl.fromTo("#pm-mys-eyes", { opacity: 1 }, Object.assign({ opacity: 0.55, duration: 0.5, ease: "sine.inOut", yoyo: true, repeat: Math.floor((D.DUR - SR - 0.3) / 0.5) - 1 }, IR), SR + 0.3);
tl.fromTo("#pm-mys-crown", { opacity: 0, y: -14, scale: 1.8, transformOrigin: "50% 100%" }, Object.assign({ opacity: 1, y: 0, scale: 1, duration: 0.3, ease: "bounce.out" }, IR), SR + 0.12);
tl.fromTo("#pm-av-b4", { filter: "brightness(3)" }, Object.assign({ filter: "brightness(1)", duration: 0.5, ease: "power2.out" }, IR), SR);
ringAt("sp1", SR, 2.2, 0.6); ringAt("sp2", SR + 0.08, 1.8, 0.6);
burst("special", 0.9);
flash("#pm-flash", SR, 0.55, 0.5);
L.nb4.forEach((id, i) => {
  const t = SR + 0.08 + i * 0.06;
  tl.fromTo($(id), { opacity: 0, x: -24, skewX: -25 }, Object.assign({ opacity: 1, x: 0, skewX: 0, duration: 0.14, ease: "power3.out" }, IR), t);
  tl.set($(id), { opacity: 0.25 }, t + 0.16); tl.set($(id), { opacity: 1 }, t + 0.2);
});
tl.fromTo("#pm-nt-b4", { filter: "brightness(1.6)" }, Object.assign({ filter: "brightness(1)", duration: 0.5, ease: "sine.inOut", yoyo: true, repeat: Math.floor((D.DUR - SR - 1.0) / 0.5) - 1 }, IR), SR + 0.6);
// all ten in: both columns light up
const RD = Q.roster_done;
flash("#pm-flash", RD, 0.5, 0.5); flash("#pm-flash-b", RD + 0.03, 0.6, 0.7); flash("#pm-flash-o", RD + 0.03, 0.6, 0.7);
ringAt("done", RD, 1.8, 0.8);
burst("done", 1.2);
for (let k = 0; k < 5; k++) for (const s of ["b", "r"]) {
  tl.fromTo("#pm-pn-" + s + k, { filter: "brightness(2)" }, Object.assign({ filter: "brightness(1)", duration: 0.5, ease: "power2.out" }, IR), RD + k * 0.04);
}

// ---------- ACT 7: lanes, info bar, footer
tl.fromTo("#pm-cry-b", { opacity: 0, scaleY: 0 }, Object.assign({ opacity: 1, scaleY: 1, duration: 0.35, ease: "back.out(2)" }, IR), Q.lanes[0] - 0.1);
tl.fromTo("#pm-cry-r", { opacity: 0, scaleY: 0 }, Object.assign({ opacity: 1, scaleY: 1, duration: 0.35, ease: "back.out(2)" }, IR), Q.lanes[2]);
Q.lanes.forEach((t, i) => {
  tl.fromTo("#pm-lane" + i, { opacity: 0, scale: 0.2, y: 12 }, Object.assign({ opacity: 1, scale: 1, y: 0, duration: 0.26, ease: "back.out(2.6)" }, IR), t - 0.06);
  draw("#pm-lanep" + i, t - 0.06, 0.3, "power2.out");
  ringAt("l" + i, t, 1.6, 0.45);
});
draw("#pm-baredge", Q.bar - 0.15, 0.4, "power2.out");
tl.fromTo("#pm-barfill", { opacity: 0 }, Object.assign({ opacity: 1, duration: 0.3, ease: "power2.out" }, IR), Q.bar);
tl.fromTo("#pm-bardiv", { opacity: 0 }, Object.assign({ opacity: 1, duration: 0.3, ease: "power2.out" }, IR), Q.bar + 0.15);
ringAt("bar", Q.bar, 1.6, 0.6);
flash("#pm-flash", Q.bar, 0.22, 0.3);
Q.items.forEach((t, i) => {
  tl.fromTo("#pm-ic" + i, { opacity: 0, scale: 0.2, rotation: -20 }, Object.assign({ opacity: 1, scale: 1, rotation: 0, duration: 0.28, ease: "back.out(2.6)" }, IR), t - 0.06);
  ringAt("it" + i, t, 1.4, 0.45);
  typeIn("i" + i + "a", t + 0.05, 0.03, { y: 8, s: 0.6, d: 0.1 });
  typeIn("i" + i + "b", t + 0.2, 0.02, { y: 6, s: 0.6, d: 0.08 });
});
tl.fromTo("#pm-foot-deco", { opacity: 0 }, Object.assign({ opacity: 1, duration: 0.3, ease: "power2.out" }, IR), Q.footer);
typeIn("ft", Q.footer, 0.02, { y: 6, s: 0.6, d: 0.08 });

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
  if ((t >= Q.gap && t < Q.vs) || (t > SP && t < SR)) continue;
  const strong = Math.abs((t - Q.mlbb) % 2) < 0.01;
  tl.fromTo(".rim", { opacity: strong ? 1 : 0.75 }, Object.assign({ opacity: 0.35, duration: 0.45, ease: "power2.out" }, IR), t);
}
for (const e of D.EMB) {
  const reps = Math.ceil((D.DUR - e.off) / e.d);
  tl.fromTo("#" + e.id, { y: 0, x: 0 }, Object.assign({ y: -e.dist, x: e.drift, duration: e.d, ease: "none", repeat: reps - 1 }, IR), e.off);
  tl.fromTo("#" + e.id, { opacity: 0 }, Object.assign({ opacity: 0.95, duration: e.d / 2, ease: "sine.inOut", yoyo: true, repeat: reps * 2 - 1 }, IR), e.off);
}
tl.fromTo("#pm-embers", { opacity: 0.3 }, Object.assign({ opacity: 1, duration: 1.5, ease: "power2.out" }, IR), Q.drop - 0.5);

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
    <title>FRIENDLY MATCH MALAM NI — Team Budak Camar vs Team Warden Camar</title>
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
