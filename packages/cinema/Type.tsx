import React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { loadFont as loadJost } from "@remotion/google-fonts/Jost";
import { loadFont as loadSpectral } from "@remotion/google-fonts/Spectral";
import { envelope, ramp, useSeconds } from "./motion";

const { fontFamily: jost } = loadJost("normal", { weights: ["300", "400", "500"], subsets: ["latin"] });
const { fontFamily: spectral } = loadSpectral("normal", { weights: ["300", "400"], subsets: ["latin"] });

export const CINEMA_SANS = `${jost}, sans-serif`;
export const CINEMA_SERIF = `${spectral}, serif`;

export const useUnit = () => {
  const { width, height } = useVideoConfig();
  return { unit: Math.min(width, height), portrait: height >= width };
};

export interface NarrationLine {
  text: string;
  /** Seconds from the start of the enclosing timeline. */
  from: number;
  to: number;
}

/**
 * Subtitled narration. Words breathe in one after another and leave together;
 * nothing bounces, scales or changes line while it is being read.
 */
export const Narration: React.FC<{ lines: readonly NarrationLine[] }> = ({ lines }) => {
  const t = useSeconds();
  const { unit, portrait } = useUnit();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {lines.map((line) => {
        if (t < line.from - 0.1 || t > line.to + 0.1) return null;
        const words = line.text.split(" ");
        const stagger = Math.min(0.11, 1.1 / words.length);
        const out = 1 - ramp(t, line.to - 0.8, line.to);
        return (
          <div
            key={line.from}
            style={{
              position: "absolute",
              left: "9%",
              right: "9%",
              // Widescreen text grows upwards, so it never reaches the source line.
              ...(portrait ? { top: "74.5%" } : { bottom: "10.2%" }),
              textAlign: "center",
              textWrap: "balance",
              fontFamily: CINEMA_SERIF,
              fontWeight: 400,
              fontSize: unit * (portrait ? 0.0525 : 0.046),
              lineHeight: 1.36,
              color: "#fbf1de",
              opacity: out,
              textShadow: `0 0 ${unit * 0.03}px rgba(0,0,0,.75), 0 ${unit * 0.001}px ${unit * 0.006}px rgba(0,0,0,.7)`,
            } as React.CSSProperties}
          >
            {words.map((word, i) => {
              const a = ramp(t, line.from + i * stagger, line.from + i * stagger + 0.95);
              return (
                <React.Fragment key={i}>
                  <span style={{ opacity: a, filter: a < 1 ? `blur(${(1 - a) * unit * 0.006}px)` : undefined, display: "inline-block" }}>
                    {word}
                  </span>
                  {i < words.length - 1 ? " " : ""}
                </React.Fragment>
              );
            })}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/** Letters condense out of light, from the centre outwards. */
export const TitleCard: React.FC<{
  words: readonly string[];
  tagline?: string;
  from: number;
  to: number;
  /** Vertical centre as a fraction of the frame. */
  y?: number;
  size?: number;
}> = ({ words, tagline, from, to, y = 0.5, size = 0.118 }) => {
  const t = useSeconds();
  const { unit, portrait } = useUnit();
  if (t < from - 0.1 || t > to + 0.1) return null;
  const out = 1 - ramp(t, to - 1.3, to);
  const rows = portrait ? words : [words.join("  ")];
  return (
    <AbsoluteFill style={{ pointerEvents: "none", opacity: out }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: `${y * 100}%`,
          translate: "0 -50%",
          textAlign: "center",
          fontFamily: CINEMA_SANS,
          color: "#fff6e4",
        }}
      >
        {rows.map((row, r) => (
          <div key={r} style={{ fontWeight: 300, fontSize: unit * size, lineHeight: 1.32, whiteSpace: "pre" }}>
            {Array.from(row).map((ch, i, all) => {
              const mid = Math.abs(i - (all.length - 1) / 2) / Math.max(1, all.length / 2);
              const a = ramp(t, from + r * 0.35 + mid * 1.1, from + r * 0.35 + mid * 1.1 + 1.9);
              return (
                <span
                  key={i}
                  style={{
                    display: "inline-block",
                    margin: `0 ${unit * size * 0.125}px`,
                    opacity: a,
                    filter: a < 1 ? `blur(${(1 - a) * unit * 0.016}px)` : undefined,
                    textShadow: `0 0 ${unit * 0.035}px rgba(255,190,110,${0.55 - 0.25 * a})`,
                  }}
                >
                  {ch}
                </span>
              );
            })}
          </div>
        ))}
        {tagline ? (
          <div
            style={{
              fontFamily: CINEMA_SERIF,
              fontWeight: 400,
              fontSize: unit * 0.036,
              lineHeight: 1.5,
              marginTop: unit * 0.022,
              padding: "0 12%",
              textWrap: "balance",
              color: "#f3dfbd",
              opacity: ramp(t, from + 2, from + 3.4),
            } as React.CSSProperties}
          >
            {tagline}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

/** Per-shot attribution, present but never competing with the picture. */
export const SourceLine: React.FC<{ text: string; from: number; to: number }> = ({ text, from, to }) => {
  const t = useSeconds();
  const { unit, portrait } = useUnit();
  const a = envelope(t, from, from + 1.2, to - 1, to);
  if (a <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: "8%",
        right: "8%",
        bottom: portrait ? "4.6%" : "3.6%",
        textAlign: "center",
        fontFamily: CINEMA_SANS,
        fontWeight: 400,
        fontSize: unit * 0.0205,
        color: "#f1e4cb",
        opacity: a * 0.66,
        textShadow: `0 0 ${unit * 0.01}px rgba(0,0,0,.9)`,
      }}
    >
      {text}
    </div>
  );
};

export const EndCredits: React.FC<{
  heading: string;
  entries: readonly { title: string; detail: string }[];
  from: number;
  to: number;
}> = ({ heading, entries, from, to }) => {
  const t = useSeconds();
  const { unit } = useUnit();
  if (t < from - 0.1 || t > to + 0.1) return null;
  const out = 1 - ramp(t, to - 1.2, to);
  return (
    <AbsoluteFill style={{ justifyContent: "center", opacity: out, padding: "0 11%", fontFamily: CINEMA_SANS, color: "#f8ecd6" }}>
      <div style={{ fontFamily: CINEMA_SERIF, fontSize: unit * 0.042, textAlign: "center", marginBottom: unit * 0.045, opacity: ramp(t, from, from + 1) }}>
        {heading}
      </div>
      {entries.map((e, i) => (
        <div key={e.title} style={{ textAlign: "center", marginBottom: unit * 0.026, opacity: ramp(t, from + 0.25 + i * 0.13, from + 1.25 + i * 0.13) }}>
          <div style={{ fontWeight: 500, fontSize: unit * 0.029, lineHeight: 1.35 }}>{e.title}</div>
          <div style={{ fontWeight: 400, fontSize: unit * 0.0245, lineHeight: 1.4, color: "#d9c7a6" }}>{e.detail}</div>
        </div>
      ))}
    </AbsoluteFill>
  );
};

/**
 * True cross-dissolve: the incoming shot fades in *over* the outgoing one,
 * which stays fully opaque. The picture never dips to black between shots.
 */
export const DissolveIn: React.FC<{ seconds?: number; children: React.ReactNode }> = ({ seconds = 1.2, children }) => {
  const t = useSeconds();
  return <AbsoluteFill style={{ opacity: seconds > 0 ? ramp(t, 0, seconds) : 1 }}>{children}</AbsoluteFill>;
};
