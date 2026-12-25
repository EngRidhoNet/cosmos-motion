// Renders a composition in parallel segments and joins them losslessly.
//   node scripts/render-film.mjs <composition> <out.mp4> [--segments=3] [--crf=20]
// The picture is split by frame range; the soundtrack is rendered once, whole,
// so there are no audio seams at the joins.
// --sound-only keeps the picture of an existing <out.mp4> and renews its sound.
import { createRequire } from "node:module";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const require = createRequire(path.resolve("package.json"));
const { bundle } = require("@remotion/bundler");
const { renderMedia, selectComposition } = require("@remotion/renderer");

const args = process.argv.slice(2);
const [id, out] = args.filter((a) => !a.startsWith("--"));
const flag = (name, fallback) => Number(args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1] ?? fallback);
if (!id || !out) {
  console.error("usage: render-film.mjs <composition> <out.mp4> [--segments=3] [--crf=20]");
  process.exit(1);
}
const segments = flag("segments", 3);
const crf = flag("crf", 20);
const concurrency = Math.max(1, Math.floor((os.cpus().length - 1) / segments));
const chromiumOptions = { gl: "angle" };
const packages = ["cinema", "core", "characters", "geo-space", "scenes"];
const alias = Object.fromEntries(packages.map((p) => [`@cosmos-motion/${p}`, path.resolve(`packages/${p}/index.ts`)]));

const run = (cmd, argv) =>
  new Promise((resolve, reject) => {
    const child = spawn(cmd, argv, { stdio: ["ignore", "inherit", "inherit"] });
    child.on("error", reject);
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exited with ${code}`))));
  });

const started = Date.now();
const serveUrl = await bundle({
  entryPoint: path.resolve("src/index.ts"),
  webpackOverride: (c) => ({ ...c, resolve: { ...c.resolve, alias: { ...(c.resolve?.alias ?? {}), ...alias } } }),
});
const composition = await selectComposition({ serveUrl, id, chromiumOptions });
const total = composition.durationInFrames;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cosmos-film-"));
const progress = new Array(segments).fill(0);
let shown = -1;
const report = () => {
  const pct = Math.floor((progress.reduce((a, b) => a + b, 0) / segments) * 10) * 10;
  if (pct > shown) console.log(`${id}: ${(shown = pct)}%`);
};

const bounds = Array.from({ length: segments + 1 }, (_, i) => Math.round((i * total) / segments));
const parts = Array.from({ length: segments }, (_, i) => path.join(tmp, `part-${i}.mp4`));
const sound = path.join(tmp, "sound.wav");
const renderSound = async () => {
  const inputProps = { soundOnly: true };
  const quiet = await selectComposition({ serveUrl, id, chromiumOptions, inputProps });
  return renderMedia({ serveUrl, composition: quiet, inputProps, outputLocation: sound, codec: "wav", concurrency: 2, chromiumOptions });
};

if (args.includes("--sound-only")) {
  const { stdout } = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", out], { encoding: "utf8" });
  if (parseInt(stdout, 10) !== total) {
    console.error(`${out} has ${parseInt(stdout, 10)} frames but ${id} now has ${total}: the film changed, render it again`);
    process.exit(1);
  }
  await renderSound();
  const fresh = path.join(tmp, "film.mp4");
  await run("ffmpeg", ["-v", "error", "-y", "-i", out, "-i", sound, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", fresh]);
  fs.copyFileSync(fresh, out);
  fs.rmSync(tmp, { recursive: true });
  console.log(`${out}: new sound in ${Math.round((Date.now() - started) / 1000)}s`);
  process.exit(0);
}
await Promise.all([
  ...parts.map((outputLocation, i) =>
    renderMedia({
      serveUrl, composition, outputLocation, codec: "h264", crf, muted: true, concurrency, chromiumOptions,
      imageFormat: "jpeg", jpegQuality: 96, pixelFormat: "yuv420p", colorSpace: "bt709", x264Preset: "medium",
      frameRange: [bounds[i], bounds[i + 1] - 1],
      // Every frame gets the same quality: by default x264 spends far more on
      // some than on others, and dark, grainy shots visibly pulse.
      ffmpegOverride: ({ args: a }) =>
        !a.includes("libx264")
          ? a
          : [...a.slice(0, -1), "-x264-params", "keyint=600:min-keyint=60:bframes=0:ipratio=1.0:mbtree=0:aq-mode=3", a[a.length - 1]],
      onProgress: ({ progress: p }) => { progress[i] = p; report(); },
    }),
  ),
  renderSound(),
]);

const list = path.join(tmp, "parts.txt");
fs.writeFileSync(list, parts.map((p) => `file '${p}'`).join("\n"));
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
await run("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-i", sound, "-map", "0:v", "-map", "1:a",
  "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", out]);
fs.rmSync(tmp, { recursive: true });
console.log(`${out}: ${total} frames in ${Math.round((Date.now() - started) / 1000)}s`);
process.exit(0);
