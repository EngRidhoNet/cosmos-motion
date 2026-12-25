import React from "react";
import { AbsoluteFill } from "remotion";
import type { ShowScript } from "./film";
import { envelope, ramp, useSeconds } from "./motion";
import { CINEMA_SANS, CINEMA_SERIF, useUnit } from "./Type";

const glow = (unit: number) => `0 0 ${unit * 0.03}px rgba(0,0,0,.7), 0 0 ${unit * 0.006}px rgba(0,0,0,.55)`;

/**
 * Digits that roll into place like an odometer. A plain counter swaps whole
 * numbers from one frame to the next, which reads as flicker at this size.
 */
const Rolling: React.FC<{ text: string; progress: (delay: number) => number }> = ({ text, progress }) => {
  const digits = Array.from(text).filter((c) => /\d/.test(c)).length;
  let seen = 0;
  return (
    <>
      {Array.from(text).map((ch, i) => {
        if (!/\d/.test(ch)) return <span key={i} style={{ whiteSpace: "pre" }}>{ch}</span>;
        const order = digits > 1 ? seen++ / (digits - 1) : 0;
        const at = (Number(ch) + (order > 0 ? 10 : 0)) * progress(order * 0.5);
        const whole = Math.floor(at);
        const part = at - whole;
        const row = (n: number, shift: number) => (
          <span style={{ position: "absolute", left: 0, right: 0, top: 0, textAlign: "center", translate: `0 ${shift * 100}%` }}>{n % 10}</span>
        );
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              position: "relative",
              overflow: "hidden",
              verticalAlign: "bottom",
              maskImage: "linear-gradient(180deg, transparent 2%, #000 20%, #000 80%, transparent 98%)",
            }}
          >
            <span style={{ visibility: "hidden" }}>{ch}</span>
            {row(whole, -part)}
            {part > 0 ? row(whole + 1, 1 - part) : null}
          </span>
        );
      })}
    </>
  );
};

/** A number, quote, timeline or place card on top of any scene. */
export const Show: React.FC<{ show: ShowScript; from: number; to: number; language: string }> = ({ show, from, to, language }) => {
  const t = useSeconds();
  const { unit, portrait } = useUnit();
  if (t < from - 0.1 || t > to + 0.1) return null;
  const out = 1 - ramp(t, to - 1, to);
  const inAt = (delay: number, d = 1.1) => ramp(t, from + delay, from + delay + d);
  const soft = (a: number) => (a < 1 ? `blur(${(1 - a) * unit * 0.008}px)` : undefined);
  const base: React.CSSProperties = { color: "#fff4e0", textShadow: glow(unit), opacity: out };
  const centre = portrait ? "41%" : "40%";

  if (show.label) {
    return (
      <div style={{ ...base, position: "absolute", left: "9%", right: "9%", top: portrait ? "11%" : "9%", opacity: envelope(t, from, from + 1.2, to - 1, to), fontFamily: CINEMA_SANS, fontWeight: 400, fontSize: unit * 0.041, textAlign: "center" }}>
        {show.label}
      </div>
    );
  }

  // A soft shadow behind the words keeps them readable over any picture.
  const shade = (strength: number) => (
    <AbsoluteFill
      style={{
        opacity: inAt(0, 1.6) * out * strength,
        background: `radial-gradient(ellipse ${portrait ? "95% 42%" : "62% 72%"} at 50% ${portrait ? "42%" : "42%"}, rgba(4,5,10,.86) 0%, rgba(4,5,10,.62) 45%, rgba(4,5,10,0) 100%)`,
      }}
    />
  );

  if (show.number) {
    const { value, decimals = 0, prefix = "", suffix = "", caption } = show.number;
    // Four-digit years read better without a thousands separator.
    const year = decimals === 0 && !suffix && !prefix && value >= 1000 && value <= 2100;
    const fmt = (n: number) => n.toLocaleString(language, { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: !year });
    const length = (prefix + fmt(value) + suffix).length;
    const size = unit * Math.min(0.26, (portrait ? 1.42 : 2.2) / Math.max(length, 1));
    return (
      <AbsoluteFill>
      {shade(0.85)}
      <div style={{ ...base, position: "absolute", left: "7%", right: "7%", top: centre, translate: "0 -50%", textAlign: "center" }}>
        <div style={{ fontFamily: CINEMA_SANS, fontWeight: 300, fontSize: size, lineHeight: 1.2, whiteSpace: "nowrap", opacity: inAt(0), filter: soft(inAt(0)) }}>
          <span style={{ whiteSpace: "pre" }}>{prefix}</span>
          <Rolling text={fmt(value)} progress={(delay) => ramp(t, from + 0.1, from + 2 + delay)} />
          <span style={{ whiteSpace: "pre" }}>{suffix}</span>
        </div>
        {caption ? (
          <div style={{ fontFamily: CINEMA_SERIF, fontSize: unit * 0.045, lineHeight: 1.4, marginTop: unit * 0.018, padding: "0 8%", textWrap: "balance", color: "#f3dfbd", opacity: inAt(0.8) } as React.CSSProperties}>
            {caption}
          </div>
        ) : null}
      </div>
      </AbsoluteFill>
    );
  }

  if (show.quote) {
    const words = show.quote.text.replace(/\n/g, " \n ").split(" ");
    const pace = Math.min(0.16, 2.6 / words.length);
    return (
      <AbsoluteFill>
      {shade(0.6)}
      <div style={{ ...base, position: "absolute", left: portrait ? "10%" : "12%", right: portrait ? "10%" : "12%", top: portrait ? "46%" : "46%", translate: "0 -50%", textAlign: "center" }}>
        <div style={{ fontFamily: CINEMA_SERIF, fontSize: unit * (show.quote.text.length > 90 ? 0.062 : 0.074), lineHeight: 1.38, textWrap: "balance" } as React.CSSProperties}>
          {words.map((w, i) => w === "\n" ? <br key={i} /> : (
            <React.Fragment key={i}>
              <span style={{ display: "inline-block", opacity: inAt(i * pace), filter: soft(inAt(i * pace)) }}>{w}</span>
              {i < words.length - 1 ? " " : ""}
            </React.Fragment>
          ))}
        </div>
        {show.quote.by ? (
          <div style={{ fontFamily: CINEMA_SANS, fontSize: unit * 0.034, marginTop: unit * 0.04, color: "#f0d9b0", opacity: inAt(words.length * pace + 0.5) }}>{show.quote.by}</div>
        ) : null}
      </div>
      </AbsoluteFill>
    );
  }

  if (show.years) {
    const n = show.years.length;
    const pace = (to - from - 3.4) / Math.max(n, 1);
    const head = Math.min(1, Math.max(0, ramp(t, from, from + pace * (n - 0.2)))) * 100;
    return (
      <AbsoluteFill>
      {shade(0.7)}
      <AbsoluteFill style={{ ...base, justifyContent: "center", padding: portrait ? "0 9% 12%" : "0 22% 5%" }}>
        <div style={{ position: "relative" }}>
          <div style={{ position: "absolute", left: unit * 0.012, top: unit * 0.03, bottom: unit * 0.03, width: unit * 0.0022, background: "linear-gradient(180deg, rgba(255,214,150,.85), rgba(255,190,110,.55))", clipPath: `inset(0 0 ${100 - head}% 0)` }} />
          {show.years.map((y, i) => {
            const a = inAt(0.2 + i * pace);
            return (
              <div key={i} style={{ position: "relative", paddingLeft: unit * 0.075, marginBottom: i < n - 1 ? unit * 0.05 : 0, opacity: a, filter: soft(a) }}>
                <div style={{ position: "absolute", left: 0, top: unit * 0.03, width: unit * 0.0262, height: unit * 0.0262, borderRadius: "50%", background: "radial-gradient(circle, #fff3d8 0 24%, rgba(255,190,100,.75) 34%, rgba(255,170,80,0) 72%)", scale: "1.9" }} />
                <div style={{ fontFamily: CINEMA_SANS, fontWeight: 300, fontSize: unit * 0.084, lineHeight: 1.08 }}>{y.year}</div>
                <div style={{ fontFamily: CINEMA_SERIF, fontSize: unit * 0.042, lineHeight: 1.38, color: "#f5e3c4", marginTop: unit * 0.006, textWrap: "pretty" } as React.CSSProperties}>{y.text}</div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
      </AbsoluteFill>
    );
  }
  return null;
};
