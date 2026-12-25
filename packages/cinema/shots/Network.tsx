import React, { useMemo } from "react";
import type { LookName } from "../film";
import { LOOK_GLSL, lookUniforms } from "../looks";
import { rand, ramp, track } from "../motion";
import { Painter, ShaderCanvas } from "../ShaderCanvas";

/* The painter writes intensity, not colour: red = lines, green = nodes,
 * blue = travelling pulses. The shader turns them into light. */
const SHADER = `${LOOK_GLSL}
vec3 shade(vec2 frag){
  vec2 uv=toUv(frag), tc=frag/uRes;
  float n=fbm5(vec3(uv*1.7+uTime*.012,3.)), l=length(uv-vec2(0.,.06));
  vec3 c=mix(uEdge*.030,uEdge*.20+uMid*.03,smoothstep(.32,.8,n))*(.5+1.*exp(-l*1.8));
  vec3 p=texture(uPaint0,tc).rgb;
  vec3 halo=vec3(0.);
  for(float i=0.;i<10.;i++){ float a=i*2.4, r=(.006+.0032*i)*min(uRes.x,uRes.y); halo+=texture(uPaint0,tc+vec2(cos(a),sin(a))*r/uRes).rgb; }
  halo/=10.;
  c+=mix(uEdge,uMid,.62)*pow(p.r,1.5)*1.5+uMid*halo.r*.30;
  c+=mix(uMid,uCore,.55)*pow(p.g,1.5)*3.6+uMid*halo.g*1.3;
  c+=mix(uCore,vec3(1.),.35)*pow(p.b,1.6)*3.6+uCore*halo.b*.9;
  return c;
}`;

const COUNT = 170;
type Node = { x: number; y: number; z: number; r: number };
const NODES: Node[] = Array.from({ length: COUNT }, (_, i) => {
  // evenly filled cylinder around the flight path, hollow along its axis
  const a = i * 2.39996;
  const r = 0.26 + 1.25 * Math.sqrt(rand(i, 2));
  return { x: Math.cos(a) * r, y: Math.sin(a) * r * 1.35, z: rand(i, 3) * 6.4, r: 0.5 + rand(i, 4) ** 2 * 1.1 };
});
const EDGES: [number, number, number][] = [];
NODES.forEach((a, i) => {
  NODES.map((b, j) => [j, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)] as const)
    .filter(([j]) => j !== i)
    .sort((p, q) => p[1] - q[1])
    .slice(0, 3)
    .forEach(([j]) => {
      if (!EDGES.some(([p, q]) => (p === i && q === j) || (p === j && q === i))) EDGES.push([i, j, EDGES.length]);
    });
});

/** A web of nodes that wakes up: brain, internet or society. */
export const Network: React.FC<{ duration: number; look?: LookName }> = ({ duration: e, look = "ice" }) => {
  const painter = useMemo<Painter>(
    () => (ctx, { t: s, w, h }) => {
      const u = Math.min(w, h);
      const cz = track(s, [[-1, -1.5], [e + 1, 1.5]]);
      const yaw = track(s, [[-1, -0.2], [e + 1, 0.2]]);
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const roll = s * 0.018;
      const cr = Math.cos(roll);
      const sr = Math.sin(roll);
      const wake = track(s, [[-1, 0.18], [e * 0.55, 1]]);
      const pts = NODES.map((n, i) => {
        const x0 = n.x + 0.03 * Math.sin(s * 0.5 + i);
        const y0 = n.y + 0.03 * Math.cos(s * 0.43 + i * 1.7);
        const x1 = cr * x0 - sr * y0;
        const y1 = sr * x0 + cr * y0;
        const z1 = n.z - cz - 1.4;
        const z = z1 * cy - x1 * sy + 1.4;
        const x = x1 * cy + z1 * sy;
        const k = 0.98 / Math.max(z, 0.05);
        // fades in from the haze and out again before passing the lens
        const a = ramp(z, 0.32, 0.95) * (1 - ramp(z, 3.4, 6));
        return { x: w / 2 + x * k * u, y: h / 2 - y1 * k * u, k, a, z };
      });
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      for (const [i, j, id] of EDGES) {
        const a = pts[i];
        const b = pts[j];
        const vis = Math.min(a.a, b.a);
        if (vis < 0.01) continue;
        const k = Math.min(a.k, b.k);
        const bend = (rand(id, 9) - 0.5) * 0.28;
        const mx = (a.x + b.x) / 2 - (b.y - a.y) * bend;
        const my = (a.y + b.y) / 2 + (b.x - a.x) * bend;
        ctx.strokeStyle = `rgba(255,0,0,${vis * 0.5})`;
        ctx.lineWidth = Math.max(1, u * 0.0026 * k);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(mx, my, b.x, b.y);
        ctx.stroke();
        // a pulse crosses, then the line rests
        const period = 3.2 + rand(id, 5) * 4;
        const cycle = s / period + rand(id, 6);
        const p = (cycle - Math.floor(cycle)) * 1.9;
        if (rand(id, 7) > wake || p >= 1) continue;
        for (let q = 0; q < 14; q++) {
          const m = p - q * 0.013;
          if (m < 0) break;
          const n = 1 - m;
          const px = n * n * a.x + 2 * n * m * mx + m * m * b.x;
          const py = n * n * a.y + 2 * n * m * my + m * m * b.y;
          const r = u * 0.0125 * Math.min(k, 1.6) * (1 - q / 16);
          const g = ctx.createRadialGradient(px, py, 0, px, py, r);
          const al = vis * Math.sin(Math.PI * p) * (1 - q / 14) * 0.6;
          g.addColorStop(0, `rgba(0,0,255,${al})`);
          g.addColorStop(1, "rgba(0,0,255,0)");
          ctx.fillStyle = g;
          ctx.fillRect(px - r, py - r, r * 2, r * 2);
        }
      }
      NODES.forEach((n, i) => {
        const p = pts[i];
        if (p.a < 0.01) return;
        const blur = 1 + 1.5 * Math.abs(p.z - 1.5) * 0.4;
        const r = u * 0.021 * n.r * Math.min(p.k, 2.4) * blur;
        const beat = 0.62 + 0.38 * Math.sin(s * (0.7 + rand(i, 8)) + i * 2.1);
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        const al = (p.a * beat * (0.45 + 0.55 * wake)) / Math.sqrt(blur);
        g.addColorStop(0, `rgba(0,255,0,${al})`);
        g.addColorStop(0.22, `rgba(0,255,0,${al * 0.72})`);
        g.addColorStop(0.45, `rgba(0,255,0,${al * 0.2})`);
        g.addColorStop(1, "rgba(0,255,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
      });
    },
    [e],
  );
  return <ShaderCanvas shader={SHADER} painters={[painter]} exposure={1.1} uniforms={lookUniforms(look)} />;
};
