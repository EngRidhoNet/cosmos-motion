<div align="center">

<img src="./docs/cover.png" alt="CosmosMotion Cover Banner" width="100%" />

<br /><br />

# CosmosMotion

**Open-Source Science Documentary Video Engine inspired by *Cosmos: A Spacetime Odyssey***

[![npm version](https://img.shields.io/npm/v/cosmos-motion.svg?style=for-the-badge&color=FFD60A)](https://www.npmjs.com/package/cosmos-motion)
[![License: MIT](https://img.shields.io/badge/License-MIT-FFD60A.svg?style=for-the-badge)](./LICENSE)
[![Remotion](https://img.shields.io/badge/Remotion-4.x-0B84F3.svg?style=for-the-badge)](https://www.remotion.dev/)
[![WebGL2](https://img.shields.io/badge/WebGL2-GLSL-990000.svg?style=for-the-badge)](https://www.khronos.org/webgl/)
[![D3-Geo](https://img.shields.io/badge/D3--Geo-Natural%20Earth-F9A03C.svg?style=for-the-badge)](https://d3js.org/)
[![OpenStreetMap](https://img.shields.io/badge/Maps-OpenStreetMap-7EBC6F.svg?style=for-the-badge)](https://www.openstreetmap.org/)
[![Python CLI](https://img.shields.io/badge/CLI-Python%203-3776AB.svg?style=for-the-badge)](./cli/cosmos.py)

*Code-first documentary framework for vertical and widescreen film, combining **shader-lit cinematic shots**, **3D NASA Blue Marble Earth**, **real cartography**, **consistent 2D graphic-novel historical characters**, **Treemation-style karaoke subtitles**, and **verifiable per-scene source attributions**.*

[Quick Start](#-quick-start) • [npm Package](https://www.npmjs.com/package/cosmos-motion) • [Make a Film](#%EF%B8%8F-make-a-film-about-anything) • [Film](#-flagship-film-benih-bintang--seeds-of-stars) • [Architecture](#-architecture) • [CLI Reference](#-python-cli-reference) • [AI Agent Skill](#-ai-agent-skill-integration) • [License](#-license--third-party-attributions)

</div>

---

## ✨ Why CosmosMotion?

Most AI-generated history/science videos suffer from **"AI slop"**: shifting character faces, hallucinated world maps, flat vector shapes, and zero source citations. **CosmosMotion** solves this by treating documentary filmmaking as reproducible code:

- 🌌 **Cinematic Shots (`@cosmos-motion/cinema`):** Twenty-one scenes, from nebula, black hole and orbital sunrise to ocean, city, living cells and DNA, plus your own photos and footage in the same grade. All motion is a continuous function of seconds, so it is equally smooth at 24, 30 or 60 fps.
- 🌍 **Real 3D Earth & Space (`@cosmos-motion/geo-space`):** WebGL2 globe using **NASA Blue Marble** textures, drifting clouds with shadows, single-scattering atmosphere, ocean glint, and exact `(lat, lon)` pins.
- 🗺️ **Real Geographic Maps (`NaturalEarthMap` & `SlippyTileMap`):** Exact coastlines via `d3-geo` + `world-atlas 110m`, animated geodesic routes, and stitched **OpenStreetMap** / **Esri World Imagery** satellite tiles.
- 🎨 **Consistent 2D Graphic-Novel Characters (`@cosmos-motion/characters`):** JSON-driven `<HistoricalActor />` rig with `Front`, `3/4`, and `Profile` views, audio-reactive viseme lip-sync, secondary motion (breathing, scarf sway, sub-zero breath vapor), and an automatic **Character Reference Sheet** PNG exporter.
- 🎥 **Cinematic Camera & Atmosphere (`@cosmos-motion/core`):** Bezier-eased `CinemaCam` (`dollyIn`, `craneUp`, `pushDiag`, `trackRight`) with handheld micro-sway, `PhotoPlate` archival grading, `LightShafts`, `Dust`, `Boil`, and `FilmLook`.
- 💬 **Treemation-Style Subtitles:** Bold `Poppins 900` word-by-word karaoke subtitles with a gliding highlight (`<TreemationSubtitle />`), or quiet serif narration (`<Narration />`).
- 📚 **Mandatory Source Transparency (`cli/verify_sources.py`):** Every scene in `storyboard.json` must link to `sources.json`, automatically rendering per-scene `<SourceBadge />` attributions and an end-of-video `<ReferenceEndCard />`.

---

## 🎞️ Make a Film About Anything

One JSON file in `films/` is one film. You pick scenes and write sentences. Timing, dissolves, titles, source lines, credits and an original score follow by themselves.

```bash
npm run film -- new deep-sea --title="Laut Dalam"   # creates films/deep-sea.json
npm run film -- preview deep-sea                    # one still per scene, in seconds
npm run film -- make deep-sea                       # check, compose music, render the MP4
npm run film -- make deep-sea --wide                # the same film in 16:9
npm run film -- sound deep-sea                      # changed only the music or its timing? no re-render
```

```json
{
  "title": ["WHERE LIGHT", "ENDS"],
  "tagline": "For everyone who ever trusted an idea before they could see it.",
  "language": "en",
  "scenes": [
    { "scene": "sun", "say": ["Every star is a balance", "between fire pushing out and gravity pulling in."] },
    { "scene": "blackhole", "title": true, "say": "Sometimes, gravity wins." },
    { "scene": "galaxy", "show": { "number": { "value": 55, "suffix": " million", "caption": "light-years to the heart of galaxy M87" } }, "sources": ["nsf"] },
    { "scene": "photo", "options": { "src": "my/telescope.jpg", "focus": [0.6, 0.4] }, "say": "Your own pictures get the same grade." }
  ],
  "sources": [{ "id": "nsf", "title": "U.S. National Science Foundation", "detail": "Astronomers capture first image of a black hole (2019)" }]
}
```

<div align="center">
  <img src="./docs/scenes.png" alt="Scenes from the catalogue: space, planets, ocean, mountains, city, cells, DNA and more" width="100%" />
</div>

| You need | Write |
| :--- | :--- |
| Space and physics | `nebula` `galaxy` `stars` `sun` `planet` `blackhole` `sunrise` |
| Places and journeys | `globe` `ocean` `mountains` `city` `wheat` `siege` |
| Life and technology | `cells` `dna` `sprout` `network` |
| People and memory | `vault` `stargazers` |
| **Any other subject** | `photo` and `clip`: your own pictures and footage, from `public/` |
| Something on top of a scene | `"show"`: a `number`, `quote`, `years` timeline or place `label` |
| A narrator | `"voice": "voice/01.mp3"` on a scene; subtitles, timing and music volume adapt |
| Another colour or hour | `"look"`: ember, ice, emerald, violet, gold; `"time"`: dawn, day, dusk, night, storm |
| Your own song | `"music": { "src": "music/song.mp3", "peak": 65 }`: the song is cut to the film and second 65, where it opens up, lands on the title |
| Another feeling in the generated music | `"mood"`: wonder, tender, travel, tension, hope, epic |

`npm run film -- scenes` prints every scene with its options. Mistakes are reported in plain words before anything renders. Examples to copy: [`black-holes`](./films/black-holes.json) (science, English), [`pelaut-bintang`](./films/pelaut-bintang.json) (history, Indonesian) and [`scene-catalogue`](./films/scene-catalogue.json). Making films needs a clone of this repository, plus `ffmpeg` and Python with `numpy`.

---

## 🎬 Flagship Film: *Benih Bintang* / *Seeds of Stars*

<div align="center">
  <img src="./docs/showcase.png" alt="Stills from Seeds of Stars: nebula, orbital sunrise, wheat field, expedition globe, siege of Leningrad, seed vault, germination, Milky Way" width="100%" />
</div>

A 110-second film at 60 fps, directed by hand rather than from a script file: from the ashes of old stars to the scientists of Leningrad who starved rather than eat the seeds they were protecting. Every frame and every note is generated from this repository; the only photographic input is NASA's Blue Marble.

| Composition | Format | Language |
| :--- | :--- | :--- |
| `SeedsOfStars` | 1080×1920 | Indonesian |
| `SeedsOfStarsEN` | 1080×1920 | English |
| `SeedsOfStarsWide` | 1920×1080 | Indonesian |
| `SeedsOfStarsWideEN` | 1920×1080 | English |

```bash
npm run render:film        # out/seeds-of-stars.mp4
npm run render:film:en     # out/seeds-of-stars-en.mp4
npm run score              # re-synthesise the soundtrack (Python + numpy)
```

Script, timing and sources live in one file: [`src/film/script.ts`](./src/film/script.ts). `DemoDocumentary` remains as a 15-second tour of the graphic-novel components.

### Build your own shots

```tsx
import { ShaderCanvas, track, useSeconds } from "cosmos-motion";

const Dawn = () => {
  const t = useSeconds();
  return (
    <ShaderCanvas
      shader={`
        uniform float uSun;
        vec3 shade(vec2 frag) {
          vec2 uv = toUv(frag);
          return vec3(1., .55, .2) * exp(-3. * length(uv - vec2(0., uSun))) + starfield(uv, 1.);
        }`}
      uniforms={{ uSun: track(t, [[0, -0.4], [6, 0.1]]) }}
    />
  );
};
```

`ShaderCanvas` adds shared noise, stars, filmic tone mapping, grain and dithering. Pass `painters` to draw silhouettes in Canvas2D and light them inside the same shader.

---

## 🏗️ Architecture & 2-Stage Workflow

```mermaid
flowchart LR
  U["1. Topic / Script"] --> S1["Stage 1: Fact-Check & Storyboard"]
  S1 --> DB["sources.json + storyboard.json + characters.json"]
  DB --> CS["Export Character Reference Sheet PNG"]
  U2["2. Narration MP3"] --> AL["Stage 2: Whisper / Syllable Align + Visemes"]
  AL --> FT["Auto-Fetch OSM / Esri / Wikimedia Assets"]
  FT --> RN["Remotion Render (WebGL + H.264)"]
  RN --> OUT["9:16 or 16:9 MP4 + Verified Citations"]
```

### Repository Structure

```text
cosmos-motion/
├── cli/                        # Python CLI (init, fetch, align, verify, render)
├── docs/                       # README cover banner & visual showcase
├── packages/
│   ├── cinema/                 # ShaderCanvas, motion curves, scene catalogue, film-script engine, typography
│   ├── core/                   # CinemaCam, TreemationSubtitle, SourceAttribution, DocumentaryLayout
│   ├── characters/             # CharacterSchema, HistoricalActor rig, CharacterReferenceSheet
│   ├── geo-space/              # RealEarth3D (NASA Blue Marble), NaturalEarthMap, SlippyTileMap
│   └── scenes/                 # SplitConfrontation, ArchivalDossier, MacroApparatusECU, DataTimelineShot
├── public/assets/earth/        # NASA Blue Marble surface, cloud, & specular textures
├── skills/cosmos-motion/       # Agent Skill (SKILL.md + JSON schema reference)
├── films/                      # Your films: one JSON script each
├── scripts/                    # film command, parallel renderer, still QA, synthesised orchestra
├── src/                        # Remotion entrypoint, src/film (Seeds of Stars), DemoDocumentary
└── templates/                  # Starter templates (seeds-of-stars, nikolai-vavilov, michael-faraday)
```

---

## 🚀 Quick Start

### 1. Install via npm / npx (or Clone Repository)
```bash
# Run directly with npx
npx cosmos-motion init my-science-story --title "Marie Curie & Radium"
npx cosmos-motion verify my-science-story

# Or install as a library in your Remotion project
npm install cosmos-motion
```

Or clone the full repository with demo templates:
```bash
git clone https://github.com/EngRidhoNet/cosmos-motion.git
cd cosmos-motion
npm install
```

### 2. Verify TypeScript & Documentary Templates
```bash
npm run typecheck
python3 cli/cosmos.py verify templates/nikolai-vavilov
python3 cli/cosmos.py verify templates/michael-faraday
```

### 3. Preview in Remotion Studio or Render Demo
```bash
# Open interactive Remotion Studio
npm run dev

# Render the Character Reference Sheet PNG
npm run render:charsheet

# Render the flagship film
npm run render:film

# Render the 15-second component demo
npm run render:demo
```

---

## 🛠️ Python CLI Reference

| Command | Description | Example |
| :--- | :--- | :--- |
| `film` | Make any film from `films/<name>.json` (`scenes`, `new`, `check`, `preview`, `score`, `sound`, `make`) | `python3 cli/cosmos.py film make black-holes` |
| `init` | Scaffold a new documentary project (`project.json`, `storyboard.json`, `characters.json`, `sources.json`) | `python3 cli/cosmos.py init marie-curie --title "Marie Curie"` |
| `verify` | Block rendering if any act in `storyboard.json` lacks a valid citation in `sources.json` | `python3 cli/cosmos.py verify templates/nikolai-vavilov` |
| `fetch` | Download & stitch OpenStreetMap/Esri tiles + Wikimedia Commons archival photos | `python3 cli/cosmos.py fetch my-project` |
| `align` | Generate word-level `TreemationSubtitle` timestamps & `A/E/I/O/U` lip-sync visemes | `python3 cli/cosmos.py align voice.mp3 --script script.txt --out captions.json` |
| `render` | Render any composition to H.264 MP4 in parallel segments | `python3 cli/cosmos.py render SeedsOfStars --out out/film.mp4` |

---

## 🤖 AI Agent Skill Integration

CosmosMotion ships with a ready-to-use **Agent Skill** at [`skills/cosmos-motion/SKILL.md`](./skills/cosmos-motion/SKILL.md) compatible with **Antigravity**, **Claude Code**, and **Cursor**:
Ask for *"a CosmosMotion film about coral reefs"* and the agent researches it, writes `films/coral-reefs.json`, previews and renders it. For character-driven videos with karaoke subtitles:
1. **Stage 1:** Give the agent a topic → it fact-checks claims, populates `sources.json` & `storyboard.json`, runs `cosmos verify`, and outputs your voiceover script.
2. **Stage 2:** Provide the narration `.mp3` → it runs `cosmos align`, fetches real maps/archival photos, verifies the Character Reference Sheet, and renders the final MP4.

---

## 📄 License & Third-Party Attributions

- **CosmosMotion Source Code:** Released under the [**MIT License**](./LICENSE).
- **Third-Party Data & Runtime Licenses:**
  - **OpenStreetMap:** Map data `© OpenStreetMap contributors` ([ODbL](https://www.openstreetmap.org/copyright)).
  - **NASA Visible Earth & Natural Earth:** Public Domain imagery & vector cartography.
  - **Wikimedia Commons:** Archival photographs retain their respective Public Domain / CC BY-SA attributions recorded in `sources.json`.
  - **Remotion:** Subject to the [Remotion License](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md) (free for individuals, education, and small teams).
