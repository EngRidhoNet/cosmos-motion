import { useCurrentFrame, useVideoConfig } from "remotion";

/* =========================================================================
 * COSMOS MOTION — CONTINUOUS MOTION
 * Everything in the cinema layer is a pure function of *seconds*, never of
 * frame numbers. A shot therefore renders identically at 24, 30 or 60 fps and
 * no movement is ever quantised to a frame grid.
 * ========================================================================= */

/** Current time in seconds, relative to the enclosing <Sequence>. */
export const useSeconds = (): number => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return frame / fps;
};

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** C2-continuous ramp: velocity *and* acceleration are zero at both ends. */
export const ramp = (t: number, a: number, b: number): number => {
  const x = clamp01((t - a) / (b - a));
  return x * x * x * (x * (x * 6 - 15) + 10);
};

/** Rises over [a, b], holds, falls over [c, d]. */
export const envelope = (t: number, a: number, b: number, c: number, d: number) =>
  ramp(t, a, b) * (1 - ramp(t, c, d));

/** Keyframe: [seconds, value]. */
export type Key = readonly [number, number];

/**
 * Smooth keyframe track (monotone cubic Hermite, Fritsch–Carlson).
 * Unlike chaining eased segments, velocity stays continuous *through* each
 * key, so a camera never stops and restarts in the middle of a move — and
 * unlike Catmull–Rom, it never overshoots a key.
 */
export const track = (t: number, keys: readonly Key[]): number => {
  const n = keys.length;
  if (n === 0) return 0;
  if (n === 1 || t <= keys[0][0]) return keys[0][1];
  if (t >= keys[n - 1][0]) return keys[n - 1][1];

  const h: number[] = [];
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    h.push(keys[i + 1][0] - keys[i][0]);
    d.push((keys[i + 1][1] - keys[i][1]) / h[i]);
  }
  const m: number[] = [0];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m.push(0);
    else {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      m.push((w1 + w2) / (w1 / d[i - 1] + w2 / d[i]));
    }
  }
  m.push(0);

  let i = 0;
  while (t > keys[i + 1][0]) i++;
  const s = (t - keys[i][0]) / h[i];
  const s2 = s * s;
  const s3 = s2 * s;
  return (
    (2 * s3 - 3 * s2 + 1) * keys[i][1] +
    (s3 - 2 * s2 + s) * h[i] * m[i] +
    (-2 * s3 + 3 * s2) * keys[i + 1][1] +
    (s3 - s2) * h[i] * m[i + 1]
  );
};

/** Deterministic pseudo-random in [0, 1). */
export const rand = (n: number, salt = 0): number => {
  let x = Math.imul((n + 1) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt + 11, 0xc2b2ae35);
  x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d);
  x = Math.imul(x ^ (x >>> 12), 0x297a2d39);
  return ((x ^ (x >>> 15)) >>> 0) / 4294967296;
};

/** Smooth 1D value noise in [-1, 1]; use for wind, candle flicker, drift. */
export const drift = (t: number, salt = 0): number => {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * f * (f * (f * 6 - 15) + 10);
  return mix(rand(i, salt), rand(i + 1, salt), u) * 2 - 1;
};
