import React, { useMemo } from "react";
import { useVideoConfig } from "remotion";
import type { TimeName } from "../film";
import { SKY_GLSL, skyUniforms } from "../looks";
import { drift, track, useSeconds } from "../motion";
import { sailingCanoe } from "../paint";
import { Painter, ShaderCanvas } from "../ShaderCanvas";

const SHADER = `${SKY_GLSL}
uniform float uHy, uGo, uSwell, uBoat;
/* Many crossing swells, each dragging the next. Built from sines only: the
   noise texture interpolates in 1/256 steps, which shows in close-up water. */
float waves(vec2 p, int n){
  float h=0., s=0., a=1., f=.62, v=1.05, an=1.35;
  for(int i=0;i<n;i++){
    vec2 d=vec2(cos(an),sin(an));
    float x=dot(p,d)*f+uTime*v+float(i)*4.7, e=exp(sin(x)-1.);
    p-=d*e*cos(x)*a*.34/f*.62;
    h+=e*a; s+=a; a*=.80; f*=1.21; v*=1.075; an+=2.399+.31*float(i);
  }
  return h/s*uSwell;
}
vec3 shade(vec2 frag){
  vec2 uv=toUv(frag)-vec2(0.,uHy);
  vec3 col;
  float px=1./min(uRes.x,uRes.y);
  vec3 ro=vec3(0.,1.55+uSwell*.55,uGo), rd=normalize(vec3(uv.x,uv.y,1.15));
  vec3 haze=skyAt(vec2(uv.x,.004),0.);
  vec3 up=uv.y>-.004?skyAt(uv,1.):vec3(0.);
  col=up;
  if(uv.y<.0015){
    float t=ro.y/max(-rd.y,1e-4), t0=(ro.y-uSwell*.95)/max(-rd.y,1e-4), t1=ro.y/max(-rd.y,1e-4);
    // march through the slab that contains the swell
    t=t0; float dt=(t1-t0)/18., prev=t0;
    for(int i=0;i<18;i++){ vec3 p=ro+rd*t; if(p.y<waves(p.xz,11)) break; prev=t; t+=dt; }
    for(int i=0;i<5;i++){ float m=.5*(prev+t); vec3 p=ro+rd*m; if(p.y<waves(p.xz,11)) t=m; else prev=m; }
    vec3 p=ro+rd*t; float e=max(.012,t*.0035);
    float k=exp(-t*.020);
    float h=waves(p.xz,30);
    vec3 n=normalize(vec3(h-waves(p.xz+vec2(e,0.),30),e*.95/max(k,.10),h-waves(p.xz+vec2(0.,e),30)));
    vec3 r=reflect(rd,n); r.y=abs(r.y);
    float fr=.03+.97*pow(1.-max(dot(n,-rd),0.),5.);
    vec2 rs=r.xy/max(r.z,.12)*1.15;
    vec3 refl=skyAt(vec2(rs.x,min(rs.y,2.)),0.);
    vec3 deep=(uZenith*.32+uHorizon*vec3(.02,.055,.06))*(.35+uSky.z*.45);
    vec3 thin=mix(uHorizon,vec3(.10,.42,.40),.72)*uSky.z*.20;
    col=mix(deep+thin*smoothstep(.25,.85,h/uSwell)*smoothstep(30.,2.,t),refl,fr);
    // the road of light under the sun or moon
    vec2 g=(rs-uSunAt.xy)*vec2(1.35,.52);
    float sp=pow(max(1.-length(g)*.95,0.),6.);
    col+=uSunCol*sp*(.30+uSky.z*.9)*(.35+1.3*smoothstep(.35,.75,fbm3(vec3(p.xz*vec2(2.6,.9),uTime*.5))));
    float foam=smoothstep(.66,.84,h/uSwell+.10*(fbm3(vec3(p.xz*4.,uTime*.3))-.45))*smoothstep(.40,.70,fbm5(vec3(p.xz*vec2(6.,3.),uTime*.25)));
    col+=(uHorizon*.45+uSunCol*.18)*(uSky.z*.8+.03)*foam*smoothstep(45.,4.,t)*.7;
    col=mix(col,haze,1.-exp(-t*.0065));
    col=mix(col,up,smoothstep(-px*1.5,px*1.5,uv.y));
  }
  if(uBoat>.5){
    vec4 b=texture(uPaint0,frag/uRes);
    vec3 paint=pow(b.rgb/max(b.a,1e-3),vec3(2.2));
    float rim=1.-texture(uPaint0,(frag+vec2(sign(uSunAt.x-uv.x)*2.4,2.4)*min(uRes.x,uRes.y)/1080.)/uRes).a;
    vec3 lit=paint*(uHorizon*.55+uZenith*.4)*(uSky.z+.25)+uSunCol*rim*(.18+.5*uSky.z);
    lit+=paint*uSunCol*exp(-length(uv-uSunAt.xy)*3.)*.9;       // sail glowing with the light behind it
    col=mix(col,mix(col*.12,lit,smoothstep(.55,.95,b.a)),b.a);
  }
  return col;
}`;

/** Open water under a living sky, with an optional outrigger under sail. */
export const Ocean: React.FC<{ duration: number; time?: TimeName; boat?: boolean }> = ({
  duration: e,
  time = "dusk",
  boat = false,
}) => {
  const t = useSeconds();
  const { width, height } = useVideoConfig();
  const wide = width > height;
  const horizon = (s: number) => track(s, wide ? [[-1, -0.06], [e + 1, -0.02]] : [[-1, 0.0], [e + 1, 0.05]]) + drift(s * 0.17, 3) * 0.008;
  const painters = useMemo<Painter[]>(
    () => [
      (ctx, { t: s, w, h }) => {
        if (!boat) return;
        const u = Math.min(w, h);
        const x = w / 2 + u * track(s, [[-1, 0.17], [e + 1, -0.07]]);
        const y = h / 2 - horizon(s) * u + u * (0.068 + 0.007 * Math.sin(s * 0.9) + 0.004 * drift(s * 0.6, 8));
        sailingCanoe(ctx, x, y, u * track(s, [[-1, 0.3], [e + 1, 0.36]]), 0.035 * Math.sin(s * 0.9 + 1.1) + 0.02 * drift(s * 0.5, 5), s);
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [boat, e, wide],
  );
  return (
    <ShaderCanvas
      shader={SHADER}
      painters={painters}
      exposure={time === "night" ? 1.5 : 0.95}
      uniforms={{
        ...skyUniforms(time, time === "dawn" ? track(t, [[-1, -0.03], [e + 1, 0.05]]) : 0),
        uHy: horizon(t),
        uGo: t * 0.85,
        uSwell: time === "storm" ? 1.35 : 0.62,
        uBoat: boat ? 1 : 0,
      }}
    />
  );
};
