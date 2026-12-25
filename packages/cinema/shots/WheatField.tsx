import React, { useMemo } from "react";
import { Painter, ShaderCanvas } from "../ShaderCanvas";
import { botanist, FieldPalette, wheatRow } from "../paint";
import { ramp, track, useSeconds } from "../motion";

const SHADER = `
uniform vec2 uSunPos; uniform float uHorizon, uPan;
float ridge(float x,float s){ return .5*n3(vec3(x*2.1,s,.3))+.3*n3(vec3(x*5.3,s,1.3))+.14*n3(vec3(x*13.,s,2.3))+.05*n3(vec3(x*37.,s,4.)); }
vec3 heaven(vec2 uv){
  vec2 d=uv-uSunPos; float r=length(d), y=uv.y-uHorizon;
  vec3 c=mix(vec3(1.,.44,.12),vec3(.86,.25,.15),smoothstep(0.,.32,y));
  c=mix(c,vec3(.25,.12,.25),smoothstep(.18,.78,y));
  c=mix(c,vec3(.045,.05,.15),smoothstep(.55,1.25,y));
  c*=.40;
  c+=vec3(1.,.42,.10)*.34*exp(-r*3.4)+vec3(1.,.62,.24)*.42*exp(-r*9.);
  // long brushed cloud banks, lit from beneath
  vec2 q=vec2(uv.x*1.3+uTime*.006,y*5.2/(y*1.1+.55));
  float w=fbm3(vec3(q*1.6,4.))-.47;
  float cl=smoothstep(.45,.74,fbm5(vec3(q.x*1.5+w*1.1,q.y*1.35+w*.7,uTime*.012)));
  float under=smoothstep(.45,.74,fbm5(vec3(q.x*1.5+w*1.1,q.y*1.35+w*.7+.16,uTime*.012)));
  vec3 lit=mix(vec3(.20,.065,.11),vec3(.95,.34,.10),exp(-r*1.7));
  c=mix(c,mix(lit,vec3(.075,.035,.08),sat(under*1.1)*.8),cl*.80*smoothstep(.0,.10,y)*(1.-.5*smoothstep(.7,1.2,y)));
  c+=vec3(1.,.80,.50)*smoothstep(.0815,.0775,r)*2.6;
  return c;
}
vec3 shade(vec2 frag){
  vec2 uv=toUv(frag), tc=frag/uRes;
  vec3 c=heaven(uv);
  float glow=exp(-length(uv-uSunPos)*2.4);
  // receding hills dissolving into evening haze
  for(float i=0.;i<4.;i++){
    float hgt=uHorizon+.105-.029*i+(ridge(uv.x*(.55+.25*i)+uPan*(.06+.07*i)+i*7.3,i)-.5)*(.13-.012*i);
    float m=smoothstep(.0022,-.0022,uv.y-hgt);
    vec3 far=mix(vec3(.33,.115,.085),vec3(.075,.030,.040),i/3.);
    far+=vec3(1.,.46,.14)*glow*(.30-.06*i)*(1.-.4*smoothstep(0.,.14,hgt-uv.y));
    c=mix(c,far,m);
  }
  float px=1./min(uRes.x,uRes.y);
  vec4 p=texture(uPaint0,tc);
  vec2 dir=normalize(uSunPos-uv);
  vec2 asp=vec2(min(uRes.x,uRes.y))/uRes;
  float a1=texture(uPaint0,tc+dir*.0045*asp).a, a2=texture(uPaint0,tc+dir*.011*asp).a;
  vec3 body=pow(p.rgb/max(p.a,1e-3),vec3(2.2))*1.25;
  float rim=p.a*(.62*(1.-a1)+.38*(1.-a2));
  body+=vec3(1.,.56,.20)*rim*(.35+2.6*glow);
  body+=vec3(1.,.42,.12)*glow*.16;                       // haze in front of the crop
  body*=.70+1.1*glow;
  c=mix(c,body,p.a);
  c+=vec3(1.,.50,.16)*.24*exp(-length(uv-uSunPos)*6.);    // the sun bleeds over silhouettes
  // god rays: march towards the sun through what blocks it
  vec2 st=(uSunPos-uv)*asp/30.; vec2 q=tc+st*hash1(frag+fract(uTime)*31.); float ray=0., wgt=1., tot=0.;
  for(int i=0;i<30;i++){ ray+=(1.-texture(uPaint0,q).a)*wgt*step(uHorizon-.02,uv.y+(uSunPos.y-uv.y)*float(i)/30.); tot+=wgt; wgt*=.965; q+=st; }
  c+=vec3(1.,.50,.17)*ray/tot*.16*exp(-length(uv-uSunPos)*1.9);
  // out-of-focus foreground
  vec4 f=vec4(0.); float R=.0075;
  for(int i=0;i<18;i++){ float k=float(i)+.5, r=sqrt(k/18.)*R, a=k*2.39996; f+=texture(uPaint1,tc+vec2(cos(a),sin(a))*r*asp); }
  f/=18.;
  c=mix(c,pow(f.rgb/max(f.a,1e-3),vec3(2.2))*(.55+.9*glow)+vec3(1.,.4,.1)*glow*.05,f.a);
  // drifting pollen
  for(float i=0.;i<3.;i++){
    vec2 g=(uv+vec2(-uTime*(.012+.006*i),uTime*(.006+.004*i)))*(5.+3.*i)+i*9.; vec2 id=floor(g); vec3 h=hash3(id+i*31.);
    vec2 d=fract(g)-.5-(h.xy-.5)*.7+.10*vec2(sin(uTime*.6+h.z*40.),cos(uTime*.5+h.x*40.));
    float s=length(d)/(5.+3.*i);
    c+=vec3(1.,.70,.34)*step(.62,h.z)*exp(-s*s/(.000006*(1.+3.*h.x)))*(1.1*glow*glow)*(.6+.4*sin(uTime*.9+h.y*30.));
  }
  return c;
}`;

const PALETTE: FieldPalette = {
  nearStem: [122, 72, 34],
  nearEar: [176, 108, 46],
  farStem: [206, 116, 52],
  farEar: [238, 150, 70],
};

const HORIZON = -0.06;

/** Golden hour: a botanist wades through wheat towards the sun. */
export const WheatField: React.FC<{ duration: number }> = ({ duration: e }) => {
  const t = useSeconds();
  const panAt = (s: number) => track(s, [[-1, -0.1], [e + 1, 0.16]]);
  const sunAt = (s: number): [number, number] => [
    0.13 - panAt(s) * 0.1,
    track(s, [[-1, 0.185], [e + 1, 0.075]]),
  ];

  const painters = useMemo<Painter[]>(() => {
    const row = (ctx: CanvasRenderingContext2D, s: number, w: number, h: number, i: number, n: number) => {
      const unit = Math.min(w, h);
      const push = track(s, [[-1, 0], [e + 1, 0.16]]);
      const z = 1 / (0.1 + 0.9 * Math.pow(i / (n - 1), 1.7)) - push * 0.5;
      const horizon = h / 2 - HORIZON * unit;
      const size = (unit * 0.42) / z;
      return { unit, z, size, baseY: horizon + (unit * 0.62) / z + size * 0.1 };
    };
    const N = 26;
    const NEAR = 3;
    const FIG = 15;
    const mid: Painter = (ctx, { t: s, w, h }) => {
      const pan = panAt(s);
      const hy = h / 2 - (HORIZON - 0.012) * Math.min(w, h);
      const soil = ctx.createLinearGradient(0, hy, 0, h);
      soil.addColorStop(0, "rgb(196,112,50)");
      soil.addColorStop(0.18, "rgb(120,66,32)");
      soil.addColorStop(0.5, "rgb(44,24,16)");
      soil.addColorStop(1, "rgb(16,9,9)");
      ctx.fillStyle = soil;
      ctx.fillRect(0, hy, w, h - hy);
      for (let i = 0; i < N - NEAR; i++) {
        const r = row(ctx, s, w, h, i, N);
        const figX = w * 0.5 - (0.03 + pan * 0.35) * r.unit;
        if (i === FIG) {
          const step = s * 1.15;
          botanist(ctx, {
            x: figX + Math.sin(step * Math.PI) * r.unit * 0.0035,
            y: r.baseY + r.unit * 0.055 - Math.abs(Math.sin(step * Math.PI)) ** 1.6 * r.unit * 0.004,
            h: r.unit * track(s, [[-1, 0.74], [e + 1, 0.8]]),
            raise: ramp(s, e * 0.3, e * 0.66),
            sway: Math.sin(step * Math.PI),
            coat: [58, 36, 28],
            ear: [214, 138, 58],
          });
        }
        wheatRow(ctx, {
          w, unit: r.unit, baseY: r.baseY, size: r.size, z: r.z, pan, t: s, seed: i * 131,
          haze: Math.pow(1 - i / (N - 1), 1.5), palette: PALETTE,
          part: i >= FIG && i < FIG + 3 ? { x: figX, r: r.unit * 0.13 } : undefined,
        });
      }
    };
    const near: Painter = (ctx, { t: s, w, h }) => {
      for (let i = N - NEAR; i < N; i++) {
        const r = row(ctx, s, w, h, i, N);
        wheatRow(ctx, {
          w, unit: r.unit, baseY: r.baseY + r.unit * 0.2 * (i - (N - NEAR) + 1), size: r.size * 1.35, z: r.z,
          pan: panAt(s), t: s, seed: i * 131, haze: 0, palette: { ...PALETTE, nearStem: [66, 36, 22], nearEar: [104, 58, 28] },
          density: 1.1,
        });
      }
    };
    return [mid, near];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e]);

  return (
    <ShaderCanvas
      shader={SHADER}
      painters={painters}
      exposure={0.95}
      uniforms={{ uSunPos: sunAt(t), uHorizon: HORIZON, uPan: panAt(t) }}
    />
  );
};
