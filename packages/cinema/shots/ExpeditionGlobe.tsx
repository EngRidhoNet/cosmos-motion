import React, { useMemo } from "react";
import { useVideoConfig } from "remotion";
import { Painter, ShaderCanvas } from "../ShaderCanvas";
import {
  arcPoint,
  EARTH_GLSL,
  earthTextures,
  globeUniforms,
  lonLatToVec,
  makeProjector,
} from "../earth";
import { envelope, Key, ramp, track, useSeconds } from "../motion";

const SHADER = `${EARTH_GLSL}
vec3 view(vec2 frag){
  vec2 uv=toUv(frag); vec3 ro,rd,tr; camera(uv,ro,rd);
  vec2 h=sph(ro,rd,1.); bool hit=h.x>0.&&h.x<1e8;
  vec3 col=starfield(uv*.95+uCam.x*.12+5.,1.)*.6;
  if(hit){
    col=surface(ro,rd,h.x);
    // antique, lamplit palette so the golden routes carry the eye
    float l=dot(col,vec3(.3,.59,.11));
    col=mix(vec3(l),col,.62)*vec3(.92,.80,.64)*.62;
  }
  vec3 at=sky(ro,rd,hit?h.x:1e9,tr);
  col=col*tr+at*.62;
  vec4 p=texture(uPaint0,frag/uRes);
  return col+pow(p.rgb,vec3(1.8))*2.6;
}
vec3 shade(vec2 frag){
  if(!onLimb(frag)) return view(frag);
  return .25*(view(frag+vec2(-.125,-.375))+view(frag+vec2(.375,-.125))+view(frag+vec2(.125,.375))+view(frag+vec2(-.375,.125)));
}`;

export interface ExpeditionStop {
  name: string;
  year: string;
  lon: number;
  lat: number;
  /** Second at which the route reaches this stop. */
  at: number;
  /** Which side of the marker carries the label. */
  side?: "left" | "right";
  /** Where this leg starts; the expedition's origin when omitted. */
  start?: { lon: number; lat: number };
}

/** Great-circle expedition routes drawn on a turning, photographic Earth. */
export const ExpeditionGlobe: React.FC<{
  duration: number;
  origin: { name: string; lon: number; lat: number };
  stops: ExpeditionStop[];
  cameraLon: readonly Key[];
  cameraLat?: readonly Key[];
  /** Added to the camera distance, in Earth radii. */
  pullBack?: number;
  font?: string;
}> = ({ duration: e, origin, stops, cameraLon, cameraLat, pullBack = 0, font = "sans-serif" }) => {
  const t = useSeconds();
  const { width, height } = useVideoConfig();
  const wide = width > height;
  const camAt = (s: number) => ({
    lon: track(s, cameraLon),
    lat: track(s, cameraLat ?? [[0, 34], [e * 0.6, 26], [e, 8]]),
    dist: track(s, [[-1, 3.5], [e * 0.3, 3.95], [e + 1, 4.3]]) + (wide ? 0.55 : 0) + pullBack,
    roll: track(s, [[0, -0.16], [e, 0.1]]),
    offset: [0, wide ? 0.07 : 0.12] as [number, number],
  });

  const painter = useMemo<Painter>(
    () => (ctx, { t: s, w, h }) => {
      const unit = Math.min(w, h);
      const project = makeProjector(camAt(s), w, h);
      const o = lonLatToVec(origin.lon, origin.lat);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";

      const dotAt = (x: number, y: number, r: number, a: number) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(255,236,196,${a})`);
        g.addColorStop(0.16, `rgba(255,196,104,${a * 0.75})`);
        g.addColorStop(0.45, `rgba(230,130,40,${a * 0.16})`);
        g.addColorStop(1, "rgba(200,90,20,0)");
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      };

      for (const stop of stops) {
        const b = lonLatToVec(stop.lon, stop.lat);
        const a0 = stop.start ? lonLatToVec(stop.start.lon, stop.start.lat) : o;
        const travel = ramp(s, stop.at - 2.6, stop.at);
        if (travel <= 0) continue;
        const N = 96;
        let prev = project(arcPoint(a0, b, 0, 0.07));
        for (let i = 1; i <= N; i++) {
          const k0 = ((i - 1) / N) * travel;
          const k = (i / N) * travel;
          const p = project(arcPoint(a0, b, k, 0.07));
          const a = Math.min(p.visible, prev.visible);
          if (a > 0.01) {
            const head = Math.exp(-(travel - k0) * 5) * (1 - ramp(s, stop.at, stop.at + 1.6));
            for (const [lw, al] of [[0.011, 0.07], [0.0052, 0.18], [0.0022, 0.62]]) {
              ctx.strokeStyle = `rgba(255,${176 + 40 * head},${92 + 70 * head},${a * al * (0.62 + head)})`;
              ctx.lineWidth = unit * lw * (1 + head * 0.5);
              ctx.beginPath();
              ctx.moveTo(prev.x, prev.y);
              ctx.lineTo(p.x, p.y);
              ctx.stroke();
            }
          }
          prev = p;
        }
        const tip = 1 - ramp(s, stop.at, stop.at + 0.9);
        if (tip > 0) dotAt(prev.x, prev.y, unit * 0.05, prev.visible * tip * ramp(s, stop.at - 2.6, stop.at - 2.0));

        const arrive = ramp(s, stop.at - 0.35, stop.at + 0.9);
        const p = project(lonLatToVec(stop.lon, stop.lat));
        const a = arrive * p.visible;
        if (a > 0.01) {
          dotAt(p.x, p.y, unit * 0.036, a);
          const ring = ramp(s, stop.at - 0.1, stop.at + 2.4);
          ctx.strokeStyle = `rgba(255,205,130,${p.visible * (1 - ring) * 0.55 * arrive})`;
          ctx.lineWidth = unit * 0.0022;
          ctx.beginPath();
          ctx.arc(p.x, p.y, unit * (0.01 + 0.06 * ring), 0, Math.PI * 2);
          ctx.stroke();

          // labels fade before their stop turns edge-on
          const limb = Math.hypot(p.x - w / 2, p.y - h * 0.5 + unit * (wide ? 0.07 : 0.12)) / (unit * (wide ? 0.34 : 0.4));
          const la = a * (1 - ramp(limb, 0.72, 1.0));
          const left = stop.side === "left";
          ctx.textAlign = left ? "right" : "left";
          const lx = p.x + (left ? -1 : 1) * unit * 0.03;
          ctx.fillStyle = `rgba(255,240,214,${la})`;
          ctx.font = `500 ${unit * 0.034}px ${font}`;
          ctx.fillText(stop.name, lx, p.y + unit * 0.004);
          ctx.fillStyle = `rgba(255,205,140,${la * 0.8})`;
          ctx.font = `400 ${unit * 0.025}px ${font}`;
          ctx.fillText(stop.year, lx, p.y + unit * 0.036);
        }
      }
      const home = project(o);
      dotAt(home.x, home.y, unit * 0.055, home.visible * ramp(s, 0, 1.4));
      const ha = home.visible * envelope(s, 0.5, 1.5, 3.2, 4.4);
      ctx.textAlign = "right";
      ctx.fillStyle = `rgba(255,240,214,${ha})`;
      ctx.font = `500 ${unit * 0.034}px ${font}`;
      ctx.fillText(origin.name, home.x - unit * 0.03, home.y + unit * 0.004);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stops, origin, cameraLon, cameraLat, pullBack, font, e, wide],
  );

  const cam = camAt(t);
  return (
    <ShaderCanvas
      shader={SHADER}
      textures={earthTextures()}
      painters={[painter]}
      uniforms={{ ...globeUniforms(cam, { lon: cam.lon - 38, lat: 22 }), uCloudDrift: 0.3 + t * 0.003 }}
    />
  );
};
