// Render wallpaper stills (PNG) and seamless live loops (MP4) at 3840x2160.
//   node render.mjs still <lock|home> <t> <out.png> [scale]
//   node render.mjs live  <lock|home> <out.mp4> [fps=60] [workers=3]
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = pathToFileURL(join(HERE, "index.html")).href;
const [mode, scene, ...rest] = process.argv.slice(2);

async function openPage(browser, scale) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: scale });
  await page.goto(`${PAGE}?scene=${scene}`);
  await page.evaluate(() => window.ready);
  return page;
}
const shot = (page, t) => page.evaluate(t => window.renderAt(t), t).then(() => page.screenshot({ type: "png" }));

function run(cmd, args, input) {
  return new Promise((ok, bad) => {
    const p = spawn(cmd, args, { stdio: [input ? "pipe" : "ignore", "ignore", "inherit"] });
    p.on("exit", c => (c === 0 ? ok() : bad(new Error(`${cmd} exited ${c}`))));
    if (input) input(p.stdin);
  });
}

const browser = await chromium.launch({ args: ["--force-color-profile=srgb", "--disable-lcd-text"] });
if (mode === "still") {
  const [t, out, scale = "2"] = rest;
  const page = await openPage(browser, Number(scale));
  mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(out, await shot(page, Number(t)));
  console.log("wrote", out);
} else if (mode === "live") {
  const [out, fpsS = "60", wS = "3"] = rest;
  const fps = Number(fpsS), workers = Number(wS);
  const probe = await openPage(browser, 1);
  const T = await probe.evaluate(() => window.T); await probe.close();
  const N = Math.round(T * fps);
  const tmp = resolve(out + ".parts"); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
  const t0 = Date.now(); let done = 0;
  // each worker renders a contiguous frame range into its own lossless-ish intermediate
  const chunk = Math.ceil(N / workers);
  await Promise.all(Array.from({ length: workers }, async (_, w) => {
    const a = w * chunk, b = Math.min(N, a + chunk); if (a >= b) return;
    const page = await openPage(browser, 2);
    await run("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "png", "-i", "-",
      "-c:v", "libx264", "-preset", "veryfast", "-qp", "0", "-pix_fmt", "yuv444p", join(tmp, `p${w}.mkv`)], async stdin => {
      for (let i = a; i < b; i++) {
        const buf = await shot(page, i / fps);
        if (!stdin.write(buf)) await new Promise(r => stdin.once("drain", r));
        if (++done % 30 === 0) {
          const el = (Date.now() - t0) / 1000;
          console.log(`${done}/${N} frames  ${(done / el).toFixed(2)} fps  eta ${((N - done) / (done / el) / 60).toFixed(1)} min`);
        }
      }
      stdin.end();
    });
    await page.close();
  }));
  const list = join(tmp, "list.txt");
  writeFileSync(list, Array.from({ length: workers }, (_, w) => `file 'p${w}.mkv'`).join("\n"));
  // final: H.264 High 4:2:0, BT.709, 3840x2160, faststart (plays natively on iPad / Photos)
  await run("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list,
    "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-profile:v", "high", "-level:v", "5.2",
    "-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
    "-r", String(fps), "-g", String(fps), "-movflags", "+faststart", "-tag:v", "avc1", out]);
  rmSync(tmp, { recursive: true, force: true });
  console.log(`wrote ${out}  (${N} frames, ${((Date.now() - t0) / 60000).toFixed(1)} min)`);
}
await browser.close();
