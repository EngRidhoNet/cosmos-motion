import React, { useMemo } from "react";
import { Painter, ShaderCanvas } from "../ShaderCanvas";
import { mixRgb, RGB, rgb, taper } from "../paint";
import { drift, mix, rand, track, useSeconds } from "../motion";

const SHADER = `
uniform vec2 uCandle; uniform float uFlame, uLean, uScale, uTableY; uniform vec2 uMouth;
vec3 lin(vec4 p){ return pow(p.rgb/max(p.a,1e-3),vec3(2.2)); }
vec3 shade(vec2 frag){
  vec2 uv=toUv(frag), tc=frag/uRes, asp=vec2(min(uRes.x,uRes.y))/uRes;
  vec3 fire=vec3(1.,.50,.17); vec3 cold=vec3(.10,.19,.36);
  vec2 L=uCandle-uv; float d=length(L)/uScale;
  // --- shelves, out in the dark, with the sitter's soft shadow
  vec4 b=vec4(0.); for(int i=0;i<10;i++){ float k=float(i)+.5,r=sqrt(k/10.)*.0022,a=k*2.4; b+=texture(uPaint0,tc+vec2(cos(a),sin(a))*r*asp); } b/=10.;
  float fall=uFlame*1.15/(1.+pow(d/.21,2.));
  float occ=0.; vec2 st=L/16.;
  float j=hash1(frag+fract(uTime)*29.);
  for(float i=0.;i<16.;i++){ vec2 q=uv+st*(i+j); vec2 cq=q-uCandle; float al=texture(uPaint1,(q*min(uRes.x,uRes.y)+.5*uRes)/uRes).a; occ+=al*step(uTableY+.004,q.y)*smoothstep(.03,.07,length(cq)); }
  float sh=exp(-occ*.42);
  vec3 c=lin(b)*(fire*fall*sh*1.5+cold*.045);
  // --- sitter and table
  vec4 p=texture(uPaint1,tc); vec2 dir=normalize(L+1e-4);
  // how open each point is towards the flame: a cheap, smooth terminator
  float face=0.; for(float i=1.;i<=14.;i++){ float k=i/14.; face+=(1.-texture(uPaint1,tc+dir*(.004+.085*k*k)*uScale*asp).a)*(1.25-.7*k); }
  face*=1.95/14.;
  float table=smoothstep(uTableY+.006,uTableY-.030,uv.y);
  float lit=mix(.17+face*.95,.62,table);
  float ff=uFlame*1.7/(1.+pow(d/.155,2.));
  vec3 alb=lin(p);
  vec3 body=alb*(fire*ff*lit*1.5+cold*.05);
  // cold moonlight along the back
  float back=1.-texture(uPaint1,tc+vec2(-.7,.7)*.0065*uScale*asp).a;
  body+=alb*vec3(.16,.32,.62)*back*(1.-table)*.55;
  c=mix(c,body,p.a);
  // --- flame
  vec2 f=(uv-uCandle)/uScale; f.x-=uLean*f.y*2.2; float fy=(f.y+.020)/.058;
  float w=.0098*sqrt(max(fy,0.))*(1.-fy)*2.2; float fl=smoothstep(1.,.35,abs(f.x)/max(w,1e-4))*step(0.,fy)*step(fy,1.);
  c+=mix(vec3(1.,.42,.08),vec3(1.,.86,.52),smoothstep(.95,.15,fy))*fl*4.2*uFlame;
  c+=vec3(.05,.12,.55)*exp(-pow(length((f+vec2(0.,.017))*vec2(1.,1.5))/.0065,2.))*.7;
  c+=fire*uFlame*(.00042/(d*d+.0011)+.052*exp(-d*8.5));
  // --- breath condensing in the frozen room
  float cyc=fract(uTime/4.2), age=cyc*4.2;
  vec2 m=(uv-uMouth)/uScale-vec2(.035+.055*(1.-exp(-age*1.3)),.004+.020*age);
  float puff=exp(-dot(m*vec2(1.,1.5),m*vec2(1.,1.5))/(.0007+.0011*age))*smoothstep(0.,.7,age)*(1.-smoothstep(1.2,3.4,age));
  puff*=.35+1.3*smoothstep(.3,.7,fbm3(vec3((uv-uMouth)/uScale*20.-vec2(age*.5,age*.8),uTime*.35)));
  c+=mix(vec3(.16,.22,.32),fire,.45)*puff*.32;
  // --- motes
  for(float i=0.;i<3.;i++){ vec2 g=(uv+vec2(uTime*.006,-uTime*.004*(i+1.)))*(7.+4.*i)+i*5.; vec3 h=hash3(floor(g)+i*13.); vec2 q=fract(g)-.5-(h.xy-.5)*.7-.1*vec2(sin(uTime*.5+h.x*30.),cos(uTime*.4+h.y*30.)); float s=length(q)/(7.+4.*i); c+=fire*step(.55,h.z)*exp(-s*s/.0000032)*.5*exp(-d*4.5); }
  return c;
}`;

type Ctx = CanvasRenderingContext2D;
const SEEDS: RGB[] = [
  [206, 156, 84], [232, 214, 170], [150, 84, 50], [190, 120, 66], [118, 98, 58], [224, 190, 120],
];

/** Shelves of the collection, unit coordinates, y down. */
const shelves = (ctx: Ctx) => {
  ctx.fillStyle = "rgb(58,42,32)";
  ctx.fillRect(-1.4, -1.5, 2.8, 2.6);
  const SH = 0.132;
  const CW = 0.262;
  for (let r = -9; r < 5; r++) {
    const floor = r * SH;
    ctx.fillStyle = "rgb(30,21,17)";
    ctx.fillRect(-1.4, floor - SH, 2.8, SH);
    for (let c = -5; c < 5; c++) {
      const x0 = c * CW + 0.03;
      const id = (r + 20) * 31 + c + 9;
      let x = x0 + 0.018;
      let k = 0;
      while (x < x0 + CW - 0.052) {
        const s = id * 17 + k++;
        const kind = rand(s, 1);
        const seed = SEEDS[Math.floor(rand(s, 2) * SEEDS.length)];
        if (kind < 0.52) {
          const w = 0.036 + rand(s, 3) * 0.014;
          const h = 0.064 + rand(s, 4) * 0.03;
          const y = floor - h;
          ctx.fillStyle = "rgb(112,116,108)";
          ctx.beginPath();
          ctx.roundRect(x, y, w, h, 0.007);
          ctx.fill();
          const lv = h * (0.52 + rand(s, 5) * 0.3);
          const g = ctx.createLinearGradient(x, 0, x + w, 0);
          g.addColorStop(0, rgb(mixRgb(seed, [20, 10, 6], 0.5)));
          g.addColorStop(0.55, rgb(seed));
          g.addColorStop(1, rgb(mixRgb(seed, [20, 10, 6], 0.35)));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.roundRect(x + 0.003, floor - lv, w - 0.006, lv - 0.003, 0.005);
          ctx.fill();
          ctx.fillStyle = rgb(mixRgb(seed, [255, 240, 210], 0.35), 0.55);
          for (let q = 0; q < 16; q++) {
            ctx.beginPath();
            ctx.ellipse(x + 0.005 + rand(s * 40 + q, 1) * (w - 0.01), floor - 0.005 - rand(s * 40 + q, 2) * (lv - 0.009), 0.0019, 0.0011, rand(q, s) * 3, 0, 7);
            ctx.fill();
          }
          ctx.fillStyle = "rgb(214,200,166)";
          ctx.fillRect(x + w * 0.16, floor - h * 0.44, w * 0.68, h * 0.2);
          ctx.fillStyle = "rgb(92,72,56)";
          ctx.fillRect(x + w * 0.24, floor - h * 0.38, w * 0.5, 0.0016);
          ctx.fillRect(x + w * 0.24, floor - h * 0.32, w * 0.36, 0.0016);
          ctx.fillStyle = "rgb(128,92,56)";
          ctx.beginPath();
          ctx.roundRect(x + w * 0.1, y - 0.009, w * 0.8, 0.012, 0.003);
          ctx.fill();
          ctx.fillStyle = "rgba(235,240,230,0.34)";
          ctx.fillRect(x + w * 0.8, y + 0.008, 0.0028, h - 0.018);
          x += w + 0.007;
        } else if (kind < 0.86) {
          const w = 0.05 + rand(s, 3) * 0.022;
          const n = 2 + Math.floor(rand(s, 4) * 2);
          for (let q = 0; q < n; q++) {
            const bh = 0.026;
            const dx = (rand(s, 10 + q) - 0.5) * 0.005;
            ctx.fillStyle = rgb(mixRgb([126, 92, 62], [92, 88, 78], rand(s, 20 + q)));
            ctx.fillRect(x + dx, floor - (q + 1) * bh, w, bh - 0.0022);
            ctx.fillStyle = "rgb(206,192,158)";
            ctx.fillRect(x + dx + w * 0.26, floor - (q + 1) * bh + 0.006, w * 0.48, 0.011);
          }
          x += w + 0.008;
        } else {
          ctx.strokeStyle = "rgb(176,132,72)";
          ctx.lineWidth = 0.0016;
          for (let q = 0; q < 7; q++) {
            const a = (q - 3) * 0.062;
            ctx.beginPath();
            ctx.moveTo(x + 0.022 - Math.sin(a) * 0.022, floor);
            ctx.lineTo(x + 0.022 + Math.sin(a) * 0.09, floor - 0.072);
            ctx.stroke();
            ctx.fillStyle = "rgb(204,152,82)";
            ctx.beginPath();
            ctx.ellipse(x + 0.022 + Math.sin(a) * 0.108, floor - 0.083 + Math.abs(q - 3) * 0.003, 0.0029, 0.0125, a * 1.3, 0, 7);
            ctx.fill();
          }
          x += 0.05;
        }
      }
      ctx.fillStyle = "rgb(98,68,46)";
      ctx.fillRect(c * CW, floor - SH, 0.024, SH);
    }
    const g = ctx.createLinearGradient(0, floor - SH, 0, floor - SH + 0.03);
    g.addColorStop(0, "rgba(8,5,5,0.85)");
    g.addColorStop(1, "rgba(8,5,5,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-1.4, floor - SH, 2.8, 0.03);
    ctx.fillStyle = "rgb(122,86,56)";
    ctx.fillRect(-1.4, floor - 0.001, 2.8, 0.0105);
    ctx.fillStyle = "rgb(66,46,33)";
    ctx.fillRect(-1.4, floor + 0.0065, 2.8, 0.004);
  }
};

/** The guardian of the seeds, in profile, bundled against the cold. */
const guardian = (ctx: Ctx, breathe: number, nod: number) => {
  const fill = (d: string, c: RGB | CanvasGradient) => {
    ctx.fillStyle = Array.isArray(c) ? rgb(c as RGB) : (c as CanvasGradient);
    ctx.fill(new Path2D(d));
  };
  ctx.save();
  ctx.translate(0, breathe * 0.35);
  const g = ctx.createLinearGradient(-34, 0, 12, 0);
  g.addColorStop(0, "rgb(62,54,50)");
  g.addColorStop(0.7, "rgb(104,88,74)");
  g.addColorStop(1, "rgb(126,104,84)");
  fill("M-36 40 C-40 14 -38 -12 -30 -26 C-25 -35 -17 -41 -9 -42 C-2 -42 5 -38 8 -31 C11 -22 11 -8 12 40 Z", g);
  // folds of the coat
  ctx.strokeStyle = "rgba(36,28,26,0.55)";
  ctx.lineWidth = 0.7;
  for (const d of ["M-24 -28 C-21 -18 -21 -6 -25 8", "M3 -30 C5 -20 4 -10 2 0", "M-12 -20 C-8 -12 -8 -4 -12 6"]) ctx.stroke(new Path2D(d));
  // shawl
  fill("M-17 -40 C-14 -46 -6 -48.5 2 -45 C7.4 -42.6 9 -38 7.6 -34.6 C2 -31 -10 -31.4 -17 -35.4 C-18 -37 -18 -38.6 -17 -40 Z", [136, 70, 52]);
  ctx.strokeStyle = "rgba(70,30,24,0.7)";
  for (const d of ["M-16 -38 C-8 -34.6 0 -34.6 7.4 -37", "M-13 -42 C-6 -38.6 1 -38.6 7 -41"]) ctx.stroke(new Path2D(d));
  ctx.restore();

  ctx.save();
  ctx.translate(-3, -44 + breathe * 0.4);
  ctx.rotate(0.2 + nod);
  // face, moustache and beard
  fill("M-7 2 C-8 -5 -7 -13 0 -14 C5 -14.4 8.4 -12.6 8.8 -10 C8.6 -8.8 9 -8 9.8 -6.8 C10.8 -5.2 12.6 -3.4 12.3 -2.5 C12 -1.7 10.4 -1.8 10 -1.5 C10.3 -0.6 10.2 0.4 9.6 1.2 C9.4 3 8 5 4 5.4 L-5 5.6 Z", [206, 156, 120]);
  fill("M-3.6 -3.4 C-1 -1.4 3 -0.8 6 -1.6 C8.4 -2.2 10.2 -2 10.6 -1.2 C10.8 0 10.4 1 10.3 1.8 C10.8 5 9.4 9.2 5.4 10.8 C1 11.6 -4 8.6 -5.4 4 Z", [176, 166, 154]);
  ctx.strokeStyle = "rgba(96,88,82,0.5)";
  ctx.lineWidth = 0.4;
  for (const d of ["M0 1 C1 4 2 7 4 9.6", "M4 0.6 C5 4 5.6 6.6 6.4 9", "M7.6 1 C8 3.6 8 5.6 7.8 7.6"]) ctx.stroke(new Path2D(d));
  // brow, closed eye, spectacles
  ctx.strokeStyle = "rgb(64,42,34)";
  ctx.lineWidth = 0.75;
  ctx.stroke(new Path2D("M5.4 -9.6 C6.6 -10.4 8 -10.2 8.8 -9.4"));
  ctx.lineWidth = 0.55;
  ctx.stroke(new Path2D("M5.8 -6.9 C6.6 -6.3 7.8 -6.3 8.6 -6.9"));
  ctx.strokeStyle = "rgb(150,118,72)";
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.ellipse(7.5, -6.6, 2.0, 2.35, 0.05, 0, Math.PI * 2);
  ctx.moveTo(5.5, -6.8);
  ctx.lineTo(-1.5, -7.6);
  ctx.stroke();
  // fur hat with ear flap
  fill("M-9.4 -8 C-11.4 -17 -8 -24.6 0 -25 C6.4 -25 9.8 -20.6 9.6 -13.6 C5 -12 -4 -9.4 -9.4 -8 Z", [92, 70, 54]);
  fill("M-10 -9 C-11 -13 -9.6 -15 -6.4 -15.6 C-1 -17.6 5 -18.6 9 -17.6 C11.6 -16.6 11.6 -12.4 9.4 -11.2 C5.4 -10.4 2.6 -9.8 1 -8.8 C1.8 -4 1 1.4 -1.6 4.4 C-4 6 -8 5.4 -8.8 3 C-9.4 -1 -9.4 -5 -10 -9 Z", [122, 94, 70]);
  ctx.strokeStyle = "rgba(60,42,32,0.55)";
  ctx.lineWidth = 0.45;
  for (let i = 0; i < 26; i++) {
    const k = i / 25;
    const x = mix(-9, 9.6, k);
    const y = mix(-12, -14.4, k);
    ctx.beginPath();
    ctx.moveTo(x, y + (rand(i, 3) - 0.5) * 4);
    ctx.lineTo(x + 0.9, y + 1.5 + (rand(i, 3) - 0.5) * 4);
    ctx.stroke();
  }
  ctx.restore();

  // near arm resting on the table, hands around the seeds
  ctx.save();
  ctx.translate(0, breathe * 0.15);
  ctx.fillStyle = "rgb(94,80,69)";
  taper(ctx, [[-15, -31], [-17, -18], [-13, -8], [-3, -4.6]], (k) => mix(14.5, 10.6, k));
  ctx.fillStyle = "rgb(108,91,76)";
  taper(ctx, [[-7, -5], [2, -4.4], [10, -4.6], [18.5, -5]], (k) => mix(10.6, 6.6, k));
  ctx.fillStyle = "rgb(92,60,46)";
  taper(ctx, [[17, -5], [18.5, -5], [19.6, -5], [21, -5]], () => 6.8);
  ctx.restore();
  ctx.fillStyle = "rgb(206,154,116)";
  ctx.fill(new Path2D("M20.6 -7.8 C23 -9.2 26.6 -9.4 29.4 -8 C31.6 -6.8 33.6 -5 34 -3.4 C33.6 -2.4 32 -2.8 31 -3.4 C29.6 -2 27 -1 24 -1 C22 -1.2 20.8 -2.6 20.6 -4 Z"));
  ctx.strokeStyle = "rgba(120,72,48,0.7)";
  ctx.lineWidth = 0.4;
  for (const d of ["M26 -7.2 C28.6 -6.4 30.6 -5 31.6 -3.6", "M24.4 -5.4 C27 -4.8 29 -3.8 30 -2.8"]) ctx.stroke(new Path2D(d));
};

const CANDLE = { x: 0.185, y: -0.112 };
const TABLE = 0.16;

const table = (ctx: Ctx) => {
  const g = ctx.createLinearGradient(0, TABLE, 0, TABLE + 0.075);
  g.addColorStop(0, "rgb(150,104,66)");
  g.addColorStop(1, "rgb(112,74,46)");
  ctx.fillStyle = g;
  ctx.fillRect(-1.2, TABLE, 2.4, 0.075);
  ctx.strokeStyle = "rgba(70,42,26,0.45)";
  ctx.lineWidth = 0.0014;
  for (let i = 0; i < 9; i++) {
    const y = TABLE + 0.006 + i * 0.0077;
    ctx.beginPath();
    ctx.moveTo(-1.2, y);
    for (let k = 0; k <= 40; k++) ctx.lineTo(-1.2 + k * 0.06, y + (rand(k, i) - 0.5) * 0.0018);
    ctx.stroke();
  }
  ctx.fillStyle = "rgb(64,42,29)";
  ctx.fillRect(-1.2, TABLE + 0.075, 2.4, 0.022);
  const f = ctx.createLinearGradient(0, TABLE + 0.095, 0, TABLE + 0.42);
  f.addColorStop(0, "rgb(44,29,21)");
  f.addColorStop(1, "rgb(10,7,7)");
  ctx.fillStyle = f;
  ctx.fillRect(-1.2, TABLE + 0.095, 2.4, 1.2);
};

const grain = (ctx: Ctx, x: number, y: number, a: number, c: RGB, s = 1) => {
  ctx.fillStyle = rgb(c);
  ctx.beginPath();
  ctx.ellipse(x, y, 0.0056 * s, 0.003 * s, a, 0, Math.PI * 2);
  ctx.fill();
};

const still = (ctx: Ctx) => {
  // seed tray with labelled packets
  ctx.fillStyle = "rgb(132,92,58)";
  ctx.beginPath();
  ctx.moveTo(0.262, TABLE - 0.052);
  ctx.lineTo(0.478, TABLE - 0.052);
  ctx.lineTo(0.466, TABLE + 0.022);
  ctx.lineTo(0.27, TABLE + 0.022);
  ctx.fill();
  for (let i = 0; i < 7; i++) {
    ctx.save();
    ctx.translate(0.278 + i * 0.028, TABLE - 0.05);
    ctx.rotate((rand(i, 4) - 0.5) * 0.16);
    ctx.fillStyle = rgb(mixRgb([226, 208, 168], [188, 162, 120], rand(i, 6)));
    ctx.fillRect(-0.011, -0.04, 0.026, 0.05);
    ctx.fillStyle = "rgb(110,84,62)";
    ctx.fillRect(-0.006, -0.03, 0.016, 0.0018);
    ctx.fillRect(-0.006, -0.024, 0.011, 0.0018);
    ctx.restore();
  }
  ctx.fillStyle = "rgb(154,110,70)";
  ctx.fillRect(0.262, TABLE - 0.054, 0.216, 0.008);
  ctx.fillStyle = "rgb(108,72,45)";
  ctx.fillRect(0.267, TABLE - 0.044, 0.203, 0.066);
  ctx.fillStyle = "rgb(222,206,166)";
  ctx.fillRect(0.33, TABLE - 0.027, 0.08, 0.03);
  ctx.fillStyle = "rgb(104,78,58)";
  ctx.fillRect(0.34, TABLE - 0.019, 0.058, 0.002);
  ctx.fillRect(0.34, TABLE - 0.011, 0.04, 0.002);

  // candle and dish
  const cx = CANDLE.x;
  ctx.fillStyle = "rgb(120,96,62)";
  ctx.beginPath();
  ctx.ellipse(cx, TABLE + 0.026, 0.05, 0.0125, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgb(84,64,42)";
  ctx.beginPath();
  ctx.ellipse(cx, TABLE + 0.0235, 0.036, 0.0075, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(0, CANDLE.y + 0.025, 0, TABLE + 0.024);
  g.addColorStop(0, "rgb(255,226,176)");
  g.addColorStop(0.3, "rgb(236,196,146)");
  g.addColorStop(1, "rgb(188,152,116)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - 0.0165, TABLE + 0.022);
  ctx.lineTo(cx - 0.0155, CANDLE.y + 0.032);
  ctx.quadraticCurveTo(cx, CANDLE.y + 0.024, cx + 0.0155, CANDLE.y + 0.03);
  ctx.lineTo(cx + 0.0165, TABLE + 0.022);
  ctx.quadraticCurveTo(cx, TABLE + 0.029, cx - 0.0165, TABLE + 0.022);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx + 0.0145, CANDLE.y + 0.068, 0.0044, 0.034, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgb(30,18,12)";
  ctx.fillRect(cx - 0.0012, CANDLE.y + 0.012, 0.0024, 0.017);

  // loose grain on the table: priceless, uneaten
  for (let i = 0; i < 120; i++) {
    const a = rand(i, 30) * Math.PI * 2;
    const r = Math.sqrt(rand(i, 31));
    const x = 0.062 + Math.cos(a) * r * 0.062;
    const y = TABLE + 0.034 + Math.sin(a) * r * 0.013 - (1 - r) * 0.013;
    grain(ctx, x, y, rand(i, 32) * 3, mixRgb([232, 178, 92], [178, 112, 54], rand(i, 33)));
  }
  for (let i = 0; i < 26; i++) {
    grain(ctx, -0.12 + rand(i, 41) * 0.44, TABLE + 0.022 + rand(i, 42) * 0.044, rand(i, 43) * 3, [214, 156, 82]);
  }
};

/** A candle, a frozen room, and a life's work nobody will eat. */
export const SeedVault: React.FC<{ duration: number }> = ({ duration: e }) => {
  const t = useSeconds();
  const camAt = (s: number) => ({
    z: track(s, [[-1, 1.0], [e + 1, 1.17]]),
    x: track(s, [[-1, -0.035], [e + 1, 0.03]]),
    y: 0.12,
  });

  const painters = useMemo<Painter[]>(() => {
    const cam = (ctx: Ctx, s: number, w: number, h: number, depth: number) => {
      const unit = Math.min(w, h);
      const c = camAt(s);
      const z = 1 + (c.z - 1) * depth;
      ctx.setTransform(unit * z, 0, 0, unit * z, w / 2 - c.x * depth * unit * z, h / 2 - c.y * unit);
    };
    return [
      (ctx, { t: s, w, h }) => {
        cam(ctx, s, w, h, 0.45);
        shelves(ctx);
      },
      (ctx, { t: s, w, h }) => {
        cam(ctx, s, w, h, 1);
        ctx.save();
        ctx.translate(-0.115, TABLE + 0.028);
        ctx.scale(0.0068, 0.0068);
        guardian(ctx, Math.sin((s / 4.2) * Math.PI * 2 - 1.2), 0.02 * drift(s * 0.35, 5));
        ctx.restore();
        ctx.globalCompositeOperation = "destination-over";
        table(ctx);
        ctx.globalCompositeOperation = "source-over";
        // the table edge hides the coat below it
        ctx.save();
        ctx.beginPath();
        ctx.rect(-1.2, TABLE + 0.03, 2.4, 2);
        ctx.clip();
        table(ctx);
        ctx.restore();
        still(ctx);
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e]);

  const c = camAt(t);
  const at = (x: number, y: number): [number, number] => [(x - c.x) * c.z, c.y - y * c.z];
  return (
    <ShaderCanvas
      shader={SHADER}
      painters={painters}
      exposure={1.3}
      uniforms={{
        uCandle: at(CANDLE.x, CANDLE.y),
        uMouth: at(-0.05, -0.12),
        uTableY: at(0, TABLE)[1],
        uScale: c.z,
        uFlame: 1 + 0.07 * drift(t * 2.3, 1) + 0.04 * drift(t * 5.1, 2),
        uLean: 0.09 * drift(t * 1.4, 3),
      }}
    />
  );
};
