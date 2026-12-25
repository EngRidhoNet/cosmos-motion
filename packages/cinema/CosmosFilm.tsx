import React, { useMemo } from "react";
import { AbsoluteFill, Audio, CalculateMetadataFunction, Sequence, staticFile, useVideoConfig } from "remotion";
import { getAudioDurationInSeconds } from "@remotion/media-utils";
import { buildTimeline, ownSong, FILM_DISSOLVE, FilmScript, SceneName, titleWords } from "./film";
import { ramp, useSeconds } from "./motion";
import { Show } from "./Show";
import { BlackHole } from "./shots/BlackHole";
import { Cells } from "./shots/Cells";
import { City } from "./shots/City";
import { Dna } from "./shots/Dna";
import { EarthSunrise } from "./shots/EarthSunrise";
import { FieldOfStars } from "./shots/FieldOfStars";
import { Galaxy } from "./shots/Galaxy";
import { Germination } from "./shots/Germination";
import { Globe } from "./shots/Globe";
import { Mountains } from "./shots/Mountains";
import { Nebula } from "./shots/Nebula";
import { Network } from "./shots/Network";
import { Ocean } from "./shots/Ocean";
import { Clip, Photo } from "./shots/Photo";
import { Planet } from "./shots/Planet";
import { SeedVault } from "./shots/SeedVault";
import { SiegeNight } from "./shots/SiegeNight";
import { Stars } from "./shots/Stars";
import { Sun } from "./shots/Sun";
import { WheatField } from "./shots/WheatField";
import { CINEMA_SANS, DissolveIn, EndCredits, Narration, SourceLine, TitleCard } from "./Type";

// Options were checked against scenes.json before they reach a component.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Draw = (o: any, duration: number, closing: number | null) => React.ReactNode;
const SCENES: Record<SceneName, Draw> = {
  nebula: (o, d) => <Nebula duration={d} {...o} />,
  galaxy: (_, d) => <Galaxy duration={d} />,
  stars: (o, d) => <Stars duration={d} {...o} />,
  sun: (o, d) => <Sun duration={d} {...o} />,
  planet: (o, d) => <Planet duration={d} {...o} />,
  blackhole: (o, d) => <BlackHole duration={d} {...o} />,
  sunrise: (_, d) => <EarthSunrise duration={d} />,
  globe: (o, d) => <Globe duration={d} font={CINEMA_SANS} {...o} />,
  ocean: (o, d) => <Ocean duration={d} {...o} />,
  mountains: (o, d) => <Mountains duration={d} {...o} />,
  city: (o, d) => <City duration={d} {...o} />,
  cells: (o, d) => <Cells duration={d} {...o} />,
  dna: (o, d) => <Dna duration={d} {...o} />,
  network: (o, d) => <Network duration={d} {...o} />,
  photo: (o, d) => <Photo duration={d} {...o} />,
  clip: (o, d) => <Clip duration={d} {...o} />,
  wheat: (_, d) => <WheatField duration={d} />,
  sprout: (_, d) => <Germination duration={d} />,
  // The camera tilts up to the stars as the closing title arrives.
  stargazers: (_, d, closing) => (
    <FieldOfStars duration={d} {...(closing === null ? {} : { tiltFrom: Math.max(2, closing - 3), tiltTo: closing + 3 })} />
  ),
  siege: (_, d) => <SiegeNight duration={d} />,
  vault: (_, d) => <SeedVault duration={d} />,
};

/** Where the opening title sits, as [portrait, widescreen] height. */
const TITLE_Y: Partial<Record<SceneName, [number, number]>> = {
  sunrise: [0.55, 0.68],
  blackhole: [0.66, 0.8],
  planet: [0.7, 0.84],
  sun: [0.68, 0.84],
  wheat: [0.22, 0.2],
  vault: [0.66, 0.76],
  galaxy: [0.68, 0.82],
};

export interface CosmosFilmProps extends Record<string, unknown> {
  film: FilmScript;
  /** Generated score, relative to public/. Left out when the file is missing. */
  score?: string | null;
  /** The author's own song, fitted to this film by scripts/fit_track.py. */
  track?: string | null;
  /** Leaves the picture out, so that a soundtrack renders in seconds. */
  soundOnly?: boolean;
  /** Filled in by `cosmosFilmMetadata`. */
  voiceSeconds?: Record<string, number>;
}

const exists = async (src: string) => {
  const res = await fetch(src, { method: "HEAD" }).catch(() => null);
  return Boolean(res?.ok) && !(res?.headers.get("content-type") ?? "").includes("text/html");
};
const asset = (src: string) => (/^https?:/.test(src) ? src : staticFile(src));

/** Measures narration, finds the score and sets the length of the film. */
export const cosmosFilmMetadata: CalculateMetadataFunction<CosmosFilmProps> = async ({ props }) => {
  const { film } = props;
  const voiceSeconds: Record<string, number> = {};
  await Promise.all(
    film.scenes.map(async ({ voice }) => {
      if (voice) voiceSeconds[voice] = await getAudioDurationInSeconds(asset(voice));
    }),
  );
  const song = ownSong(film);
  let score: string | null = null;
  for (const src of film.music === false ? [] : song ? [props.track, song.src, props.score] : [props.score]) {
    if (!score && src && (await exists(asset(src)))) score = src;
  }
  if (song && !score) throw new Error(`Music not found: public/${song.src}`);
  const { seconds } = buildTimeline(film, voiceSeconds);
  return { durationInFrames: Math.round(seconds * 60), fps: 60, props: { ...props, score, voiceSeconds } };
};

/** Any film, from its script. */
export const CosmosFilm: React.FC<CosmosFilmProps> = ({ film, score, voiceSeconds, soundOnly }) => {
  const { fps, width, height } = useVideoConfig();
  const t = useSeconds();
  const line = useMemo(() => buildTimeline(film, voiceSeconds), [film, voiceSeconds]);
  const { scenes, narration, opening, closing, credits, voices, seconds } = line;
  const words = titleWords(film);
  const longest = Math.max(...words.map((w) => w.length));
  const fit = (size: number) => (height >= width ? Math.min(size, 1.02 / longest) : Math.min(size, 1.55 / words.join("  ").length));
  const titleY = (opening && TITLE_Y[opening.scene]) ?? [0.4, 0.42];
  const veil = Math.max(1 - ramp(t, 0, 1.8), ramp(t, seconds - 2, seconds - 0.3));
  const scrim = 0.5 * ramp(t, closing.from - 0.6, closing.from + 1.4) + (credits ? 0.2 * ramp(t, credits.from - 0.8, credits.from + 0.6) : 0);

  // Music steps back while someone is speaking.
  const music = (frame: number) => {
    const s = frame / fps;
    const speaking = Math.max(0, ...voices.map((v) => ramp(s, v.from - 0.8, v.from) * (1 - ramp(s, v.from + v.seconds, v.from + v.seconds + 1.2))));
    return 1 - 0.68 * speaking;
  };

  const sound = (
    <>
      {score ? <Audio src={asset(score)} volume={music} /> : null}
      {voices.map((v) => (
        <Sequence key={v.src} name={`voice ${v.src}`} from={Math.round(v.from * fps)} layout="none">
          <Audio src={asset(v.src)} />
        </Sequence>
      ))}
    </>
  );
  if (soundOnly) return sound;

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {scenes.map((s, i) => (
        <Sequence key={i} name={`${i + 1}. ${s.scene}`} from={Math.round(s.from * fps)} durationInFrames={Math.round(s.duration * fps)}>
          <DissolveIn seconds={i === 0 ? 0 : FILM_DISSOLVE}>
            {SCENES[s.scene](s.options, s.duration, i === scenes.length - 1 ? closing.from - s.from : null)}
          </DissolveIn>
        </Sequence>
      ))}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, transparent 58%, rgba(4,4,8,.34) 76%, rgba(4,4,8,.52) 100%)" }} />
      <AbsoluteFill style={{ backgroundColor: "#04050a", opacity: scrim }} />

      {scenes.map((s, i) => {
        const end = i === scenes.length - 1 ? closing.from - 0.2 : s.from + s.duration - 0.2;
        return (
          <React.Fragment key={i}>
            {s.show ? <Show show={s.show} from={s.showFrom} to={end - 0.7} language={film.language ?? "id"} /> : null}
            {s.credit ? <SourceLine text={s.credit} from={s.from + (i ? FILM_DISSOLVE : 1.6)} to={end} /> : null}
          </React.Fragment>
        );
      })}
      {opening ? <TitleCard words={words} from={opening.from} to={opening.to} y={titleY[height >= width ? 0 : 1]} size={fit(0.118)} /> : null}
      <Narration lines={narration} />
      <TitleCard words={words} tagline={film.tagline} from={closing.from} to={closing.to} y={0.44} size={fit(0.1)} />
      {credits ? <EndCredits heading={film.language === "en" ? "Sources" : "Sumber"} entries={film.sources ?? []} from={credits.from} to={credits.to} /> : null}

      <AbsoluteFill style={{ backgroundColor: "#000", opacity: veil }} />
      {sound}
    </AbsoluteFill>
  );
};
