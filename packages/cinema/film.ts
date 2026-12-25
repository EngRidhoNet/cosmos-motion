import catalogue from "./scenes.json";

/* =========================================================================
 * COSMOS MOTION — FILM SCRIPT
 * One JSON file is one film. The author chooses scenes and writes sentences;
 * every duration, dissolve, title and credit is derived here.
 *
 * This module stays free of React and Remotion: scripts/film.mjs runs it in
 * plain Node to check scripts and to time the music.
 * ========================================================================= */

export type SceneName = keyof typeof catalogue;
export const LOOK_NAMES = ["ember", "ice", "emerald", "violet", "gold"] as const;
export type LookName = (typeof LOOK_NAMES)[number];
export const TIME_NAMES = ["dawn", "day", "dusk", "night", "storm"] as const;
export type TimeName = (typeof TIME_NAMES)[number];
export const MOOD_NAMES = ["wonder", "tender", "travel", "tension", "hope", "epic"] as const;
export type MoodName = (typeof MOOD_NAMES)[number];

export interface Place {
  name: string;
  lon: number;
  lat: number;
  /** Small second line: a year, a distance, anything. */
  note?: string;
}

/** Something to look at on top of a scene. Use at most one per scene. */
export interface ShowScript {
  /** Place and time card, e.g. "Leiden, 1911". */
  label?: string;
  number?: { value: number; decimals?: number; prefix?: string; suffix?: string; caption?: string };
  quote?: { text: string; by?: string };
  years?: { year: string; text: string }[];
}

export interface SceneScript {
  scene: SceneName;
  /** One or two short sentences at a time; each entry is one subtitle. */
  say?: string | string[];
  /** Narration recording for this scene, relative to public/. */
  voice?: string;
  /** Show the film title in this scene. */
  title?: boolean;
  show?: ShowScript;
  /** Ids from `sources` that support this scene. */
  sources?: string[];
  mood?: MoodName;
  /** Minimum length; scenes grow by themselves to fit their text. */
  seconds?: number;
  options?: Record<string, unknown>;
}

export interface FilmScript {
  title: string | string[];
  tagline?: string;
  language?: "id" | "en";
  /** Default palette for scenes that accept a `look`. */
  look?: LookName;
  /**
   * Left out: generated score. false: silent. A path in public/, or
   * { src, peak }: your own song, where `peak` is the second in the song that
   * should land on the film title.
   */
  music?: boolean | string | { src: string; peak?: number };
  scenes: SceneScript[];
  sources?: { id: string; title: string; detail: string; url?: string }[];
}

/** The author's own song, if the film uses one. */
export const ownSong = ({ music }: FilmScript): { src: string; peak?: number } | null =>
  typeof music === "string" ? { src: music } : music && typeof music === "object" ? music : null;

export interface TimedScene {
  scene: SceneName;
  from: number;
  duration: number;
  mood: MoodName;
  options: Record<string, unknown>;
  show?: ShowScript;
  showFrom: number;
  /** Attribution line shown under the picture. */
  credit: string;
}

export interface Timeline {
  seconds: number;
  scenes: TimedScene[];
  narration: { text: string; from: number; to: number }[];
  voices: { src: string; from: number; seconds: number }[];
  opening: { from: number; to: number; scene: SceneName } | null;
  closing: { from: number; to: number };
  credits: { from: number; to: number } | null;
}

export const FILM_DISSOLVE = 1.3;
const GENERATED: Record<string, string> = { id: "Visualisasi artistik.", en: "Artist's view." };
const EARTH: Record<string, string> = { id: "Citra Bumi: NASA.", en: "Earth imagery: NASA." };

const list = (x: string | string[] | undefined) => (x === undefined ? [] : Array.isArray(x) ? x : [x]);
export const titleWords = (film: FilmScript) => list(film.title);

/** Comfortable reading time for one subtitle. */
const readingTime = (text: string) => Math.min(8, Math.max(2.8, 1.7 + text.length * 0.056));

const kindError = (kind: unknown, value: unknown): string | null => {
  if (Array.isArray(kind)) return kind.includes(value) ? null : `must be one of: ${kind.join(", ")}`;
  if (kind === "look") return kindError([...LOOK_NAMES], value);
  if (kind === "time") return kindError([...TIME_NAMES], value);
  if (kind === "file") return typeof value === "string" && value !== "" ? null : "must be a file path inside public/";
  if (kind === "point") {
    return Array.isArray(value) && value.length === 2 && value.every((n) => typeof n === "number" && n >= 0 && n <= 1)
      ? null
      : "must be [x, y] with both between 0 and 1";
  }
  if (kind === "places") {
    const ok =
      Array.isArray(value) &&
      value.length >= 2 &&
      value.every((p) => p && typeof p.name === "string" && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180);
    return ok ? null : "must list at least two places, each with name, lon (-180..180) and lat (-90..90)";
  }
  return typeof value === kind ? null : `must be a ${kind}`;
};

/** Every problem in a script, in plain words. Empty means it can be rendered. */
export const checkFilm = (film: FilmScript): string[] => {
  const problems: string[] = [];
  const known = Object.keys(catalogue).join(", ");
  const song = ownSong(film);
  if (song && (typeof song.src !== "string" || !song.src)) problems.push('"music" needs a "src": the path of your song inside public/');
  if (song?.peak !== undefined && !(typeof song.peak === "number" && song.peak >= 0)) problems.push('"music.peak" must be a number of seconds');
  if (titleWords(film).join("").trim() === "") problems.push('"title" is missing');
  if (film.look && !LOOK_NAMES.includes(film.look)) problems.push(`"look" must be one of: ${LOOK_NAMES.join(", ")}`);
  if (!Array.isArray(film.scenes) || film.scenes.length === 0) return [...problems, '"scenes" is empty'];
  const ids = new Set((film.sources ?? []).map((s) => s.id));
  for (const s of film.sources ?? []) {
    if (!s.id || !s.title || !s.detail) problems.push(`source "${s.id ?? "?"}" needs id, title and detail`);
  }
  film.scenes.forEach((s, i) => {
    const at = `scene ${i + 1} (${s.scene})`;
    const entry = (catalogue as Record<string, { options: Record<string, unknown>; required?: string[] }>)[s.scene];
    if (!entry) {
      problems.push(`scene ${i + 1}: unknown scene "${s.scene}". Available: ${known}`);
      return;
    }
    for (const [key, value] of Object.entries(s.options ?? {})) {
      const kind = entry.options[key];
      if (kind === undefined) {
        problems.push(`${at}: unknown option "${key}". Available: ${Object.keys(entry.options).join(", ") || "none"}`);
      } else {
        const err = kindError(kind, value);
        if (err) problems.push(`${at}: option "${key}" ${err}`);
      }
    }
    for (const key of entry.required ?? []) {
      if (s.options?.[key] === undefined) problems.push(`${at}: option "${key}" is required`);
    }
    if (s.mood && !MOOD_NAMES.includes(s.mood)) problems.push(`${at}: "mood" must be one of: ${MOOD_NAMES.join(", ")}`);
    if (s.show && Object.keys(s.show).length > 1) problems.push(`${at}: "show" takes one thing at a time`);
    for (const line of list(s.say)) {
      if (line.length > 110) problems.push(`${at}: subtitle is ${line.length} characters, split it (max 110): "${line.slice(0, 40)}…"`);
    }
    for (const id of s.sources ?? []) if (!ids.has(id)) problems.push(`${at}: unknown source "${id}"`);
  });
  return problems;
};

/** Sentences that state a figure but cite nothing. Advice, not an error. */
export const uncitedFigures = (film: FilmScript): string[] =>
  film.scenes.flatMap((s, i) => {
    if (s.sources?.length) return [];
    const claims = [...list(s.say), s.show?.number ? String(s.show.number.value) : ""].filter((x) => /\d/.test(x));
    return claims.length ? [`scene ${i + 1} (${s.scene}) states a figure without a source: "${claims[0]}"`] : [];
  });

/**
 * Lays the film out in seconds. `voiceSeconds` holds the measured length of
 * each narration recording, keyed by its path.
 */
export const buildTimeline = (film: FilmScript, voiceSeconds: Record<string, number> = {}): Timeline => {
  const problems = checkFilm(film);
  if (problems.length) throw new Error(`Film script "${titleWords(film).join(" ")}":\n- ${problems.join("\n- ")}`);
  const language = film.language ?? "id";
  const scenes: TimedScene[] = [];
  const narration: Timeline["narration"] = [];
  const voices: Timeline["voices"] = [];
  let opening: Timeline["opening"] = null;
  let start = 0;
  let spokenUntil = 0;

  film.scenes.forEach((s, i) => {
    let t = start + (i === 0 ? 1.7 : FILM_DISSOLVE + 0.35);
    if (s.title && !opening) {
      const from = i === 0 ? t : t + 0.6;
      opening = { from, to: from + 6, scene: s.scene };
      t = from + 6.2;
    }
    const showFrom = t;
    const lines = list(s.say);
    if (s.voice) {
      const total = voiceSeconds[s.voice];
      if (!total) throw new Error(`Cannot read the length of "${s.voice}"`);
      voices.push({ src: s.voice, from: t, seconds: total });
      // Subtitles share the recording in proportion to their length.
      const chars = lines.reduce((n, l) => n + l.length, 0) || 1;
      for (const text of lines) {
        const d = (total * text.length) / chars;
        narration.push({ text, from: t, to: t + d + 0.15 });
        t += d;
      }
      if (!lines.length) t += total;
    } else {
      for (const text of lines) {
        const d = readingTime(text);
        narration.push({ text, from: t, to: t + d });
        t += d + 0.2;
      }
    }
    const { show } = s;
    const need = show?.years ? 3.4 + show.years.reduce((sum, y) => sum + readingTime(y.text) * 0.62, 0) : show?.quote ? 2.4 + readingTime(show.quote.text) : show?.number ? 6.6 : show ? 5 : 0;
    t = Math.max(t, showFrom + need);
    spokenUntil = t;
    const duration = Math.max(s.seconds ?? 0, 7.5, t - start + FILM_DISSOLVE + 0.3);

    const entry = catalogue[s.scene] as { mood: string; options: Record<string, unknown> };
    const names = (s.sources ?? []).map((id) => film.sources!.find((x) => x.id === id)!.title);
    const own = s.scene === "photo" || s.scene === "clip";
    const earth = s.scene === "sunrise" || s.scene === "globe";
    scenes.push({
      scene: s.scene,
      from: start,
      duration,
      mood: s.mood ?? (entry.mood as MoodName),
      options: { ...(film.look && entry.options.look ? { look: film.look } : {}), ...s.options },
      show,
      showFrom,
      credit: [names.length ? `${names.join("; ")}.` : "", own ? "" : (earth ? EARTH : GENERATED)[language]].filter(Boolean).join(" "),
    });
    start += duration - FILM_DISSOLVE;
  });

  // The last picture holds for the closing title and the credits.
  const last = scenes[scenes.length - 1];
  const closing = { from: spokenUntil + 0.6, to: spokenUntil + 6.8 };
  const n = film.sources?.length ?? 0;
  const credits = n ? { from: closing.to + 0.1, to: closing.to + 0.1 + Math.max(5.5, 4 + n * 0.6) } : null;
  const seconds = Math.ceil(((credits?.to ?? closing.to) + 0.6) * 10) / 10;
  last.duration = seconds - last.from;
  return { seconds, scenes, narration, voices, opening, closing, credits };
};
