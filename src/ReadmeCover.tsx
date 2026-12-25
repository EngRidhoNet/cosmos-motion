import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { CINEMA_SANS, CINEMA_SERIF, EarthSunrise } from "@cosmos-motion/cinema";

/** README banner: the orbital sunrise from the flagship film. */
export const ReadmeCover: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#000" }}>
    {/* A <Still> runs at 1 fps: this is the shot 4 seconds in. */}
    <Sequence from={-4}>
      <EarthSunrise duration={14} />
    </Sequence>
    <AbsoluteFill style={{ alignItems: "center", top: 408, color: "#fff6e4" }}>
      <div style={{ fontFamily: CINEMA_SANS, fontWeight: 300, fontSize: 60, letterSpacing: 16, marginRight: -16 }}>
        COSMOSMOTION
      </div>
      <div style={{ fontFamily: CINEMA_SERIF, fontSize: 27, marginTop: 10, color: "#f3dfbd" }}>
        Science documentaries, written in code
      </div>
    </AbsoluteFill>
  </AbsoluteFill>
);
