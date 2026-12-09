// Generates index.html + compositions/poster.html from assets/layers/layers.json and cues.json.
// Usage (from the project folder): node scripts/build.mjs
import fs from "node:fs";

const W = 1080, H = 1350;
const man = JSON.parse(fs.readFileSync("assets/layers/layers.json", "utf8"));
const cues = JSON.parse(fs.readFileSync("cues.json", "utf8"));
const DUR = cues.duration;

// FRIENDLY letter cuts (u = x - (H - y) * 0.24 at the baseline), measured from the alpha profile.
const SLANT = 0.24;
const CUTS = [73, 157, 191, 267, 352, 435, 482];

const C = (n) => {
  const m = man[n];
  return [m.x + m.w / 2, m.y + m.h / 2];
};

// ------------------------------------------------------------------ markup
const layer = (n, extra = "") => {
  const m = man[n];
  return `<img id="pm-${n}" class="ly" src="assets/layers/${n}.png" alt="" style="left:${m.x}px;top:${m.y}px;width:${m.w}px;height:${m.h}px;z-index:${m.z}${extra}">`;
};
const halo = (n, z) => {
  const m = man[n + "-halo"];
  return `<img id="pm-${n}-halo" class="halo" src="assets/fx/${n}-halo.png" alt="" style="left:${m.x}px;top:${m.y}px;width:${m.w}px;height:${m.h}px;z-index:${z}">`;
};
const sweep = (id, n, z) => {
  const m = man[n];
  return `<div id="pm-sw-${id}" class="sweep" style="left:${m.x}px;top:${m.y}px;width:${m.w}px;height:${m.h}px;z-index:${z};-webkit-mask-image:url(assets/layers/${n}.png);mask-image:url(assets/layers/${n}.png)"><div id="pm-sb-${id}" class="sb"></div></div>`;
};
const ring = (id, img, cx, cy, size, z) =>
  `<div id="pm-ring-${id}" class="ring" style="left:${cx - size / 2}px;top:${cy - size / 2}px;width:${size}px;height:${size}px;z-index:${z};background-image:url(assets/fx/${img}.png)"></div>`;

// FRIENDLY letters: same image, one slanted clip per letter
const fm = man.friendly;
const fh = fm.h;
const edges = [-400, ...CUTS, fm.w + 400];
let letters = "";
const letterCx = [];
for (let i = 0; i < edges.length - 1; i++) {
  const u0 = edges[i], u1 = edges[i + 1];
  const top0 = u0 + fh * SLANT, top1 = u1 + fh * SLANT;
  const poly = `polygon(${top0}px 0px, ${top1}px 0px, ${u1}px ${fh}px, ${u0}px ${fh}px)`;
  const cx = Math.max(10, Math.min(fm.w - 10, (Math.max(u0, 0) + Math.min(u1, fm.w - 30)) / 2 + fh * SLANT / 2));
  letterCx.push(cx);
  letters += `<div id="pm-fl${i}" class="letter" style="left:${fm.x}px;top:${fm.y}px;width:${fm.w}px;height:${fh}px;z-index:60;clip-path:${poly};transform-origin:${cx.toFixed(1)}px ${fh / 2}px"></div>\n`;
}

// lightning bolts are written as empty groups; the script fills their paths (seeded)
const BOLTS = {
  strike: { n: 3, a: [300, -40], b: [430, 720], z: 95, w: 1.3 },
  seam: { n: 3, a: [592, 405], b: [470, 1080], z: 35, w: 1.0 },
  blue: { n: 3, a: [40, 380], b: [250, 760], z: 35, w: 0.8 },
  vs: { n: 4, a: C("vs"), b: null, z: 52, w: 0.9 },
};
const boltsIn = { 35: "", 52: "", 95: "" };
for (const [k, b] of Object.entries(BOLTS))
  for (let i = 0; i < b.n; i++) boltsIn[b.z] += `<g id="pm-b-${k}${i}" opacity="0"></g>`;

// embers (screen space)
function mulberry(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const R = mulberry(77);
const EMB = [];
let embers = "";
for (let i = 0; i < 56; i++) {
  const left = R() < 0.5;
  const x = left ? R() * 560 : 520 + R() * 560;
  const s = 6 + R() * 14;
  EMB.push({ id: `pm-em${i}`, x, s, d: 2.6 + R() * 2.8, dist: 520 + R() * 820, drift: (R() - 0.5) * 140, off: R() * 4 });
  embers += `<div id="pm-em${i}" class="em" style="left:${x.toFixed(0)}px;top:${H + 10}px;width:${s.toFixed(1)}px;height:${s.toFixed(1)}px;background-image:url(assets/fx/ember-${left ? "b" : "o"}.png)"></div>`;
}

// burst particles (world space) per hit
const BURSTS = {
  match: { c: C("match"), col: "o", n: 22, t: cues.match, dist: [160, 420] },
  blue: { c: C("logo_blue"), col: "b", n: 16, t: cues.logo_blue, dist: [120, 300] },
  red: { c: C("logo_red"), col: "o", n: 16, t: cues.logo_red, dist: [120, 300] },
  vs: { c: C("vs"), col: "m", n: 26, t: cues.vs, dist: [180, 520] },
};
let bursts = "";
for (const [k, b] of Object.entries(BURSTS))
  for (let i = 0; i < b.n; i++) {
    const col = b.col === "m" ? (i % 2 ? "o" : "b") : b.col;
    const s = 10 + R() * 18;
    bursts += `<div id="pm-p-${k}${i}" class="bp" style="left:${(b.c[0] - s / 2).toFixed(0)}px;top:${(b.c[1] - s / 2).toFixed(0)}px;width:${s.toFixed(0)}px;height:${s.toFixed(0)}px;background-image:url(assets/fx/ember-${col}.png)"></div>`;
  }

const lanes = [0, 1, 2, 3, 4];
const markup = `
<div id="root" data-composition-id="poster" data-width="${W}" data-height="${H}" data-layout-allow-overflow data-layout-allow-overlap>
 <div id="pm-cam" data-layout-ignore><div id="pm-hand" data-layout-ignore><div id="pm-shake" data-layout-ignore>
  <div id="pm-world" data-layout-ignore>
   <img id="pm-plate" class="ly" src="assets/layers/plate.jpg" alt="" style="left:0;top:0;width:${W}px;height:${H}px;z-index:0">
   <div id="pm-shade" class="full" style="z-index:1"></div>
   <div id="pm-fogb" class="fog" style="left:-260px;top:520px;width:1400px;height:700px;z-index:2;background-image:url(assets/fx/fog-b.png)"></div>
   <div id="pm-fogr" class="fog" style="left:-60px;top:560px;width:1400px;height:700px;z-index:2;background-image:url(assets/fx/fog-r.png)"></div>
   <div id="pm-gb" class="gl" style="left:-120px;top:300px;width:700px;height:700px;z-index:3;background-image:url(assets/fx/glow-b.png)"></div>
   <div id="pm-go" class="gl" style="left:520px;top:300px;width:700px;height:700px;z-index:3;background-image:url(assets/fx/glow-o.png)"></div>
   ${layer("hero_blue")}
   ${layer("hero_red")}
   ${halo("logo_blue", 29)}${layer("logo_blue")}
   ${halo("logo_red", 29)}${layer("logo_red")}
   <svg id="pm-bolts-back" class="bolts" viewBox="0 0 ${W} ${H}" style="z-index:35">${boltsIn[35]}</svg>
   ${layer("players_blue")}
   ${layer("players_red")}
   ${halo("vs", 49)}${layer("vs")}
   <svg id="pm-bolts-vs" class="bolts" viewBox="0 0 ${W} ${H}" style="z-index:52">${boltsIn[52]}</svg>
   ${halo("logo_mlbb", 69)}${layer("logo_mlbb")}
   ${layer("tag_top")}
   ${halo("friendly", 59)}
   ${letters}
   ${halo("match", 59)}${layer("match")}
   ${halo("banner", 59)}${layer("banner")}
   ${layer("jam")}
   ${layer("tag_bottom")}
   ${lanes.map((i) => halo("lane" + i, 69) + layer("lane" + i)).join("\n   ")}
   ${layer("footer")}
   <img id="pm-poster" class="ly" src="assets/layers/poster.jpg" alt="" style="left:0;top:0;width:${W}px;height:${H}px;z-index:80">
   ${sweep("mlbb", "logo_mlbb", 85)}${sweep("fr", "friendly", 85)}${sweep("mt", "match", 85)}
   ${sweep("lb", "logo_blue", 85)}${sweep("lr", "logo_red", 85)}${sweep("vs", "vs", 85)}
   ${sweep("ban", "banner", 85)}${sweep("jam", "jam", 85)}
   ${ring("mlbb", "ring-w", ...C("logo_mlbb"), 360, 90)}
   ${ring("m1", "ring-o", ...C("match"), 520, 90)}${ring("m2", "ring-w", ...C("match"), 520, 90)}
   ${ring("lb", "ring-b", ...C("logo_blue"), 420, 90)}${ring("lr", "ring-o", ...C("logo_red"), 420, 90)}
   ${ring("v1", "ring-w", ...C("vs"), 560, 90)}${ring("v2", "ring-o", ...C("vs"), 560, 90)}${ring("v3", "ring-b", ...C("vs"), 560, 90)}
   ${ring("ban", "ring-w", ...C("banner"), 700, 90)}
   ${lanes.map((i) => ring("l" + i, "ring-w", ...C("lane" + i), 170, 90)).join("")}
   ${ring("fin", "ring-w", W / 2, 420, 900, 90)}
   ${bursts}
   <div id="pm-flare" class="flare" style="left:${C("tag_top")[0] - 700}px;top:${C("tag_top")[1] - 60}px;z-index:91"></div>
   <svg id="pm-bolts-front" class="bolts" viewBox="0 0 ${W} ${H}" style="z-index:95">${boltsIn[95]}</svg>
  </div>
 </div></div></div>
 <div id="pm-dim" class="full" data-layout-ignore style="z-index:150;background:#000"></div>
 <div id="pm-fog-front" class="fog" data-layout-ignore style="left:-200px;top:780px;width:1400px;height:700px;z-index:160;background-image:url(assets/fx/smoke.png)"></div>
 <div id="pm-embers" class="full" data-layout-ignore style="z-index:170">${embers}</div>
 <div id="pm-streak-b" class="streak" data-layout-ignore style="z-index:180;background:linear-gradient(90deg,rgba(0,0,0,0),rgba(90,180,255,.55) 40%,rgba(235,248,255,.95) 50%,rgba(90,180,255,.55) 60%,rgba(0,0,0,0))"></div>
 <div id="pm-streak-r" class="streak" data-layout-ignore style="z-index:180;background:linear-gradient(90deg,rgba(0,0,0,0),rgba(255,110,40,.55) 40%,rgba(255,240,215,.95) 50%,rgba(255,110,40,.55) 60%,rgba(0,0,0,0))"></div>
 <div id="pm-rim-l" class="rim" data-layout-ignore style="left:0;z-index:185;background:linear-gradient(90deg,rgba(60,160,255,.85),rgba(60,160,255,.25) 30%,rgba(0,0,0,0))"></div>
 <div id="pm-rim-r" class="rim" data-layout-ignore style="right:0;z-index:185;background:linear-gradient(270deg,rgba(255,90,30,.85),rgba(255,90,30,.25) 30%,rgba(0,0,0,0))"></div>
 <div id="pm-vig" class="full" data-layout-ignore style="z-index:190"></div>
 <div id="pm-flash-b" class="full flash" data-layout-ignore style="z-index:195;background:radial-gradient(ellipse 70% 60% at 22% 45%,rgba(120,200,255,.95),rgba(40,120,255,.35) 45%,rgba(0,0,0,0) 80%)"></div>
 <div id="pm-flash-o" class="full flash" data-layout-ignore style="z-index:195;background:radial-gradient(ellipse 70% 60% at 78% 45%,rgba(255,190,110,.95),rgba(255,90,20,.35) 45%,rgba(0,0,0,0) 80%)"></div>
 <div id="pm-flash" class="full flash" data-layout-ignore style="z-index:196;background:radial-gradient(ellipse 80% 70% at 50% 45%,rgba(255,255,255,1),rgba(210,230,255,.75) 50%,rgba(120,160,255,.25) 85%)"></div>
 <div id="pm-black" class="full" data-layout-ignore style="z-index:199;background:#000"></div>
</div>`;

const style = `
#root{position:absolute;inset:0;overflow:hidden;background:#02040a}
#pm-cam,#pm-hand,#pm-shake,#pm-world{position:absolute;left:0;top:0;width:${W}px;height:${H}px}
#pm-cam{transform-origin:0 0}
#pm-hand,#pm-shake{transform-origin:540px 675px}
.ly,.halo,.letter,.sweep,.ring,.bp,.em,.fog,.gl,.flare{position:absolute;display:block}
.halo{mix-blend-mode:screen;opacity:0}
.letter{background-image:url(assets/layers/friendly.png);background-size:100% 100%;opacity:0}
.sweep{mix-blend-mode:screen;overflow:hidden;-webkit-mask-size:100% 100%;mask-size:100% 100%;opacity:0}
.sb{position:absolute;left:0;top:-20%;width:38%;height:140%;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.95) 50%,rgba(255,255,255,0))}
.ring,.bp,.em,.gl{background-size:100% 100%;opacity:0;mix-blend-mode:screen}
.fog{background-size:100% 100%;opacity:.0;mix-blend-mode:screen}
.flare{width:1400px;height:120px;background:url(assets/fx/flare.png) center/100% 100%;mix-blend-mode:screen;opacity:0}
.bolts{position:absolute;left:0;top:0;width:${W}px;height:${H}px;mix-blend-mode:screen;overflow:visible}
.full{position:absolute;left:0;top:0;width:${W}px;height:${H}px}
#pm-shade{background:linear-gradient(180deg,rgba(0,0,0,.15) 0%,rgba(2,4,12,.55) 40%,rgba(2,4,12,.8) 75%,rgba(2,4,12,.7) 100%)}
#pm-dim{opacity:0}
.flash{opacity:0;mix-blend-mode:screen}
.streak{position:absolute;left:0;top:-200px;width:260px;height:${H + 400}px;opacity:0;mix-blend-mode:screen}
.rim{position:absolute;top:0;width:90px;height:${H}px;opacity:.35;mix-blend-mode:screen}
#pm-vig{background:radial-gradient(ellipse 75% 68% at 50% 48%,rgba(0,0,0,0) 55%,rgba(0,0,0,.55) 100%)}
`;

// ------------------------------------------------------------------ timeline
const DATA = { W, H, DUR, cues, man, BOLTS, EMB, BURSTS, letterCx, C: Object.fromEntries(Object.keys(man).filter((k) => man[k].w).map((k) => [k, C(k)])) };

const script = `
(function () {
const D = ${JSON.stringify(DATA)};
const Q = D.cues, CC = D.C;
const tl = gsap.timeline({ paused: true });
function mulberry(a){return function(){a|=0;a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const rnd = mulberry(4242);
const NS = "http://www.w3.org/2000/svg";

// ---------- lightning geometry (seeded, built once)
function boltPts(a, b, rough, depth) {
  let pts = [a, b];
  let off = rough;
  for (let d = 0; d < depth; d++) {
    const np = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
      const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1;
      const k = (rnd() - 0.5) * off;
      np.push([mx - dy / L * k, my + dx / L * k], q);
    }
    pts = np; off *= 0.55;
  }
  return pts;
}
function addBolt(g, a, b, w, branches) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const main = boltPts(a, b, L * 0.32, 7);
  const paths = [main];
  for (let k = 0; k < branches; k++) {
    const s = main[Math.floor(main.length * (0.2 + rnd() * 0.55))];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd() * 0.7);
    const len = L * (0.18 + rnd() * 0.25);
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
// flicker: list of [dt, variant] (-1 = off)
const FL = [[0, 0], [0.035, -1], [0.07, 1], [0.11, 2], [0.15, -1], [0.19, 0], [0.26, -1]];
function flick(set, n, t, pat, keep) {
  pat = pat || FL;
  for (const [dt, v] of pat)
    for (let i = 0; i < n; i++) tl.set("#pm-b-" + set + i, { attr: { opacity: v === i || (keep && v >= 0) ? 1 : 0 } }, t + dt);
}

// ---------- camera: arrive at [cx, cy, zoom] at time t (from the previous key)
function camAt(cx, cy, z) { return { x: 540 - cx * z, y: 675 - cy * z, scale: z }; }
const CAM = [
  [0, 290, 340, 2.1, "none"],
  [1.55, 470, 348, 2.05, "sine.inOut"],
  [1.95, 543, 368, 1.92, "power3.inOut"],
  [3.3, 545, 362, 1.95, "sine.inOut"],
  [3.75, 560, 440, 1.6, "power2.inOut"],
  [5.95, 565, 425, 1.68, "sine.inOut"],
  [6.0, 568, 425, 1.76, "power4.out"],
  [7.6, 560, 490, 1.45, "power2.out"],
  [8.05, 370, 560, 1.55, "power3.inOut"],
  [10.0, 380, 600, 1.57, "sine.inOut"],
  [11.6, 310, 690, 1.9, "power1.inOut"],
  [12.05, 710, 560, 1.55, "power3.inOut"],
  [14.0, 700, 600, 1.57, "sine.inOut"],
  [15.6, 770, 690, 1.9, "power1.inOut"],
  [16.4, 540, 640, 1.15, "power2.inOut"],
  [17.6, 540, 680, 1.3, "sine.inOut"],
  [18.0, 543, 694, 1.72, "power3.in"],
  [19.5, 543, 700, 1.36, "power2.out"],
  [20.0, 540, 850, 1.36, "power3.inOut"],
  [21.0, 540, 842, 1.4, "sine.inOut"],
  [24.0, 540, 895, 1.5, "sine.inOut"],
  [26.0, 540, 908, 1.55, "sine.inOut"],
  [27.85, 540, 675, 1.035, "power2.inOut"],
  [28.0, 540, 675, 1.075, "power4.out"],
  [28.6, 540, 675, 1.045, "power2.out"],
  [30.0, 540, 668, 1.07, "sine.inOut"],
];
tl.set("#pm-cam", camAt(CAM[0][1], CAM[0][2], CAM[0][3]), 0);
for (let i = 1; i < CAM.length; i++) {
  const [t, cx, cy, z, ease] = CAM[i], t0 = CAM[i - 1][0];
  tl.to("#pm-cam", Object.assign(camAt(cx, cy, z), { duration: t - t0, ease }), t0);
}
// handheld sway
tl.fromTo("#pm-hand", { x: -2.5 }, { x: 2.5, duration: 1.7, ease: "sine.inOut", yoyo: true, repeat: 17 }, 0);
tl.fromTo("#pm-hand", { y: -2 }, { y: 2, duration: 2.3, ease: "sine.inOut", yoyo: true, repeat: 12 }, 0);
tl.fromTo("#pm-hand", { rotation: -0.12 }, { rotation: 0.12, duration: 2.9, ease: "sine.inOut", yoyo: true, repeat: 10 }, 0);

// ---------- shakes: [t, amplitude px, length s]; sequences never overlap
const SH = [[Q.strike + 0.03, 14, 0.4], [Q.mlbb, 9, 0.3]];
Q.letters.forEach((t, i) => SH.push([t, 4 + i * 0.8, 0.2]));
SH.push([Q.match, 24, 0.55], [Q.logo_blue, 14, 0.35], [Q.players_blue, 18, 0.4], [Q.logo_red, 14, 0.35],
        [Q.players_red, 18, 0.4], [Q.zaps[0], 5, 0.2], [Q.zaps[1], 6, 0.2], [Q.zaps[2], 8, 0.25],
        [Q.vs, 32, 0.7], [Q.banner, 14, 0.35], [Q.final, 9, 0.5]);
Q.lanes.forEach((t) => SH.push([t, 4, 0.18]));
SH.sort((a, b) => a[0] - b[0]);
SH.forEach(([t, a, len], i) => {
  const next = i + 1 < SH.length ? SH[i + 1][0] : D.DUR;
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
function flash(sel, t, v, d) { tl.fromTo(sel, { opacity: v }, { opacity: 0, duration: d, ease: "power2.out", immediateRender: false }, t); }
function ringAt(id, t, s1, d) { tl.fromTo("#pm-ring-" + id, { scale: 0.12, opacity: 1 }, { scale: s1, opacity: 0, duration: d, ease: "power2.out", immediateRender: false }, t); }
function slam(sel, t, from, d, ease) {
  tl.fromTo(sel, Object.assign({ opacity: 0, scale: 1, x: 0, y: 0, rotation: 0 }, from),
    { opacity: 1, scale: 1, x: 0, y: 0, rotation: 0, duration: d, ease: ease || "power3.in", immediateRender: false }, t - d);
}
function sweepAt(id, t, d) {
  const el = document.getElementById("pm-sw-" + id);
  const w = parseFloat(el.style.width);
  tl.set(el, { opacity: 1 }, t);
  tl.fromTo("#pm-sb-" + id, { x: -0.45 * w, skewX: -20 }, { x: 1.1 * w, skewX: -20, duration: d || 0.7, ease: "power2.inOut", immediateRender: false }, t);
  tl.set(el, { opacity: 0 }, t + (d || 0.7));
}
function haloHit(n, t, peak, rest, d) { tl.fromTo("#pm-" + n + "-halo", { opacity: peak }, { opacity: rest, duration: d || 0.9, ease: "power2.out", immediateRender: false }, t); }
function burst(k, dur) {
  const b = D.BURSTS[k];
  for (let i = 0; i < b.n; i++) {
    const ang = rnd() * Math.PI * 2, r = b.dist[0] + rnd() * (b.dist[1] - b.dist[0]);
    const d = (dur || 1.0) * (0.7 + rnd() * 0.6);
    tl.fromTo("#pm-p-" + k + i, { x: 0, y: 0, opacity: 1, scale: 1.2 },
      { x: Math.cos(ang) * r, y: Math.sin(ang) * r - 60 * rnd(), opacity: 0, scale: 0.3, duration: d, ease: "power2.out", immediateRender: false }, b.t);
  }
}
// initial states
tl.set(".ly:not(#pm-plate)", { opacity: 0 }, 0);
tl.set("#pm-black", { opacity: 1 }, 0);
tl.set("#pm-embers", { opacity: 0.35 }, 0);

// ---------- 0. strike + sky
tl.set("#pm-black", { opacity: 0 }, Q.strike + 0.03);
flick("strike", 3, 0.92, [[0, 1], [0.04, -1], [0.08, 2], [0.13, -1]]);
flash("#pm-flash", 0.92, 0.35, 0.3);
flick("strike", 3, 1.48, [[0, 0], [0.05, -1], [0.09, 0], [0.12, -1]]);
flash("#pm-flash", 1.48, 0.25, 0.25);
flash("#pm-flash", Q.strike + 0.03, 1, 0.6);
flick("strike", 3, Q.strike + 0.03, [[0, 0], [0.05, -1], [0.09, 1], [0.14, 0], [0.2, 2], [0.28, -1], [0.42, 1], [0.47, -1]], true);
tl.fromTo("#pm-shade", { opacity: 0.8 }, { opacity: 0.65, duration: 7.5, ease: "none" }, 0);
tl.to("#pm-shade", { opacity: 0.35, duration: 4, ease: "sine.inOut" }, 8);
tl.to("#pm-shade", { opacity: 0, duration: 2, ease: "sine.inOut" }, 14.2);
// fog drift (one long tween each)
tl.fromTo("#pm-fogb", { x: -60, opacity: 0.0 }, { x: 140, opacity: 0.32, duration: 6, ease: "sine.inOut" }, 0);
tl.to("#pm-fogb", { x: 260, opacity: 0.18, duration: 24, ease: "none" }, 6);
tl.fromTo("#pm-fogr", { x: 60, opacity: 0.0 }, { x: -120, opacity: 0.3, duration: 6, ease: "sine.inOut" }, 0);
tl.to("#pm-fogr", { x: -260, opacity: 0.18, duration: 24, ease: "none" }, 6);
tl.fromTo("#pm-fog-front", { x: 0, opacity: 0.0 }, { x: -220, opacity: 0.22, duration: 10, ease: "sine.inOut" }, 0);
tl.to("#pm-fog-front", { x: -60, opacity: 0.1, duration: 20, ease: "none" }, 10);

// ---------- 2.0 MLBB logo
slam("#pm-logo_mlbb", Q.mlbb, { scale: 2.4 }, 0.22);
haloHit("logo_mlbb", Q.mlbb, 1, 0.3, 1.2);
ringAt("mlbb", Q.mlbb, 2.4, 0.7);
flash("#pm-flash", Q.mlbb, 0.35, 0.4);
sweepAt("mlbb", Q.mlbb + 0.45, 0.75);

// ---------- 3.5 tagline
tl.fromTo("#pm-tag_top", { opacity: 1, clipPath: "inset(0% 50% 0% 50%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.42, ease: "power2.out", immediateRender: false }, Q.tag_top - 0.12);
tl.fromTo("#pm-flare", { opacity: 0, scaleX: 0.1 }, { opacity: 1, scaleX: 1.2, duration: 0.25, ease: "power2.out", immediateRender: false }, Q.tag_top - 0.12);
tl.to("#pm-flare", { opacity: 0, scaleX: 1.6, duration: 0.5, ease: "power2.in" }, Q.tag_top + 0.13);

// ---------- 4.0-5.5 FRIENDLY letter by letter
Q.letters.forEach((t, i) => {
  slam("#pm-fl" + i, t, { scale: 2.6, y: -26, rotation: -4 }, 0.16);
  tl.fromTo("#pm-fl" + i, { filter: "brightness(2.6)" }, { filter: "brightness(1)", duration: 0.3, ease: "power2.out", immediateRender: false }, t);
  flash("#pm-flash", t, 0.12, 0.2);
});

// ---------- 6.0 MATCH drop
slam("#pm-match", Q.match, { scale: 3.2 }, 0.2, "power4.in");
flash("#pm-flash", Q.match, 0.9, 0.7);
flash("#pm-flash-o", Q.match + 0.05, 0.8, 1.0);
ringAt("m1", Q.match, 3.4, 0.8); ringAt("m2", Q.match + 0.06, 2.6, 0.6);
burst("match", 1.2);
haloHit("match", Q.match, 1, 0.45, 0.48);
haloHit("friendly", Q.match, 0.9, 0.3, 1.0);
sweepAt("fr", Q.match + 0.55, 0.65); sweepAt("mt", Q.match + 0.7, 0.65);
for (let t = Q.match + 0.5; t < Q.whip_left - 0.1; t += 0.5) {
  tl.fromTo("#pm-match-halo", { opacity: 0.75 }, { opacity: 0.4, duration: 0.45, ease: "power2.out", immediateRender: false }, t);
}

// ---------- whips
function whip(t, streak, dir) {
  tl.fromTo("#pm-world", { filter: "blur(0px)" }, { filter: "blur(7px)", duration: 0.18, ease: "power2.in", immediateRender: false }, t - 0.12);
  tl.to("#pm-world", { filter: "blur(0px)", duration: 0.22, ease: "power2.out" }, t + 0.08);
  tl.fromTo(streak, { x: dir > 0 ? -300 : 1120, opacity: 1, skewX: -18 }, { x: dir > 0 ? 1120 : -300, opacity: 1, skewX: -18, duration: 0.36, ease: "power2.inOut", immediateRender: false }, t - 0.16);
  tl.set(streak, { opacity: 0 }, t + 0.21);
}
whip(Q.whip_left + 0.05, "#pm-streak-b", -1);
whip(Q.whip_right + 0.05, "#pm-streak-r", 1);

// ---------- BLUE side
slam("#pm-logo_blue", Q.logo_blue, { x: -280, scale: 1.8, rotation: -14 }, 0.26);
haloHit("logo_blue", Q.logo_blue, 1, 0.4, 1.2);
ringAt("lb", Q.logo_blue, 2.6, 0.7);
flash("#pm-flash-b", Q.logo_blue, 0.85, 0.8);
burst("blue", 0.9);
flick("blue", 3, Q.logo_blue + 0.02);
sweepAt("lb", Q.logo_blue + 0.4, 0.7);
tl.fromTo("#pm-hero_blue", { opacity: 0, y: 70, scale: 1.08 }, { opacity: 1, y: 0, scale: 1, duration: 0.9, ease: "power2.out", immediateRender: false }, Q.hero_blue - 0.15);
tl.fromTo("#pm-gb", { opacity: 0, scale: 0.6 }, { opacity: 0.85, scale: 1, duration: 0.8, ease: "power2.out", immediateRender: false }, Q.hero_blue - 0.15);
flick("blue", 3, Q.hero_blue, [[0, 1], [0.05, -1], [0.09, 2], [0.15, -1]]);
tl.fromTo("#pm-players_blue", { opacity: 1, x: -620 }, { x: 0, duration: 0.42, ease: "power3.in", immediateRender: false }, Q.players_blue - 0.42);
tl.to("#pm-players_blue", { x: 16, duration: 0.07, ease: "power2.out" }, Q.players_blue);
tl.to("#pm-players_blue", { x: 0, duration: 0.35, ease: "power2.out" }, Q.players_blue + 0.07);
flash("#pm-flash-b", Q.players_blue, 0.6, 0.6);
flash("#pm-flash", Q.players_blue, 0.3, 0.3);
flick("blue", 3, Q.players_blue + 0.6, [[0, 2], [0.04, -1], [0.08, 0], [0.13, -1]]);
flick("blue", 3, Q.players_blue + 1.25, [[0, 1], [0.05, -1]]);

// ---------- RED side
slam("#pm-logo_red", Q.logo_red, { x: 280, scale: 1.8, rotation: 14 }, 0.26);
haloHit("logo_red", Q.logo_red, 1, 0.4, 1.2);
ringAt("lr", Q.logo_red, 2.6, 0.7);
flash("#pm-flash-o", Q.logo_red, 0.85, 0.8);
burst("red", 0.9);
sweepAt("lr", Q.logo_red + 0.4, 0.7);
tl.fromTo("#pm-hero_red", { opacity: 0, y: 70, scale: 1.08 }, { opacity: 1, y: 0, scale: 1, duration: 0.9, ease: "power2.out", immediateRender: false }, Q.hero_red - 0.15);
tl.fromTo("#pm-go", { opacity: 0, scale: 0.6 }, { opacity: 0.8, scale: 1, duration: 0.6, ease: "power2.out", immediateRender: false }, Q.hero_red - 0.15);
// fire flicker on the red glow until the end
{
  let t = Q.hero_red + 0.5;
  while (t < D.DUR - 0.2) {
    const d = 0.09 + rnd() * 0.12;
    tl.to("#pm-go", { opacity: 0.55 + rnd() * 0.4, duration: d, ease: "sine.inOut" }, t);
    t += d;
  }
  t = Q.hero_blue + 0.7;
  while (t < D.DUR - 0.2) {
    const d = 0.18 + rnd() * 0.25;
    tl.to("#pm-gb", { opacity: 0.55 + rnd() * 0.35, duration: d, ease: "sine.inOut" }, t);
    t += d;
  }
}
tl.fromTo("#pm-players_red", { opacity: 1, x: 620 }, { x: 0, duration: 0.42, ease: "power3.in", immediateRender: false }, Q.players_red - 0.42);
tl.to("#pm-players_red", { x: -16, duration: 0.07, ease: "power2.out" }, Q.players_red);
tl.to("#pm-players_red", { x: 0, duration: 0.35, ease: "power2.out" }, Q.players_red + 0.07);
flash("#pm-flash-o", Q.players_red, 0.6, 0.6);
flash("#pm-flash", Q.players_red, 0.3, 0.3);

// ---------- build + gap
Q.zaps.forEach((t, i) => { flick("seam", 3, t, [[0, i % 3], [0.04, -1], [0.08, (i + 1) % 3], [0.13, -1], [0.17, (i + 2) % 3], [0.24, -1]]); flash("#pm-flash", t, 0.18 + i * 0.06, 0.25); });
tl.to("#pm-dim", { opacity: 0.25, duration: 1.2, ease: "power1.in" }, Q.wide + 0.4);
tl.to("#pm-dim", { opacity: 0.72, duration: 0.08, ease: "power2.out" }, Q.gap);
tl.set("#pm-dim", { opacity: 0 }, Q.vs);

// ---------- 18.0 VS
slam("#pm-vs", Q.vs, { scale: 4.2, rotation: -10 }, 0.22, "power4.in");
flash("#pm-flash", Q.vs, 1, 0.9);
flash("#pm-flash-b", Q.vs + 0.04, 0.7, 1.0);
flash("#pm-flash-o", Q.vs + 0.04, 0.7, 1.0);
ringAt("v1", Q.vs, 3.6, 0.8); ringAt("v2", Q.vs + 0.07, 3.0, 0.8); ringAt("v3", Q.vs + 0.14, 2.4, 0.8);
burst("vs", 1.4);
haloHit("vs", Q.vs, 1, 0.45, 1.4);
flick("vs", 4, Q.vs + 0.02, [[0, 0], [0.05, 1], [0.1, 2], [0.15, 3], [0.2, -1], [0.3, 1], [0.36, -1], [0.5, 3], [0.55, -1]], true);
flick("seam", 3, Q.vs + 0.02, [[0, 0], [0.06, 1], [0.12, -1], [0.2, 2], [0.3, -1], [0.62, 0], [0.68, -1]]);
sweepAt("vs", Q.vs + 0.55, 0.6);
tl.fromTo("#pm-players_blue", { x: -26 }, { x: 0, duration: 0.6, ease: "power2.out", immediateRender: false }, Q.vs);
tl.fromTo("#pm-players_red", { x: 26 }, { x: 0, duration: 0.6, ease: "power2.out", immediateRender: false }, Q.vs);
for (let t = Q.vs + 1.0; t < Q.banner - 0.3; t += 0.5)
  tl.fromTo("#pm-vs-halo", { opacity: 0.8 }, { opacity: 0.4, duration: 0.45, ease: "power2.out", immediateRender: false }, t);
flick("seam", 3, Q.vs + 1.25, [[0, 2], [0.05, -1], [0.09, 1], [0.14, -1]]);

// ---------- 20.0 MALAM NI banner
tl.fromTo("#pm-banner", { opacity: 1, x: -160, skewX: -14, clipPath: "inset(0% 100% 0% 0%)" },
  { x: 0, skewX: 0, clipPath: "inset(0% 0% 0% 0%)", duration: 0.32, ease: "power3.in", immediateRender: false }, Q.banner - 0.32);
haloHit("banner", Q.banner, 0.9, 0.2, 1.0);
flash("#pm-flash", Q.banner, 0.5, 0.5);
flash("#pm-flash-b", Q.banner + 0.03, 0.4, 0.6); flash("#pm-flash-o", Q.banner + 0.03, 0.4, 0.6);
ringAt("ban", Q.banner, 2.2, 0.7);
sweepAt("ban", Q.banner + 0.5, 0.8);
// ---------- 21.0 JAM
tl.fromTo("#pm-jam", { opacity: 0, scaleX: 0.05 }, { opacity: 1, scaleX: 1, duration: 0.35, ease: "power3.out", immediateRender: false }, Q.jam - 0.1);
sweepAt("jam", Q.jam + 0.5, 0.7);
// ---------- 22.0 tagline
tl.fromTo("#pm-tag_bottom", { opacity: 1, clipPath: "inset(0% 50% 0% 50%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.55, ease: "power2.out", immediateRender: false }, Q.tag_bottom - 0.1);
// ---------- lanes
Q.lanes.forEach((t, i) => {
  tl.fromTo("#pm-lane" + i, { opacity: 0, scale: 0, y: 24 }, { opacity: 1, scale: 1, y: 0, duration: 0.3, ease: "back.out(2.6)", immediateRender: false }, t - 0.06);
  haloHit("lane" + i, t, 1, 0.25, 0.7);
  ringAt("l" + i, t, 1.8, 0.5);
});
tl.fromTo("#pm-footer", { opacity: 1, clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.7, ease: "power2.out", immediateRender: false }, Q.footer - 0.1);

// ---------- 28.0 final lockup on the original poster
tl.fromTo("#pm-poster", { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "none", immediateRender: false }, Q.final - 0.1);
flash("#pm-flash", Q.final, 0.95, 0.9);
flash("#pm-flash-b", Q.final + 0.04, 0.5, 1.0); flash("#pm-flash-o", Q.final + 0.04, 0.5, 1.0);
ringAt("fin", Q.final, 2.2, 0.9);
flick("strike", 3, Q.final, [[0, 1], [0.05, -1], [0.1, 2], [0.18, -1]]);
sweepAt("fr", Q.final + 0.45, 0.7); sweepAt("mt", Q.final + 0.6, 0.7);
sweepAt("mlbb", Q.final + 0.9, 0.6); sweepAt("lb", Q.final + 1.0, 0.6); sweepAt("lr", Q.final + 1.0, 0.6);
// glow pulses on every beat over the finished poster
["friendly", "match", "vs", "logo_blue", "logo_red", "banner"].forEach((n, k) => {
  tl.set("#pm-" + n + "-halo", { opacity: 0 }, Q.final - 0.1);
  for (let t = Q.final + 0.5; t < D.DUR - 0.3; t += 0.5)
    tl.fromTo("#pm-" + n + "-halo", { opacity: 0.38 }, { opacity: 0.08, duration: 0.45, ease: "power2.out", immediateRender: false }, t);
});

// ---------- rim light: breathe in the intro, pulse on every beat once the drop hits
tl.fromTo(".rim", { opacity: 0.1 }, { opacity: 0.4, duration: 5.9, ease: "sine.in", immediateRender: false }, 0.1);
for (let t = Q.match; t < D.DUR - 0.3; t += 0.5) {
  if (t >= Q.gap && t < Q.vs) continue;
  const strong = Math.abs((t - Q.match) % 2) < 0.01;
  tl.fromTo(".rim", { opacity: strong ? 1 : 0.75 }, { opacity: 0.35, duration: 0.45, ease: "power2.out", immediateRender: false }, t);
}

// ---------- embers (screen space, all seeded)
for (const e of D.EMB) {
  const reps = Math.ceil((D.DUR - e.off) / e.d);
  tl.fromTo("#" + e.id, { y: 0, x: 0 }, { y: -e.dist, x: e.drift, duration: e.d, ease: "none", repeat: reps - 1, immediateRender: false }, e.off);
  tl.fromTo("#" + e.id, { opacity: 0 }, { opacity: 0.95, duration: e.d / 2, ease: "sine.inOut", yoyo: true, repeat: reps * 2 - 1, immediateRender: false }, e.off);
}
tl.fromTo("#pm-embers", { opacity: 0.35 }, { opacity: 1, duration: 1.5, ease: "power2.out", immediateRender: false }, Q.match - 1.5);

tl.set({}, {}, D.DUR);
window.__timelines["poster"] = tl;
})();
`;

const scene = `<template>
<style>${style}</style>
${markup}
<script>${script}</script>
</template>
`;
fs.mkdirSync("compositions", { recursive: true });
fs.writeFileSync("compositions/poster.html", scene);

const index = `<!doctype html>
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
`;
fs.writeFileSync("index.html", index);
console.log("built compositions/poster.html", (scene.length / 1024).toFixed(0) + " KB", "letters", letterCx.length);
