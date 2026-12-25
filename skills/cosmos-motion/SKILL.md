---
name: cosmos-motion
description: Create cinematic films about any subject (science, history, nature, technology, people, places, organisations) in the style of Cosmos: A Spacetime Odyssey, vertical 9:16 or widescreen 16:9, from one JSON script. Uses Remotion, WebGL2 cinematic shots, 3D NASA Blue Marble Earth, Natural Earth / OpenStreetMap real geographic maps, consistent 2D graphic-novel historical characters, Treemation-style karaoke subtitles, and verified source attributions.
---

# CosmosMotion Skill

## Default: a cinematic film about any subject
One file, `films/<name>.json`, is one film. Use this unless the user asks for the graphic-novel characters or karaoke subtitles.

1. **Research.** Check every date, figure, name and coordinate. Keep the source of each. Where sources disagree, leave the figure out or say "around".
2. **See the palette:** `npm run film -- scenes`.
3. **Write the script:** `npm run film -- new <name> --title="..."`, then edit the JSON. Format: `references/schema-reference.md`.
4. **Check and look:** `npm run film -- preview <name>` writes `out/<name>-preview.png`. Open it and look at every scene. Fix, repeat.
5. **Render:** `npm run film -- make <name>` (`--wide` for 16:9). Then `python3 scripts/check_motion.py out/<name>.mp4`.

### The user's own song
Copy it to `public/music/`, find the second where it opens up (measure loudness per second with ffmpeg), and set `"music": { "src": "music/song.mp3", "peak": <second> }`. For a film that is already rendered, `npm run film -- sound <name>` replaces only the sound. Audio files are git-ignored; ask about the licence before the film is published.

### Writing that suits the form
- 6 to 9 scenes, 60 to 110 seconds. One idea per scene, one or two short sentences of at most 60 characters each.
- Open on a question or something vast, put `"title": true` on the second scene, move from the big picture to one human story, close on why it matters to the viewer (`stargazers` is made for this).
- Choose scenes for meaning, not decoration: `ocean` can be a voyage or solitude, `network` a brain or a society, `sprout` any beginning.
- No fitting scene? Use the user's own material with `photo` or `clip`, or let a `quote` or `number` over `stars` carry it. Never pass a generated scene off as a record of a real event; it is captioned as an artist's view automatically.
- Alternate bright and dark scenes, and do not use the same scene twice in a row.
- Every scene that states a fact lists its `sources`. `check` points out figures without one.

---

# Character-driven videos: 2-stage workflow

## Stage 1: Fact-Check, Script & Storyboard
When the user wants graphic-novel characters or karaoke subtitles:
1. **Fact-check all statistics, dates, names, and geographic coordinates** before writing the script.
2. Initialize a project with `python3 cli/cosmos.py init <project-name>`.
3. Populate `sources.json` with verifiable citations (`DATA PETA`, `CITRA BUMI`, `ARSIP SEJARAH`, `SUMBER ILMIAH`).
4. Populate `storyboard.json` linking every act to its `sourceIds`.
5. Run `python3 cli/cosmos.py verify <project-name>` to ensure 100% source attribution coverage.
6. Present the **narration script** (clean voiceover text for ElevenLabs/TTS) and **scene-by-scene storyboard** to the user.

## Stage 2: Audio Alignment, Asset Fetch & Render
When the user provides the narration MP3:
1. Align audio & generate word timestamps + visemes:
   ```bash
   python3 cli/cosmos.py align narration.mp3 --script script.txt --out captions.json
   ```
2. Fetch real OpenStreetMap/Esri tiles and Wikimedia archival photos:
   ```bash
   python3 cli/cosmos.py fetch <project-name>
   ```
3. Export the **Character Reference Sheet** for visual consistency QA:
   ```bash
   npm run render:charsheet
   ```
4. Render the final 1080×1920 H.264 documentary MP4:
   ```bash
   python3 cli/cosmos.py render SeedsOfStars --out out/documentary.mp4
   ```

## Motion rules (what keeps the picture smooth)
- Drive everything from **seconds** (`useSeconds()`), never frame numbers. No `Math.floor(frame / n)`, no noise seeds that change over time, no `frame % n` without an envelope that is zero at both ends of the cycle.
- Use `track(t, keys)` for camera moves: velocity stays continuous through every key. Do not chain separately eased segments.
- Join shots with `DissolveIn` and overlap them by the dissolve length. The outgoing shot stays opaque; never fade both.
- Text fades and settles. It does not bounce, scale up or reflow while it is being read.
- Paint shapes in Canvas2D (`painters`), then light them in the shot's shader, so silhouettes share the sun, haze and candle of their scene.
- Check stills early: `node scripts/stills.mjs out/qa 0.5 SeedsOfStars@5,24,40`.
