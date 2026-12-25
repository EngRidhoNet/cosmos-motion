import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont } from "@remotion/google-fonts/Poppins";

const { fontFamily: poppins } = loadFont("normal", {
  weights: ["700", "800", "900"],
  subsets: ["latin"],
});

export interface CaptionWord {
  display: string;
  start: number;
  end: number;
}

export interface TreemationCaption {
  text: string;
  start: number;
  end: number;
  highlight?: boolean;
  words?: CaptionWord[];
}

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const smooth = (x: number): number => {
  const k = clamp(x);
  return k * k * k * (k * (k * 6 - 15) + 10);
};

/** Eases up when a word starts and back down when it ends. */
const emphasis = (t: number, start: number, end: number): number =>
  smooth((t - start + 0.06) / 0.22) * (1 - smooth((t - end + 0.06) / 0.28));

const mixHex = (a: string, b: string, k: number): string => {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(lerp(p(a, i), p(b, i), k))).join(",")})`;
};

export const TreemationSubtitle: React.FC<{
  captions: TreemationCaption[];
  top?: number;
  accentColor?: string;
  strokeColor?: string;
}> = ({
  captions,
  top = 1315,
  accentColor = "#FFD60A",
  strokeColor = "#0a0d2a",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  let activeCap: TreemationCaption | null = null;
  for (const c of captions) {
    if (t >= c.start - 0.02 && t < c.end) {
      activeCap = c;
      break;
    }
  }

  if (!activeCap) return null;

  const ws =
    activeCap.words && activeCap.words.length > 0
      ? activeCap.words
      : [{ display: activeCap.text, start: activeCap.start, end: activeCap.end }];

  const tail = /[?!]$/.test(activeCap.text) ? activeCap.text.slice(-1) : "";
  const enter = smooth((t - (activeCap.start - 0.02)) / 0.32);
  const leave = 1 - smooth((t - (activeCap.end - 0.2)) / 0.2);
  const fontSize = activeCap.text.length > 18 ? 82 : 98;

  return (
    <AbsoluteFill style={{ pointerEvents: "none", zIndex: 55 }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          width: 1080,
          top,
          padding: "0 60px",
          textAlign: "center",
          fontFamily: `${poppins}, sans-serif`,
          fontWeight: 900,
          fontSize,
          lineHeight: 1.08,
          letterSpacing: "-1px",
          WebkitTextStroke: `16px ${strokeColor}`,
          paintOrder: "stroke fill",
          textShadow: "0 10px 0 rgba(5, 8, 35, 0.55)",
          opacity: enter * leave,
          transform: `translateY(${lerp(18, 0, enter)}px)`,
        }}
      >
        {ws.map((w, i) => {
          const on = emphasis(t, w.start, w.end);
          const sc = 1 + 0.05 * on;
          const col = activeCap!.highlight ? accentColor : mixHex("#FFFFFF", accentColor, on);
          const cleanWord =
            i === ws.length - 1 && tail && !w.display.endsWith(tail)
              ? `${w.display}${tail}`
              : w.display;

          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                color: col,
                transform: `scale(${sc})`,
                margin: "0 12px",
              }}
            >
              {cleanWord}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
