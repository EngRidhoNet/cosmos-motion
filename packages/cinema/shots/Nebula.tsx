import React from "react";
import type { LookName } from "../film";
import { LOOK_GLSL, lookUniforms } from "../looks";
import { track, useSeconds } from "../motion";
import { ShaderCanvas } from "../ShaderCanvas";

const SHADER = `${LOOK_GLSL}
uniform float uZ, uGlow;
const vec3 C = vec3(.12,.42,0.);
float dens(vec3 p){
  vec3 q=p*1.9+11.;
  vec3 w=vec3(fbm3(q*.55),fbm3(q*.55+19.),fbm3(q*.55+41.))-.47;
  float f=fbm5(q+w*3.4);
  float ridge=1.-abs(2.*n3(q*2.6+w*5.)-1.);
  f+=.19*(ridge-.55)+.05*(1.-abs(2.*n3(q*6.1+w*7.)-1.)-.5);
  float r=length((p-C)*vec3(1.,.72,1.));
  float cave=smoothstep(.10,.95,r+w.x*1.5);
  float bank=.055*smoothstep(1.7,.2,abs(p.y-C.y+.35*p.x));     // gather into a band
  return sat((f+bank-.515)*6.2)*cave;
}
vec3 shade(vec2 frag){
  vec2 uv=toUv(frag);
  vec3 ro=vec3(0.,.1,uZ);
  vec3 rd=normalize(vec3(uv.x,uv.y,1.25));
  rd.xy=rot(.12*sin(uTime*.09))*rd.xy;
  vec3 col=vec3(0.); float T=1.;
  const float N=54.; float dt=4.6/N;
  float t=.75+dt*(.35+.65*hash1(frag+fract(uTime)*61.));
  for(float i=0.;i<N;i++){
    vec3 p=ro+rd*t;
    float d=dens(p)*smoothstep(.75,1.5,t);
    if(d>.002){
      vec3 q=p-C; float r2=dot(q,q);
      float L=uGlow*.80/(r2+.13);
      float shadow=exp(-2.2*dens(p-normalize(q)*.16));
      vec3 warm=uCore, rose=uMid, teal=uEdge;
      float k=sqrt(r2);
      vec3 e=mix(mix(warm,rose,smoothstep(.3,1.0,k)),teal,smoothstep(.85,1.9,k));
      vec3 s=e*L*(.12+.88*shadow)+teal*.030;
      float a=1.-exp(-d*8.5*dt);
      col+=T*s*a*1.15; T*=1.-a;
    }
    t+=dt; if(T<.02) break;
  }
  // stars seen through the thin parts, with parallax as we travel
  vec2 suv=uv*(1.-.035*uTime*.35);
  col+=starfield(suv*1.0+.3,1.05)*pow(T,1.6)*1.1+starLayer(suv*rot(.4)*(1.+.02*uTime),17.,.28,1.,4.)*.55;
  // the young star itself
  vec3 cp=C-ro; vec2 sp=cp.xy/cp.z*1.25; sp=rot(-.12*sin(uTime*.09))*sp;
  float sd=length(uv-sp);
  float g=uGlow*(.0016/(sd*sd+.0007)+.012*exp(-sd*2.)/(sd+.05));
  col+=vec3(1.,.80,.56)*g*(.45+.55*T);
  return col;
}`;

/** A slow glide through a stellar nursery lit by one newborn star. */
export const Nebula: React.FC<{ duration: number; look?: LookName }> = ({ duration, look }) => {
  const t = useSeconds();
  return (
    <ShaderCanvas
      shader={SHADER}
      exposure={1}
      uniforms={{
        ...lookUniforms(look),
        uZ: track(t, [[-1, -3.6], [duration, -2.75]]),
        uGlow: track(t, [[0, 0.02], [duration * 0.45, 0.62], [duration, 0.95]]),
      }}
    />
  );
};
