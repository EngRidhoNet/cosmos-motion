// One command for every film in films/.
//   npm run film -- scenes                 list what a script can use
//   npm run film -- new <name> [--title="..."] [--language=id|en]
//   npm run film -- check <name>           find mistakes, show the timing
//   npm run film -- preview <name>         one still per scene, in seconds
//   npm run film -- score <name>           compose the music, or fit your own song
//   npm run film -- sound <name> [--wide]  new soundtrack for a film already rendered
//   npm run film -- make <name> [--wide]   check, compose, render the MP4
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const require = createRequire(path.resolve("package.json"));

const [command, name, ...rest] = process.argv.slice(2);
const flag = (key) => rest.find((a) => a.startsWith(`--${key}=`))?.slice(key.length + 3);
const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const run = (cmd, args, env = {}) => {
  const { status, error } = spawnSync(cmd, args, { stdio: "inherit", env: { ...process.env, ...env } });
  if (error) fail(`${cmd}: ${error.message}`);
  if (status) process.exit(status);
};

/** film.ts has no dependencies, so it runs here exactly as it does in the film. */
const loadEngine = () => {
  const ts = require("typescript");
  const dir = path.resolve("packages/cinema");
  const { outputText } = ts.transpileModule(fs.readFileSync(path.join(dir, "film.ts"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  const module = { exports: {} };
  new Function("exports", "module", "require", outputText)(module.exports, module, (id) => require(path.join(dir, id)));
  return module.exports;
};
const file = (id) => path.resolve("films", `${id}.json`);

const load = () => {
  if (!name) fail("Which film? Available: " + fs.readdirSync("films").filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).join(", "));
  if (!fs.existsSync(file(name))) fail(`No such film: films/${name}.json`);
  let film;
  try {
    film = JSON.parse(fs.readFileSync(file(name), "utf8"));
  } catch (err) {
    fail(`films/${name}.json is not valid JSON: ${err.message}`);
  }
  const { checkFilm, uncitedFigures, buildTimeline, ownSong } = loadEngine();
  const problems = checkFilm(film);
  const files = film.scenes?.flatMap((s) => [s.voice, s.options?.src]) ?? [];
  for (const f of files) {
    if (typeof f === "string" && !/^https?:/.test(f) && !fs.existsSync(path.join("public", f))) problems.push(`file not found: public/${f}`);
  }
  if (problems.length) fail(`films/${name}.json:\n- ${problems.join("\n- ")}`);
  const seconds = (src) => {
    const target = /^https?:/.test(src) ? src : path.join("public", src);
    return Number(spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", target], { encoding: "utf8" }).stdout);
  };
  const voiceSeconds = {};
  for (const { voice } of film.scenes) if (voice) voiceSeconds[voice] = seconds(voice);
  const line = buildTimeline(film, voiceSeconds);
  const warnings = uncitedFigures(film);
  // Songs are often not ours to share, so a copy of the project may lack them.
  let song = ownSong(film);
  if (song && !/^https?:/.test(song.src) && !fs.existsSync(path.join("public", song.src))) {
    warnings.push(`song not found: public/${song.src}. The generated score plays instead`);
    song = null;
  }
  line.scenes.forEach((s, i) => {
    if (s.scene !== "clip") return;
    const left = seconds(s.options.src) - (s.options.startAt ?? 0);
    if (left < s.duration) warnings.push(`scene ${i + 1} (clip) lasts ${s.duration.toFixed(1)}s but the footage only ${left.toFixed(1)}s: it will hold on its last frame`);
  });
  return { film, line, warnings, song };
};

const check = () => {
  const { film, line, warnings } = load();
  line.scenes.forEach((s, i) => console.log(`${s.from.toFixed(1).padStart(6)}s  ${String(i + 1).padStart(2)}. ${s.scene.padEnd(11)} ${s.duration.toFixed(1).padStart(5)}s  ${s.mood}`));
  console.log(`PASS  films/${name}.json: ${line.scenes.length} scenes, ${line.seconds}s, ${film.sources?.length ?? 0} sources`);
  for (const w of warnings) console.log(`NOTE  ${w}`);
  return line;
};

const score = () => {
  const { film, line, song } = load();
  if (film.music === false) return;
  const fitted = `public/audio/${name}.track.m4a`;
  if (song) {
    const src = /^https?:/.test(song.src) ? song.src : path.join("public", song.src);
    const landing = song.peak ? ["--peak", String(song.peak), "--at", String((line.opening ?? line.closing).from)] : [];
    fs.mkdirSync("public/audio", { recursive: true });
    return run("python3", ["scripts/fit_track.py", src, fitted, "--length", String(line.seconds), ...landing]);
  }
  fs.rmSync(fitted, { force: true });
  const cues = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cosmos-score-")), "cues.json");
  fs.writeFileSync(cues, JSON.stringify({ name, ...line }));
  run("python3", ["scripts/score_film.py", cues, `public/audio/${name}.m4a`]);
};

const commands = {
  scenes() {
    for (const [id, s] of Object.entries(require(path.resolve("packages/cinema/scenes.json")))) {
      const options = Object.entries(s.options).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(" | ") : v}`).join("; ");
      console.log(`${id.padEnd(11)} ${s.about}\n${" ".repeat(12)}for ${s.for}${options ? `\n${" ".repeat(12)}options  ${options}` : ""}`);
    }
    const { LOOK_NAMES, TIME_NAMES, MOOD_NAMES } = loadEngine();
    console.log(`\nlook   ${LOOK_NAMES.join(", ")}\ntime   ${TIME_NAMES.join(", ")}\nmood   ${MOOD_NAMES.join(", ")}`);
  },
  new() {
    if (!name || !/^[a-z0-9][a-z0-9-]*$/.test(name)) fail("Use a short name with lowercase letters, digits and dashes, e.g. deep-sea");
    if (fs.existsSync(file(name))) fail(`films/${name}.json already exists`);
    const id = flag("language") !== "en";
    const film = {
      title: (flag("title") ?? name.replace(/-/g, " ")).toUpperCase(),
      tagline: id ? "Satu kalimat yang tersisa setelah film selesai." : "The one sentence that stays after the film ends.",
      language: id ? "id" : "en",
      scenes: [
        { scene: "nebula", say: id ? ["Mulailah dengan pertanyaan,", "bukan dengan jawaban."] : ["Open with a question,", "not with an answer."] },
        { scene: "sunrise", title: true, say: id ? "Lalu bawa penonton ke tempat ceritanya." : "Then take us to where it happens." },
        { scene: "photo", options: { src: "assets/earth/nasa_blue_marble_2048.jpg", fit: "whole" }, say: id ? "Pakai gambar Anda sendiri di sini." : "Use your own pictures here." },
        { scene: "stars", show: { quote: { text: id ? "Beri ruang untuk satu gagasan besar." : "Leave room for one big idea." } } },
        { scene: "stargazers", say: id ? "Tutup dengan alasan mengapa ini penting bagi kita." : "Close on why it matters to us." },
      ],
      sources: [],
    };
    fs.mkdirSync("films", { recursive: true });
    fs.writeFileSync(file(name), JSON.stringify(film, null, 2) + "\n");
    console.log(`Created films/${name}.json\nNext: npm run film -- preview ${name}`);
  },
  check,
  score,
  preview() {
    const line = check();
    const id = rest.includes("--wide") ? `${name}-wide` : name;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cosmos-preview-"));
    const times = line.scenes.map((s, i) => {
      const words = line.narration.find((n) => n.from >= s.from && n.from < s.from + s.duration);
      const at = s.show ? s.showFrom + 3.4 : words ? words.from + 1.8 : s.from + s.duration * 0.6;
      return (i === line.scenes.length - 1 ? at : Math.min(at, s.from + s.duration - 1.5)).toFixed(1);
    });
    if (line.opening) times.push((line.opening.from + 4).toFixed(1));
    times.push((line.closing.from + 4).toFixed(1));
    if (line.credits) times.push((line.credits.to - 1.6).toFixed(1));
    run("node", ["scripts/stills.mjs", dir, "0.35", `${id}@${times.join(",")}`]);
    const columns = Math.min(rest.includes("--wide") ? 4 : 8, times.length);
    const out = `out/${id}-preview.png`;
    fs.mkdirSync("out", { recursive: true });
    run("ffmpeg", ["-v", "error", "-y", "-pattern_type", "glob", "-i", path.join(dir, "*.png"), "-vf", `tile=${columns}x${Math.ceil(times.length / columns)}:padding=6`, "-frames:v", "1", out]);
    console.log(out);
  },
  sound() {
    const id = rest.includes("--wide") ? `${name}-wide` : name;
    const out = flag("out") ?? `out/${id}.mp4`;
    if (!fs.existsSync(out)) fail(`${out} does not exist yet. Render it first: npm run film -- make ${name}`);
    check();
    score();
    run("node", ["scripts/render-film.mjs", id, out, "--sound-only"]);
  },
  make() {
    check();
    score();
    const id = rest.includes("--wide") ? `${name}-wide` : name;
    run("node", ["scripts/render-film.mjs", id, flag("out") ?? `out/${id}.mp4`]);
  },
};
if (!commands[command]) fail(fs.readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(0, 8).map((l) => l.replace(/^\/\/ ?/, "")).join("\n"));
commands[command]();
