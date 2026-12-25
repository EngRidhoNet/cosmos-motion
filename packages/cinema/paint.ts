import { drift, mix, rand } from "./motion";

/* =========================================================================
 * COSMOS MOTION — PAINTED ELEMENTS (Canvas2D)
 * Silhouettes and botany, drawn as clean anti-aliased vector shapes. Light,
 * haze, rim and god rays are added by the shot's shader, not baked in here.
 * ========================================================================= */

type Ctx = CanvasRenderingContext2D;
export type RGB = readonly [number, number, number];
export type Pt = readonly [number, number];

export const rgb = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const mixRgb = (a: RGB, b: RGB, t: number): RGB => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];

/** Point on a cubic Bézier. */
const bez = (p: readonly Pt[], k: number): Pt => {
  const m = 1 - k;
  const a = m * m * m;
  const b = 3 * m * m * k;
  const c = 3 * m * k * k;
  const d = k * k * k;
  return [
    a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0],
    a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1],
  ];
};

/**
 * Tapered stroke along a cubic Bézier, optionally only partly grown.
 * Used for sleeves, stems, roots and leaves.
 */
export const taper = (
  ctx: Ctx,
  p: readonly [Pt, Pt, Pt, Pt],
  width: (k: number) => number,
  grown = 1,
  steps = 26,
) => {
  if (grown <= 0) return;
  const L: Pt[] = [];
  const R: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const k = (i / steps) * grown;
    const a = bez(p, Math.max(0, k - 0.004));
    const b = bez(p, k + 0.004);
    const q = bez(p, k);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l;
    const ny = (b[0] - a[0]) / l;
    const r = width(grown > 0 ? k / grown : 0) / 2;
    L.push([q[0] + nx * r, q[1] + ny * r]);
    R.push([q[0] - nx * r, q[1] - ny * r]);
  }
  ctx.beginPath();
  ctx.moveTo(L[0][0], L[0][1]);
  for (const q of L) ctx.lineTo(q[0], q[1]);
  for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.closePath();
  ctx.fill();
  // round joint, so limbs and stems never start with a square end
  ctx.beginPath();
  ctx.arc(p[0][0], p[0][1], width(0) / 2, 0, Math.PI * 2);
  ctx.fill();
};
export const taperTip = bez;

/** Adds one wheat plant to the current path set. `lean` is in radians. */
const wheatPlant = (
  ctx: Ctx,
  x: number,
  y: number,
  size: number,
  lean: number,
  detail: 0 | 1 | 2,
  stem: string | CanvasGradient,
  ear: string | CanvasGradient,
  px = 1,
) => {
  const tx = x + Math.sin(lean) * size;
  const ty = y - Math.cos(lean) * size;
  const mx = x + Math.sin(lean * 0.25) * size * 0.55;
  const my = y - size * 0.55;
  ctx.strokeStyle = stem;
  ctx.lineWidth = Math.max(0.8 * px, size * 0.013);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(mx, my, tx, ty);
  ctx.stroke();

  const ang = Math.atan2(ty - my, tx - mx);
  const len = size * 0.23;
  const ux = Math.cos(ang);
  const uy = Math.sin(ang);
  ctx.fillStyle = ear;
  ctx.strokeStyle = ear;
  if (detail === 0) {
    ctx.beginPath();
    ctx.ellipse(tx + ux * len * 0.4, ty + uy * len * 0.4, len * 0.55, len * 0.14, ang, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const n = detail === 2 ? 8 : 6;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    const cx = tx + ux * len * k;
    const cy = ty + uy * len * k;
    const s = len * 0.135 * (1 - 0.45 * k * k);
    for (const side of [-1, 1]) {
      const a = ang + side * 0.42;
      const ex = cx + Math.cos(a) * s * 0.9 - uy * side * s * 0.52;
      const ey = cy + Math.sin(a) * s * 0.9 + ux * side * s * 0.52;
      ctx.moveTo(ex + Math.cos(a) * s * 1.25, ey + Math.sin(a) * s * 1.25);
      ctx.ellipse(ex, ey, s * 1.25, s * 0.56, a, 0, Math.PI * 2);
    }
  }
  ctx.fill();
  ctx.lineWidth = Math.max(0.5 * px, size * 0.0032);
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    for (const side of [-1, 1]) {
      const a = ang + side * mix(0.4, 0.1, k);
      const sx = tx + ux * len * k;
      const sy = ty + uy * len * k;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(a) * len * 0.95, sy + Math.sin(a) * len * 0.95);
    }
  }
  ctx.stroke();
};

/** Travelling gusts: neighbours move together, so the field ripples. */
export const wind = (x: number, z: number, t: number) =>
  0.1 * drift(x * 0.9 - t * 0.55 + z * 0.35, 3) +
  0.045 * Math.sin(x * 2.3 - t * 1.5 + z) +
  0.05;

export interface FieldPalette {
  nearStem: RGB;
  nearEar: RGB;
  farStem: RGB;
  farEar: RGB;
}

/** One row of wheat at depth `z` (1 = nearest). */
export const wheatRow = (
  ctx: Ctx,
  o: {
    w: number;
    unit: number;
    baseY: number;
    size: number;
    z: number;
    pan: number;
    t: number;
    seed: number;
    haze: number;
    palette: FieldPalette;
    density?: number;
    part?: { x: number; r: number };
  },
) => {
  const { w, unit, baseY, size, z, pan, t, seed, haze, palette } = o;
  const gap = (size * 0.105) / (o.density ?? 1);
  const shift = (pan * unit) / z;
  const first = Math.floor((shift - size) / gap);
  const last = Math.ceil((shift + w + size) / gap);
  const stemC = mixRgb(palette.nearStem, palette.farStem, haze);
  const earC = mixRgb(palette.nearEar, palette.farEar, haze);
  const stem = ctx.createLinearGradient(0, baseY, 0, baseY - size);
  stem.addColorStop(0, rgb(mixRgb(stemC, [8, 5, 6], 0.55 * (1 - haze))));
  stem.addColorStop(1, rgb(stemC));
  const detail = size > unit * 0.3 ? 2 : size > unit * 0.1 ? 1 : 0;
  for (let i = first; i <= last; i++) {
    const r1 = rand(i, seed);
    const r2 = rand(i, seed + 40);
    const x = i * gap + (r1 - 0.5) * gap * 1.5 - shift;
    let lean = wind(x / unit + shift / unit, z, t) + (r2 - 0.5) * 0.26;
    if (o.part) {
      const d = (x - o.part.x) / o.part.r;
      lean += Math.sign(d || 1) * 0.34 * Math.exp(-d * d);
    }
    const s = size * (0.82 + 0.34 * rand(i, seed + 90));
    const tone = rgb(mixRgb(earC, [255, 214, 140], (rand(i, seed + 7) - 0.4) * 0.3 * (1 - haze * 0.6)));
    wheatPlant(ctx, x, baseY + r2 * size * 0.08, s, lean, detail, stem, tone);
  }
};

const shape = (ctx: Ctx, d: string, fill: string | CanvasGradient) => {
  ctx.fillStyle = fill;
  ctx.fill(new Path2D(d));
};

/**
 * The botanist, seen from behind: fedora, long coat, satchel. Unit height is
 * 100 (feet at y = 0, hat at y = −104). `raise` lifts an ear of wheat.
 */
export const botanist = (
  ctx: Ctx,
  o: { x: number; y: number; h: number; raise: number; sway: number; coat: RGB; ear: RGB },
) => {
  const s = o.h / 100;
  const { coat, raise } = o;
  const dark = rgb(mixRgb(coat, [0, 0, 0], 0.35));
  const mid = rgb(coat);
  const hi = rgb(mixRgb(coat, [120, 84, 58], 0.28));
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(s, s);
  ctx.rotate(o.sway * 0.012);

  // left arm, hand brushing the ears
  ctx.fillStyle = dark;
  taper(ctx, [[-9.4, -79], [-13.4, -71], [-14.6, -61], [-19 - o.sway, -47]], (k) => mix(7.2, 4.0, k));
  ctx.fillStyle = rgb(mixRgb(coat, [150, 104, 78], 0.4));
  taper(ctx, [[-18.8 - o.sway, -47.6], [-19.8 - o.sway, -45], [-21 - o.sway, -43], [-23 - o.sway, -41.4]], (k) => mix(3.6, 1.6, k));

  // trousers, mostly hidden by the crop
  shape(ctx, "M-8 -34 L-1 -34 L-1.6 0 L-7.4 0 Z M8 -34 L1 -34 L1.6 0 L7.4 0 Z", dark);

  // coat
  const g = ctx.createLinearGradient(-15, 0, 15, 0);
  g.addColorStop(0, dark);
  g.addColorStop(0.45, mid);
  g.addColorStop(0.62, hi);
  g.addColorStop(1, dark);
  shape(
    ctx,
    "M-4.4 -86 C-6.6 -84.4 -10 -83.6 -11.6 -80.4 C-12.8 -77 -12.2 -71 -11.6 -65 C-11 -59 -11.2 -55 -11.6 -50 C-12.2 -42 -14.6 -32 -16 -22 C-10 -19.6 -4.6 -19 -0.6 -19.2 L0 -26 L0.6 -19.2 C4.6 -19 10 -19.6 16 -22 C14.6 -32 12.2 -42 11.6 -50 C11.2 -55 11 -59 11.6 -65 C12.2 -71 12.8 -77 11.6 -80.4 C10 -83.6 6.6 -84.4 4.4 -86 Z",
    g,
  );
  // back seam, belt and satchel strap
  ctx.strokeStyle = rgb(mixRgb(coat, [0, 0, 0], 0.6), 0.75);
  ctx.lineWidth = 0.5;
  ctx.stroke(new Path2D("M0 -82 C0.5 -66 0.2 -44 0 -26"));
  ctx.lineWidth = 1.5;
  ctx.stroke(new Path2D("M-11.6 -54.5 C-4 -53.2 4 -53.2 11.6 -54.5"));
  ctx.strokeStyle = rgb([44, 25, 17]);
  ctx.lineWidth = 1.7;
  ctx.stroke(new Path2D("M8.4 -84 C2 -72 -6 -60 -13 -48"));
  shape(ctx, "M-20 -49.5 C-19 -51 -10 -50.6 -8.6 -49 C-7.8 -44 -8 -38 -9 -35.4 C-12 -34.2 -18 -34.6 -20 -36 C-21 -40 -21 -45.6 -20 -49.5 Z", rgb([52, 30, 20]));
  shape(ctx, "M-20 -49.5 C-19 -51 -10 -50.6 -8.6 -49 C-9 -45.4 -11 -43.2 -14.4 -43 C-17.8 -43.2 -19.6 -45.6 -20 -49.5 Z", rgb([74, 44, 28]));

  // right arm raising a single ear of wheat towards the light
  const ex = mix(14.6, 19.2, raise);
  const ey = mix(-61, -70, raise);
  const hx = mix(17.5, 21.5, raise);
  const hy = mix(-47, -86.5, raise);
  ctx.fillStyle = mid;
  taper(ctx, [[9.2, -79.4], [mix(12.6, 14, raise), -77], [ex, ey - 3], [ex, ey]], (k) => mix(7.2, 5.6, k));
  taper(ctx, [[ex, ey], [mix(ex, hx, 0.3), mix(ey, hy, 0.3)], [mix(ex, hx, 0.7), mix(ey, hy, 0.7)], [hx, hy]], (k) => mix(5.6, 3.7, k));
  ctx.beginPath();
  ctx.arc(ex, ey, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgb(mixRgb(coat, [170, 116, 84], 0.5));
  ctx.beginPath();
  ctx.ellipse(hx + 0.3, hy - 2.2 * (raise * 2 - 1), 1.75, 2.9, 0.18, 0, Math.PI * 2);
  ctx.ellipse(hx - 1.2, hy - 2.6 * (raise * 2 - 1), 0.8, 1.9, -0.5, 0, Math.PI * 2);
  ctx.fill();
  const e = rgb(o.ear);
  wheatPlant(ctx, hx, hy + 1, 23, mix(0.62, 0.16, raise) + o.sway * 0.03, 2, e, e, 1 / s);

  // neck, collar, head, fedora
  shape(ctx, "M-3.2 -92 L3.2 -92 L4 -84 L-4 -84 Z", rgb(mixRgb(coat, [140, 92, 66], 0.42)));
  shape(ctx, "M-5.4 -84 C-5.6 -87.4 -3.4 -88.8 0 -88.8 C3.4 -88.8 5.6 -87.4 5.4 -84 C2 -82.6 -2 -82.6 -5.4 -84 Z", mid);
  shape(ctx, "M-4.7 -96.4 C-4.9 -91.4 -3 -88.6 0 -88.6 C3 -88.6 4.9 -91.4 4.7 -96.4 Z", rgb([40, 26, 20]));
  shape(ctx, "M-5.2 -96.4 C-5.4 -101 -4.6 -104.6 -2.4 -104.8 C-1 -104.8 -0.6 -103.8 0 -103.8 C0.6 -103.8 1 -104.8 2.4 -104.8 C4.6 -104.6 5.4 -101 5.2 -96.4 Z", rgb([50, 32, 24]));
  shape(ctx, "M-5.25 -98.4 C-2 -97.4 2 -97.4 5.25 -98.4 L5.2 -96 C2 -95 -2 -95 -5.2 -96 Z", rgb([24, 14, 12]));
  shape(ctx, "M-9.4 -96.8 C-7 -97.4 -5.4 -96.8 -5 -96.4 C-2 -95.4 2 -95.4 5 -96.4 C5.4 -96.8 7 -97.4 9.4 -96.8 C7.8 -94.6 3.6 -93.8 0 -93.8 C-3.6 -93.8 -7.8 -94.6 -9.4 -96.8 Z", rgb([42, 26, 20]));
  ctx.restore();
};

/** Adult and child from behind, hand in hand. Unit height as `botanist`. */
export const stargazers = (ctx: Ctx, x: number, y: number, h: number, c: RGB, breathe: number) => {
  const s = h / 100;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = rgb(c);
  const person = (ox: number, k: number, tilt: number, dress: boolean) => {
    ctx.save();
    ctx.translate(ox, 0);
    ctx.scale(k, k);
    ctx.fill(
      new Path2D(
        dress
          ? "M-3.4 -80 C-8 -78.6 -10 -76 -10 -70 C-9.6 -62 -8.6 -56 -9.6 -48 C-11 -38 -13.6 -30 -15 -20 C-6 -17 6 -17 15 -20 C13.6 -30 11 -38 9.6 -48 C8.6 -56 9.6 -62 10 -70 C10 -76 8 -78.6 3.4 -80 Z"
          : "M-3.4 -84 C-6.4 -82.4 -9.8 -81 -10.6 -76 C-10.8 -67 -9.8 -60 -9.6 -52 C-9.8 -44 -11 -36 -11.6 -28 L11.6 -28 C11 -36 9.8 -44 9.6 -52 C9.8 -60 10.8 -67 10.6 -76 C9.8 -81 6.4 -82.4 3.4 -84 Z",
      ),
    );
    ctx.fill(new Path2D("M-8.4 -30 L-1 -30 L-1.8 0 L-7.4 0 Z M8.4 -30 L1 -30 L1.8 0 L7.4 0 Z"));
    ctx.translate(0, -83.6 + breathe * 0.25);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.ellipse(0, -6.4, 5.4, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-3.1, -4, 6.2, 8);
    if (dress) {
      ctx.beginPath();
      ctx.ellipse(0, -5, 6.6, 7.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fill(new Path2D("M-6.4 -5 C-7 2 -5 7 -3 8 L3 8 C5 7 7 2 6.4 -5 Z"));
    }
    ctx.restore();
  };
  person(-9, 1, 0.05, false);
  person(16, 0.7, -0.12, true);
  taper(ctx, [[-0.6, -78], [3.2, -68], [3.8, -58], [6, -48]], (k) => mix(6.4, 3.6, k));
  taper(ctx, [[10.4, -53.6], [8.6, -52], [7.4, -50], [6, -48]], (k) => mix(3.6, 2.8, k));
  taper(ctx, [[-17.6, -78], [-21, -68], [-21.4, -58], [-20.4, -46]], (k) => mix(6.4, 3.6, k));
  taper(ctx, [[21.4, -53.6], [24.2, -46], [24.8, -39], [24, -33]], (k) => mix(3.6, 2.2, k));
  ctx.restore();
};

/**
 * Outrigger canoe under a crab-claw sail. (x, y) is the waterline amidships,
 * `size` the height of the sail.
 */
export const sailingCanoe = (ctx: Ctx, x: number, y: number, size: number, heel: number, t: number) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heel);
  ctx.scale(size, size);
  const belly = 0.05 + 0.012 * drift(t * 0.7, 21);
  // far float and its booms
  ctx.fillStyle = "rgb(46,34,27)";
  ctx.beginPath();
  ctx.moveTo(-0.36, -0.035);
  ctx.quadraticCurveTo(-0.02, 0.0, 0.34, -0.04);
  ctx.quadraticCurveTo(0, -0.045, -0.36, -0.035);
  ctx.fill();
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgb(58,42,32)";
  ctx.lineWidth = 0.011;
  for (const bx of [-0.17, 0.15]) {
    ctx.beginPath();
    ctx.moveTo(bx, -0.075);
    ctx.quadraticCurveTo(bx + 0.03, -0.1, bx + 0.05, -0.03);
    ctx.stroke();
  }
  // sail: two curved spars meeting at the bow
  const sail = ctx.createLinearGradient(-0.3, -0.9, 0.35, -0.1);
  sail.addColorStop(0, "rgb(226,186,132)");
  sail.addColorStop(0.55, "rgb(190,134,84)");
  sail.addColorStop(1, "rgb(140,88,54)");
  ctx.fillStyle = sail;
  ctx.beginPath();
  ctx.moveTo(-0.3, -0.13);
  ctx.bezierCurveTo(-0.33, -0.5, -0.2, -0.82, 0.02, -1.0);
  ctx.quadraticCurveTo(0.06 + belly, -0.62, 0.4, -0.33);
  ctx.bezierCurveTo(0.16, -0.17, -0.1, -0.12, -0.3, -0.13);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = "rgba(92,54,32,.42)";
  ctx.lineWidth = 0.0045;
  for (let i = 1; i < 8; i++) {
    const k = i / 8;
    ctx.beginPath();
    ctx.moveTo(-0.3, -0.13);
    ctx.quadraticCurveTo(-0.12 + k * 0.1 + belly, -0.62 + k * 0.32, 0.02 + 0.38 * k, -1 + 0.67 * k);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = "rgb(50,34,25)";
  ctx.lineWidth = 0.014;
  ctx.beginPath();
  ctx.moveTo(-0.3, -0.13);
  ctx.bezierCurveTo(-0.33, -0.5, -0.2, -0.82, 0.02, -1.0);
  ctx.moveTo(-0.3, -0.13);
  ctx.bezierCurveTo(-0.1, -0.12, 0.16, -0.17, 0.4, -0.33);
  ctx.stroke();
  ctx.lineWidth = 0.012;
  ctx.beginPath();
  ctx.moveTo(-0.03, -0.08);
  ctx.lineTo(-0.1, -0.76);
  ctx.stroke();
  // crew
  ctx.fillStyle = "rgb(34,24,20)";
  for (const [px, s] of [[0.3, 1], [0.13, 0.86], [-0.12, 0.84]]) {
    ctx.beginPath();
    ctx.ellipse(px, -0.112 * s - 0.052, 0.024 * s, 0.05 * s, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px - 0.004, -0.2 * s - 0.03, 0.0175 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // steering oar
  ctx.strokeStyle = "rgb(44,31,24)";
  ctx.lineWidth = 0.009;
  ctx.beginPath();
  ctx.moveTo(0.3, -0.16);
  ctx.lineTo(0.47, 0.01);
  ctx.stroke();
  // hull with upswept ends
  const hull = ctx.createLinearGradient(0, -0.12, 0, 0.03);
  hull.addColorStop(0, "rgb(120,74,46)");
  hull.addColorStop(1, "rgb(38,26,21)");
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(-0.52, -0.185);
  ctx.quadraticCurveTo(-0.4, -0.085, -0.2, -0.082);
  ctx.lineTo(0.22, -0.082);
  ctx.quadraticCurveTo(0.4, -0.085, 0.5, -0.175);
  ctx.quadraticCurveTo(0.44, 0.01, 0.26, 0.022);
  ctx.lineTo(-0.26, 0.022);
  ctx.quadraticCurveTo(-0.46, 0.005, -0.52, -0.185);
  ctx.fill();
  // the sea closes over the keel along a moving waterline
  ctx.rotate(-heel);
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.moveTo(-0.8, 0.2);
  for (let i = 0; i <= 48; i++) {
    const k = -0.8 + (1.6 * i) / 48;
    ctx.lineTo(k, -0.004 + 0.007 * Math.sin(k * 17 + t * 1.6) + 0.004 * Math.sin(k * 41 - t * 2.3));
  }
  ctx.lineTo(0.8, 0.2);
  ctx.fill();
  // and carries the shadow of the hull and sail
  ctx.globalCompositeOperation = "destination-over";
  for (const [rx, ry, al] of [[0.5, 0.05, 0.5], [0.34, 0.16, 0.26]]) {
    ctx.save();
    ctx.translate(0.01 * Math.sin(t * 1.3), ry * 0.55);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(10,9,14,${al})`);
    g.addColorStop(0.6, `rgba(10,9,14,${al * 0.55})`);
    g.addColorStop(1, "rgba(10,9,14,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  ctx.restore();
};
