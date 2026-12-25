import React, { useMemo } from "react";
import { Painter, ShaderCanvas } from "../ShaderCanvas";
import { mixRgb, Pt, rgb, taper, taperTip } from "../paint";
import { drift, mix, rand, ramp, track, useSeconds } from "../motion";

const SHADER = `
uniform float uCamY, uSeedY, uDawn, uSeed;
float ground(float x){ return .020*(n3(vec3(x*5.,1.,2.))-.5)+.010*(n3(vec3(x*17.,3.,1.))-.5)+.004*(n3(vec3(x*53.,3.,7.))-.5); }
vec3 soil(vec2 p){
  float w=fbm3(vec3(p*4.,1.));
  float a=fbm5(vec3(p*vec2(7.,9.)+w*1.6,2.)), b=fbm5(vec3(p*34.,5.));
  vec3 c=mix(vec3(.066,.036,.025),vec3(.160,.088,.054),smoothstep(.26,.74,a))*1.05;
  c*=.55+.95*smoothstep(.25,.75,b);
  for(float i=0.;i<2.;i++){                       // pebbles, lit from above
    vec2 g=p*(9.+11.*i)+i*7.; vec2 id=floor(g); vec3 h=hash3(id+i*19.);
    vec2 f=(fract(g)-.5-(h.xy-.5)*.5)*rot(h.z*6.); f.y*=1.35+h.x*.5; float r=.10+.17*h.y, d=length(f)+.05*(n3(vec3(g*3.,9.))-.5);
    float m=smoothstep(r,r-.045,d)*step(.60,h.z);
    vec3 s=mix(vec3(.20,.145,.11),vec3(.125,.105,.10),h.x)*(.55+.75*smoothstep(-.2,.25,(fract(g.y)-.5-(h.y-.5)*.5)))*(.8+.4*n3(vec3(g*9.,3.)));
    c=mix(c*(1.-.45*smoothstep(r+.09,r,d)*step(.60,h.z)),s,m);
  }
  return c;
}
vec3 shade(vec2 frag){
  vec2 uv=toUv(frag), tc=frag/uRes, asp=vec2(min(uRes.x,uRes.y))/uRes;
  vec2 p=vec2(uv.x,uv.y+uCamY);                    // world: surface at y=0, up positive
  float s=p.y-ground(p.x), depth=max(-s,0.);
  vec2 seed=p-vec2(0.,uSeedY); float sd=length(seed);
  // dawn above ground
  vec2 sun=vec2(.27,.62);
  float r=length(p-sun);
  vec3 sky=mix(vec3(.80,.30,.12),vec3(.46,.24,.22),smoothstep(0.,.55,p.y));
  sky=mix(sky,vec3(.075,.13,.24),smoothstep(.35,1.35,p.y))*.36;
  sky+=vec3(1.,.50,.17)*(.34*exp(-r*2.7)+.85*exp(-r*7.5));
  // soft-focus meadow and bokeh
  float hill=.13+.05*sin(p.x*3.+1.)+.05*n3(vec3(p.x*4.,2.,2.));
  sky=mix(sky,vec3(.022,.045,.020)+vec3(.42,.25,.05)*exp(-r*2.6),smoothstep(.09,-.06,p.y-hill)*.92);
  for(float i=0.;i<3.;i++){
    vec2 g=(p+vec2(uTime*.006*(i+1.),-uTime*.004))*(4.5+1.8*i)+i*11.; vec3 h=hash3(floor(g)+i*5.);
    vec2 f=fract(g)-.5-(h.xy-.5)*.55; float R=.13+.16*h.z, d=length(f);
    sky+=vec3(1.,.74,.36)*step(.50,h.x)*(smoothstep(R,R-.04,d)*.055+smoothstep(.035,.0,abs(d-R+.03))*.03)*(.5+1.6*exp(-r*1.7))*smoothstep(.75,.0,abs(p.y-.28));
  }
  sky*=uDawn;
  // underground: daylight dies with depth, the seed keeps its own ember
  float day=uDawn*exp(-depth*3.6);
  vec3 amb=vec3(1.,.70,.42)*day*2.3+vec3(.12,.17,.27)*.55*exp(-depth*.8);
  vec3 ember=vec3(1.,.50,.17)*uSeed*(.020/(sd*sd+.022)+.10*exp(-sd*5.));
  vec3 g=soil(p)*(amb+ember*1.35);
  g+=vec3(1.,.62,.28)*day*.03*(.5+n3(vec3(p*3.,uTime*.1)));
  float edge=smoothstep(-.0022,.0022,s);
  vec3 c=mix(g,sky,edge);
  c+=vec3(1.,.66,.30)*uDawn*exp(-abs(s)*70.)*.20*(1.-edge);
  // the plant
  vec4 t=texture(uPaint0,tc);
  vec3 alb=pow(t.rgb/max(t.a,1e-3),vec3(2.2));
  vec2 dir=normalize(sun-p);
  float rim=.6*(1.-texture(uPaint0,tc+dir*.0035*asp).a)+.4*(1.-texture(uPaint0,tc+dir*.009*asp).a);
  vec3 up=alb*(.34+1.15*exp(-r*1.5))*uDawn+vec3(1.,.72,.34)*rim*uDawn*(.35+1.2*exp(-r*1.6));
  float top=1.-texture(uPaint0,tc+vec2(0.,.006)*asp).a;
  vec3 lo=alb*(amb*1.05+ember*1.5+.02)+vec3(1.,.72,.42)*top*(day*.6+uSeed*.20*exp(-sd*6.));
  c=mix(c,mix(lo,up,smoothstep(-.02,.03,s)),t.a);
  c+=vec3(1.,.55,.20)*uSeed*.030*exp(-sd*9.);
  c+=vec3(1.,.50,.18)*uDawn*.10*exp(-r*2.6)*edge;
  // dew: additive highlights
  vec4 dw=texture(uPaint1,tc); c+=pow(dw.rgb,vec3(1.6))*2.4*uDawn;
  return c;
}`;

const SEED_Y = -0.74;
type Curve = [Pt, Pt, Pt, Pt];
// World coordinates, y up; the painter flips them once.
const STEM: Curve = [[0.012, SEED_Y + 0.02], [0.075, -0.42], [-0.055, -0.02], [0.012, 0.36]];
const ROOTS: { c: Curve; at: number; w: number }[] = [
  { c: [[-0.01, SEED_Y - 0.02], [-0.02, -0.92], [0.05, -1.06], [0.02, -1.36]], at: 1.9, w: 0.013 },
  { c: [[-0.02, SEED_Y - 0.015], [-0.1, -0.86], [-0.14, -1.0], [-0.2, -1.24]], at: 2.6, w: 0.011 },
  { c: [[0.01, SEED_Y - 0.015], [0.1, -0.84], [0.15, -1.0], [0.24, -1.18]], at: 2.9, w: 0.011 },
  { c: [[-0.02, SEED_Y - 0.01], [-0.16, -0.78], [-0.25, -0.88], [-0.37, -0.98]], at: 3.4, w: 0.009 },
  { c: [[0.02, SEED_Y - 0.01], [0.15, -0.77], [0.27, -0.84], [0.39, -0.99]], at: 3.7, w: 0.009 },
];

/** From buried ember to first light: one seed, one continuous crane-up. */
export const Germination: React.FC<{ duration: number }> = ({ duration: e }) => {
  const t = useSeconds();
  const k = e / 12;
  const camAt = (s: number) =>
    track(s, [[0, SEED_Y - 0.14], [3.6 * k, SEED_Y - 0.1], [8 * k, 0.1], [e, 0.27]]);

  const painters = useMemo<Painter[]>(() => {
    const world = (ctx: CanvasRenderingContext2D, s: number, w: number, h: number) => {
      const unit = Math.min(w, h);
      ctx.setTransform(unit, 0, 0, -unit, w / 2, h / 2 + camAt(s) * unit);
    };
    const stemGrow = (s: number) => track(s, [[2.6 * k, 0], [7 * k, 0.72], [10.6 * k, 1]]);
    const leaves = (s: number): { c: Curve; g: number; w: number }[] => {
      const sway = 0.02 * drift(s * 0.5, 9) + 0.012 * Math.sin(s * 1.1);
      const at = (q: number) => taperTip(STEM, q);
      const [ax, ay] = at(0.8);
      const [bx, by] = at(0.87);
      const [cx, cy] = at(0.965);
      return [
        { c: [[ax, ay], [ax - 0.06, ay + 0.15], [ax - 0.18, ay + 0.25 + sway], [ax - 0.315, ay + 0.165 + sway * 2]], g: ramp(s, 6.8 * k, 10.6 * k), w: 0.034 },
        { c: [[bx, by], [bx + 0.05, by + 0.17], [bx + 0.15, by + 0.31 + sway], [bx + 0.29, by + 0.275 + sway * 2]], g: ramp(s, 7.5 * k, 11.3 * k), w: 0.032 },
        { c: [[cx, cy - 0.02], [cx + 0.004, cy + 0.1], [cx - 0.03 + sway, cy + 0.2], [cx - 0.055 + sway * 3, cy + 0.32]], g: ramp(s, 8.1 * k, 11.8 * k), w: 0.026 },
      ];
    };
    const plant: Painter = (ctx, { t: s, w, h }) => {
      world(ctx, s, w, h);
      for (const [i, r] of ROOTS.entries()) {
        const g = ramp(s, r.at * k - 0.8, (r.at + 4.6) * k);
        if (g <= 0) continue;
        ctx.strokeStyle = "rgba(226,206,172,0.34)";
        ctx.lineWidth = 0.0011;
        ctx.beginPath();
        for (let j = 0; j < 70; j++) {
          const q = (j + rand(j, i)) / 70;
          const len = 0.026 * ramp(g, q + 0.05, q + 0.3) * (0.5 + rand(j, i + 9));
          if (len <= 0) continue;
          const [x, y] = taperTip(r.c, q);
          const side = j % 2 ? 1 : -1;
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + side * len * 0.6, y - len * 0.1, x + side * len, y - len * 0.45);
        }
        ctx.stroke();
        ctx.fillStyle = "rgb(236,218,186)";
        taper(ctx, r.c, (q) => r.w * mix(1, 0.32, q) * (q > 0.96 ? Math.sqrt(Math.max(0, (1 - q) / 0.04)) : 1), g, 40);
      }
      const g = stemGrow(s);
      if (g > 0) {
        const grad = ctx.createLinearGradient(0, SEED_Y, 0, 0.34);
        grad.addColorStop(0, "rgb(240,228,196)");
        grad.addColorStop(0.55, "rgb(224,222,158)");
        grad.addColorStop(0.74, "rgb(142,176,72)");
        grad.addColorStop(1, "rgb(108,158,58)");
        ctx.fillStyle = grad;
        taper(ctx, STEM, (q) => 0.021 * mix(1, 0.62, q * g) * (q > 0.93 ? Math.sqrt(Math.max(0, (1 - q) / 0.07)) : 1), g, 60);
      }
      for (const l of leaves(s)) {
        if (l.g <= 0) continue;
        ctx.fillStyle = "rgb(116,166,60)";
        taper(ctx, l.c, (q) => l.w * l.g * Math.pow(Math.sin(Math.PI * Math.min(1, 0.14 + q * 0.86)), 0.8), l.g, 44);
        ctx.strokeStyle = "rgba(196,220,130,0.6)";
        ctx.lineWidth = 0.0018;
        ctx.beginPath();
        for (let j = 0; j <= 24; j++) {
          const [x, y] = taperTip(l.c, (j / 24) * l.g * 0.97);
          if (j) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      // the seed
      ctx.save();
      ctx.translate(0, SEED_Y);
      ctx.rotate(0.5);
      const swell = 1 + 0.1 * ramp(s, 0, 4 * k);
      ctx.scale(swell, swell * (1 + 0.04 * ramp(s, 1, 4)));
      const sg = ctx.createRadialGradient(-0.02, 0.018, 0.004, 0, 0, 0.09);
      sg.addColorStop(0, "rgb(252,210,136)");
      sg.addColorStop(0.55, "rgb(214,146,72)");
      sg.addColorStop(1, "rgb(132,76,38)");
      ctx.fillStyle = sg;
      ctx.fill(new Path2D("M-0.082 0 C-0.078 0.034 -0.04 0.045 0 0.044 C0.042 0.043 0.074 0.026 0.08 0.004 C0.082 -0.018 0.046 -0.04 0 -0.042 C-0.044 -0.043 -0.08 -0.028 -0.082 0 Z"));
      ctx.strokeStyle = "rgba(104,56,28,0.75)";
      ctx.lineWidth = 0.0026;
      ctx.stroke(new Path2D("M-0.074 -0.002 C-0.036 -0.013 0.03 -0.014 0.07 0.001"));
      ctx.strokeStyle = "rgba(255,226,170,0.35)";
      ctx.lineWidth = 0.0016;
      for (let i = 0; i < 5; i++) {
        const y = 0.008 + i * 0.0072;
        ctx.stroke(new Path2D(`M${-0.066 + i * 0.007} ${y} C-0.03 ${y + 0.008} 0.02 ${y + 0.008} ${0.058 - i * 0.008} ${y}`));
      }
      ctx.fillStyle = rgb(mixRgb([176, 108, 54], [236, 206, 150], ramp(s, 1.5, 4)));
      ctx.beginPath();
      ctx.ellipse(0.055, 0.004, 0.02, 0.024, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    const dew: Painter = (ctx, { t: s, w, h }) => {
      world(ctx, s, w, h);
      for (const [i, l] of leaves(s).entries()) {
        for (let j = 0; j < 4; j++) {
          const q = 0.3 + j * 0.19 + rand(j, i) * 0.06;
          const a = ramp(l.g, 0.86, 1) * (0.75 + 0.25 * Math.sin(s * 1.4 + i * 2 + j));
          if (a <= 0) continue;
          const [x, y] = taperTip(l.c, q);
          const r = 0.006 + rand(j, i + 3) * 0.004;
          const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
          g.addColorStop(0, rgb([255, 246, 220], a));
          g.addColorStop(0.18, rgb([255, 226, 160], a * 0.55));
          g.addColorStop(1, "rgba(255,190,90,0)");
          ctx.fillStyle = g;
          ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
        }
      }
    };
    return [plant, dew];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e]);

  return (
    <ShaderCanvas
      shader={SHADER}
      painters={painters}
      exposure={1.1}
      uniforms={{
        uCamY: camAt(t),
        uSeedY: SEED_Y,
        uDawn: track(t, [[1, 0.06], [e * 0.62, 0.85], [e, 1]]),
        uSeed: track(t, [[0, 0.15], [2.4 * k, 1], [8 * k, 0.6]]) * (1 + 0.1 * Math.sin(t * 2.1)),
      }}
    />
  );
};
