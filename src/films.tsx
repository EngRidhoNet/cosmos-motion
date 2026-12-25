import React from "react";
import { Composition } from "remotion";
import { CosmosFilm, cosmosFilmMetadata, FilmScript } from "@cosmos-motion/cinema";

// Every films/*.json becomes a composition of the same name. No registration.
const context = (
  require as unknown as {
    context(dir: string, deep: boolean, match: RegExp): { keys(): string[]; (key: string): FilmScript };
  }
).context("../films", false, /\.json$/);

export const Films: React.FC = () => (
  <>
    {context.keys().flatMap((key) => {
      const name = key.replace(/^\.\/|\.json$/g, "");
      return (
        [
          [name, 1080, 1920],
          [`${name}-wide`, 1920, 1080],
        ] as const
      ).map(([id, width, height]) => (
        <Composition
          key={id}
          id={id}
          component={CosmosFilm}
          calculateMetadata={cosmosFilmMetadata}
          durationInFrames={60}
          fps={60}
          width={width}
          height={height}
          defaultProps={{ film: context(key), score: `audio/${name}.m4a`, track: `audio/${name}.track.m4a` }}
        />
      ));
    })}
  </>
);
