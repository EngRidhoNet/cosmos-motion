import React from "react";
import { Composition, Still } from "remotion";
import { CharacterReferenceSheet } from "@cosmos-motion/characters";
import { DemoDocumentary, DEMO_TOTAL_FRAMES } from "./DemoDocumentary";
import { ReadmeCover } from "./ReadmeCover";
import { Films } from "./films";
import { SeedsOfStars } from "./film/SeedsOfStars";
import { FILM_SECONDS } from "./film/script";

const FILM_FPS = 60;

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* Your films: one JSON file each in films/. */}
      <Films />
      {/* The flagship film: vertical and widescreen, Indonesian and English. */}
      {(
        [
          ["SeedsOfStars", "id", 1080, 1920],
          ["SeedsOfStarsEN", "en", 1080, 1920],
          ["SeedsOfStarsWide", "id", 1920, 1080],
          ["SeedsOfStarsWideEN", "en", 1920, 1080],
        ] as const
      ).map(([id, locale, width, height]) => (
        <Composition
          key={id}
          id={id}
          component={SeedsOfStars}
          durationInFrames={FILM_SECONDS * FILM_FPS}
          fps={FILM_FPS}
          width={width}
          height={height}
          defaultProps={{ locale }}
        />
      ))}
      <Composition
        id="DemoDocumentary"
        component={DemoDocumentary}
        durationInFrames={DEMO_TOTAL_FRAMES}
        fps={30}
        width={1080}
        height={1920}
      />
      <Still
        id="CharacterReferenceSheet"
        component={CharacterReferenceSheet}
        width={1080}
        height={1920}
      />
      <Still
        id="ReadmeCover"
        component={ReadmeCover}
        width={1280}
        height={640}
      />
    </>
  );
};
