// Fast visual QA: bundle once, then render many stills in parallel.
//   node scripts/stills.mjs <outDir> <scale> <comp>@<sec,sec,...> [...]
// Set ENTRY to use a different Remotion entry point.
import path from "node:path";
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(path.resolve("package.json"));
const { bundle } = require("@remotion/bundler");
const { getCompositions, openBrowser, renderStill } = require("@remotion/renderer");

const [outDir, scaleArg, ...specs] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const alias = Object.fromEntries(
  ["core", "characters", "geo-space", "scenes", "cinema"].map((p) => [
    `@cosmos-motion/${p}`,
    path.resolve(`packages/${p}/index.ts`),
  ]),
);
const serveUrl = await bundle({
  entryPoint: path.resolve(process.env.ENTRY ?? "src/index.ts"),
  webpackOverride: (c) => ({ ...c, resolve: { ...c.resolve, alias: { ...(c.resolve?.alias ?? {}), ...alias } } }),
});
const chromiumOptions = { gl: "angle" };
const browser = await openBrowser("chrome", { chromiumOptions });
const comps = await getCompositions(serveUrl, { puppeteerInstance: browser, chromiumOptions });
const jobs = specs.flatMap((spec) => {
  const [id, times] = spec.split("@");
  const composition = comps.find((c) => c.id === id);
  if (!composition) throw new Error(`Unknown composition ${id}`);
  return times.split(",").map((s) => ({ composition, s: Number(s) }));
});
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { composition, s } = job;
      const frame = Math.min(composition.durationInFrames - 1, Math.round(s * composition.fps));
      await renderStill({
        serveUrl, composition, frame, scale: Number(scaleArg), chromiumOptions, puppeteerInstance: browser,
        onBrowserLog: (l) => (l.type === "error" || process.env.VERBOSE) && !l.text.includes("404") && console.log(`[${composition.id}] ${l.text}`),
        imageFormat: "png", output: path.join(outDir, `${composition.id}_${s.toFixed(1).padStart(6, "0")}.png`),
      });
    }
  }),
);
await browser.close({ silent: true });
process.exit(0);
