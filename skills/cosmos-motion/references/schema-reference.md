# Film script: `films/<name>.json`

| Field | Meaning |
| :--- | :--- |
| `title` | String, or a list with one entry per line |
| `tagline` | Sentence under the closing title |
| `language` | `id` (default) or `en`; sets captions and number format |
| `look` | Default palette: `ember`, `ice`, `emerald`, `violet`, `gold` |
| `music` | Left out: generated score. `false`: silent. `{ "src", "peak" }`: your own song from `public/`, cut and levelled to the film; `peak` is the second in the song that lands on the title. If the file is missing the generated score plays |
| `scenes[]` | See below |
| `sources[]` | `{ id, title, detail, url }`; shown in the end credits |

Each scene:

| Field | Meaning |
| :--- | :--- |
| `scene` | Name from `npm run film -- scenes` (required) |
| `say` | Subtitle, or a list of them. At most 110 characters each |
| `options` | Scene options, e.g. `{ "time": "dawn" }`, `{ "kind": "gas", "rings": true }` |
| `title` | `true` shows the film title here (first one wins) |
| `show` | One of: `label` (text), `number` (`value`, `decimals`, `prefix`, `suffix`, `caption`), `quote` (`text` with `\n` for line breaks, `by`), `years` (list of `{ year, text }`) |
| `sources` | Ids that support this scene |
| `voice` | Narration recording in `public/`; the scene grows to fit it |
| `mood` | Music: `wonder`, `tender`, `travel`, `tension`, `hope`, `epic` |
| `seconds` | Minimum length; scenes already grow to fit their text |

`globe` takes `places`: `[{ "name", "lon", "lat", "note" }]`. The first is the origin; `"chain": true` links each place to the next. `photo` and `clip` take `src` (inside `public/` or a URL) and `grade` (`film`, `archive`, `none`); `photo` also `focus` `[x, y]` from the top left and `fit` (`cover`, `whole`); `clip` also `startAt` in seconds.

New scene types: add a component in `packages/cinema/shots/`, an entry in `packages/cinema/scenes.json`, and one line in `SCENES` in `packages/cinema/CosmosFilm.tsx`.

---

# CosmosMotion JSON Schema Reference

## `project.json`
- `name`: Project slug
- `title`: Documentary title
- `fps`: Frames per second (`60` for cinematic shots, `30` otherwise)
- `width` / `height`: `1080` × `1920` (9:16) or `1920` × `1080` (16:9)

## `sources.json`
Each entry in `sources` requires:
- `id`: Unique identifier referenced by `storyboard.json`
- `category`: `"DATA PETA" | "CITRA BUMI" | "ARSIP SEJARAH" | "SUMBER ILMIAH"`
- `title`: Short source title
- `citation`: Full bibliographic or attribution text
- `license`: Optional license string (e.g., `"Public Domain"`, `"ODbL"`, `"CC BY-SA"`)

## `storyboard.json`
Each item in `acts` requires:
- `id`: Scene ID (e.g., `"VS01"`)
- `title`: Human-readable scene title
- `template`: a cinematic shot `"Nebula" | "Galaxy" | "EarthSunrise" | "WheatField" | "ExpeditionGlobe" | "SiegeNight" | "SeedVault" | "Germination" | "FieldOfStars"`, or a component `"RealEarth3D" | "NaturalEarthMap" | "SlippyTileMap" | "SplitConfrontation" | "ArchivalDossier" | "MacroApparatusECU" | "DataTimelineShot"`
- `durationSec`: Planned scene duration in seconds
- `sourceIds`: Non-empty array of IDs from `sources.json`
