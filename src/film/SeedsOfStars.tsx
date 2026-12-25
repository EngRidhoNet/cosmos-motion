import React, { useMemo } from "react";
import { AbsoluteFill, Sequence, staticFile, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import {
  CINEMA_SANS,
  DissolveIn,
  EarthSunrise,
  EndCredits,
  ExpeditionGlobe,
  FieldOfStars,
  Galaxy,
  Germination,
  Narration,
  Nebula,
  ramp,
  SeedVault,
  SiegeNight,
  SourceLine,
  TitleCard,
  useSeconds,
  WheatField,
} from "../../packages/cinema";
import {
  CREDITS,
  DEDICATION,
  DISSOLVE,
  EXPEDITION_CAMERA,
  expeditionStops,
  FILM_SECONDS,
  Locale,
  narration,
  SHOTS,
  SOURCE_LINES,
  TITLE,
} from "./script";

const LENINGRAD = { name: "Leningrad", lon: 30.3, lat: 59.9 };

export type SeedsOfStarsProps = { locale: Locale };

export const SeedsOfStars: React.FC<SeedsOfStarsProps> = ({ locale }) => {
  const { fps, width, height } = useVideoConfig();
  const t = useSeconds();
  const stops = useMemo(() => expeditionStops(locale), [locale]);
  const shots: [keyof typeof SHOTS, (duration: number) => React.ReactNode][] = [
    ["nebula", (d) => <Nebula duration={d} />],
    ["galaxy", (d) => <Galaxy duration={d} />],
    ["earth", (d) => <EarthSunrise duration={d} />],
    ["field", (d) => <WheatField duration={d} />],
    ["globe", (d) => (
      <ExpeditionGlobe duration={d} origin={LENINGRAD} stops={stops} cameraLon={EXPEDITION_CAMERA} font={CINEMA_SANS} />
    )],
    ["siege", (d) => <SiegeNight duration={d} />],
    ["vault", (d) => <SeedVault duration={d} />],
    ["sprout", (d) => <Germination duration={d} />],
    ["stars", (d) => <FieldOfStars duration={d} tiltFrom={9.4} tiltTo={15} />],
  ];
  const veil = Math.max(1 - ramp(t, 0, 2.2), ramp(t, FILM_SECONDS - 2.2, FILM_SECONDS - 0.3));
  const creditsScrim = 0.62 * ramp(t, 103, 104.6);

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {shots.map(([id, render], i) => {
        const { from, duration } = SHOTS[id];
        return (
          <Sequence key={id} name={id} from={Math.round(from * fps)} durationInFrames={Math.round(duration * fps)}>
            <DissolveIn seconds={i === 0 ? 0 : DISSOLVE}>{render(duration)}</DissolveIn>
          </Sequence>
        );
      })}

      {/* keeps subtitles legible over bright pictures */}
      <AbsoluteFill
        style={{ background: "linear-gradient(180deg, transparent 58%, rgba(4,4,8,.34) 76%, rgba(4,4,8,.52) 100%)" }}
      />
      <AbsoluteFill style={{ backgroundColor: "#04050a", opacity: creditsScrim }} />

      {SOURCE_LINES.map((s) => {
        const { from, duration } = SHOTS[s.shot];
        return <SourceLine key={s.shot} text={s[locale]} from={from + DISSOLVE} to={from + duration - 0.2} />;
      })}
      <TitleCard words={TITLE[locale]} from={21.4} to={27.8} {...(width > height ? { y: 0.68, size: 0.09 } : { y: 0.55 })} />
      <Narration lines={narration(locale)} />
      <TitleCard words={TITLE[locale]} tagline={DEDICATION[locale]} from={98} to={103.8} y={0.46} size={0.1} />
      <EndCredits {...CREDITS[locale]} from={103.9} to={109.4} />

      <AbsoluteFill style={{ backgroundColor: "#000", opacity: veil }} />
      <Audio src={staticFile("audio/seeds-of-stars.m4a")} />
    </AbsoluteFill>
  );
};
