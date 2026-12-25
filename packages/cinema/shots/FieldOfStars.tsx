import React, { useMemo } from "react";
import { Painter, ShaderCanvas } from "../ShaderCanvas";
import { FieldPalette, stargazers, wheatRow } from "../paint";
import { rand, ramp, track, useSeconds } from "../motion";

const SHADER = `
uniform float uTilt, uTurn;
vec3 shade(vec2 frag){
  vec2 uv=toUv(frag), tc=frag/uRes, asp=vec2(min(uRes.x,uRes.y))/uRes;
  vec2 s=uv+vec2(0.,uTilt);                        // sky coordinates, horizon at y=-.30
  float y=s.y+.30;
  vec3 c=mix(vec3(.030,.070,.115),vec3(.006,.012,.034),smoothstep(0.,1.,y));
  c+=vec3(.42,.20,.085)*.42*exp(-max(y,0.)*7.)+vec3(.05,.13,.15)*exp(-max(y,0.)*2.6)*.6;
  // the Milky Way, rising from the field
  vec2 q=rot(uTurn)*(s-vec2(.02,.1)); 
  q=rot(-.48)*q;
  float w=fbm3(vec3(q*2.3,3.))-.47, w2=fbm3(vec3(q*5.1,13.))-.47;
  float x=q.x+w*.16+w2*.05;
  float band=exp(-x*x/.030), wide=exp(-x*x/.13);
  float n=fbm5(vec3(q*vec2(5.5,3.6)+w*2.4,7.)), n2=fbm5(vec3(q*vec2(12.,8.)+w*3.,17.));
  float bulge=exp(-dot((q-vec2(0.,-.05))*vec2(2.7,1.25),(q-vec2(0.,-.05))*vec2(2.7,1.25))*2.6);
  vec3 mw=mix(vec3(.17,.21,.36),vec3(.62,.42,.27),sat(bulge*1.25));
  float cloud=smoothstep(.24,.70,n)*(.55+.9*smoothstep(.35,.7,n2));
  c+=mw*(band*cloud*1.05+wide*.10+bulge*cloud*.55)*smoothstep(-.02,.34,y);
  float rift=exp(-pow((x+.028+w2*.10)/.055,2.))*smoothstep(.40,.62,fbm5(vec3(q*vec2(8.,4.6)+w*4.,27.)));
  c*=1.-.80*rift*smoothstep(.05,.4,y);
  c+=vec3(.75,.16,.26)*band*smoothstep(.62,.76,fbm3(vec3(q*9.,31.)))*.22*smoothstep(.1,.5,y);
  float dim=smoothstep(-.02,.30,y);
  c+=starfield(q*1.02+4.,1.)*(.85-.45*rift)*dim;
  c+=(starLayer(q,84.,.8,.72,6.)*.55+starLayer(q*rot(.9),130.,.8,.62,7.)*.45)*(band+.25*wide)*(1.-.8*rift)*dim;
  // field and figures
  vec4 p=texture(uPaint0,tc);
  float rim=1.-texture(uPaint0,tc+vec2(.0,.0042)*asp).a;
  vec3 body=pow(p.rgb/max(p.a,1e-3),vec3(2.2))*.8+vec3(.30,.38,.52)*rim*.42;
  c=mix(c,body,p.a);
  // grains of light
  vec4 g=texture(uPaint1,tc);
  c+=pow(g.rgb,vec3(1.7))*2.3;
  return c;
}`;

const PALETTE: FieldPalette = {
  nearStem: [16, 17, 26],
  nearEar: [26, 25, 34],
  farStem: [44, 52, 68],
  farEar: [70, 72, 82],
};
const HORIZON = -0.3;
const MOTES = 120;

/** Wheat under the Milky Way; every grain of light goes home. */
export const FieldOfStars: React.FC<{ duration: number; tiltFrom?: number; tiltTo?: number }> = ({
  duration: e,
  tiltFrom = 4,
  tiltTo = 11,
}) => {
  const t = useSeconds();
  const tiltAt = (s: number) => track(s, [[0, 0], [tiltFrom, 0.05], [tiltTo, 1.05], [e, 1.16]]);

  const painters = useMemo<Painter[]>(() => {
    const field: Painter = (ctx, { t: s, w, h }) => {
      const unit = Math.min(w, h);
      const drop = tiltAt(s) * unit;
      const hy = h / 2 - HORIZON * unit + drop;
      if (hy - unit * 0.25 > h) return;
      const soil = ctx.createLinearGradient(0, hy, 0, hy + unit * 0.6);
      soil.addColorStop(0, "rgb(50,58,72)");
      soil.addColorStop(0.25, "rgb(18,20,30)");
      soil.addColorStop(1, "rgb(6,7,13)");
      ctx.fillStyle = soil;
      ctx.fillRect(0, hy, w, h + drop);
      const N = 17;
      const FIG = 9;
      for (let i = 0; i < N; i++) {
        const z = 1 / (0.1 + 0.9 * Math.pow(i / (N - 1), 1.7)) - 0.012 * s;
        const size = (unit * 0.3) / z;
        const baseY = hy + (unit * 0.56) / z + size * 0.1;
        if (i === FIG) {
          stargazers(ctx, w * 0.5, baseY - unit * 0.075, unit * 0.36, [11, 12, 20], Math.sin(s * 1.5));
        }
        wheatRow(ctx, {
          w, unit, baseY, size, z, pan: 0.02 * s, t: s, seed: 500 + i * 131,
          haze: Math.pow(1 - i / (N - 1), 1.6), palette: PALETTE,
        });
      }
    };
    const motes: Painter = (ctx, { t: s, w, h }) => {
      const unit = Math.min(w, h);
      ctx.globalCompositeOperation = "lighter";
      const tilt = tiltAt(s);
      for (let i = 0; i < MOTES; i++) {
        const born = 0.2 + rand(i, 1) * 7.5;
        const age = s - born;
        if (age <= 0) continue;
        const depth = 0.35 + rand(i, 2) * 0.65;
        const life = 11 + rand(i, 3) * 6;
        const rise = 0.045 * age + 0.011 * age * age;
        const x0 = (rand(i, 4) - 0.5) * (w / unit) * 1.25;
        const x = x0 + 0.035 * Math.sin(age * (0.5 + rand(i, 5) * 0.5) + i) * Math.min(1, age / 2) + 0.004 * age;
        const y = HORIZON - 0.02 - 0.3 * rand(i, 6) * depth + rise * (0.65 + depth * 0.6);
        const a = ramp(age, 0, 1.6) * (1 - ramp(age, life * 0.72, life)) * (0.78 + 0.22 * Math.sin(s * 2 + i * 3));
        const px = w / 2 + x * unit;
        const py = h / 2 - (y - tilt * (0.8 + 0.2 * depth)) * unit;
        const r = unit * 0.026 * depth * (1 - 0.6 * ramp(age, 2, 9));
        const g = ctx.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, `rgba(255,240,205,${a})`);
        g.addColorStop(0.13, `rgba(255,206,122,${a * 0.75})`);
        g.addColorStop(0.42, `rgba(240,140,50,${a * 0.17})`);
        g.addColorStop(1, "rgba(220,110,30,0)");
        ctx.fillStyle = g;
        ctx.fillRect(px - r, py - r, r * 2, r * 2);
      }
    };
    return [field, motes];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e, tiltFrom, tiltTo]);

  return (
    <ShaderCanvas
      shader={SHADER}
      painters={painters}
      exposure={1.3}
      uniforms={{ uTilt: tiltAt(t), uTurn: t * 0.006 }}
    />
  );
};
