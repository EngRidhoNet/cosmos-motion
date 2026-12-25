import React from "react";
import { useVideoConfig } from "remotion";
import type { LookName } from "../film";
import { LOOK_GLSL, lookUniforms } from "../looks";
import { track, useSeconds } from "../motion";
import { ShaderCanvas } from "../ShaderCanvas";

const SHADER = `${LOOK_GLSL}
uniform float uR; uniform vec2 uC;
vec3 shade(vec2 frag){
  vec2 p=toUv(frag)-uC; float d=length(p), r=d/uR, a=atan(p.y,p.x);
  vec3 col=vec3(0.);
  float px=1.5/(uR*min(uRes.x,uRes.y));
  // corona: streamers that breathe outwards
  vec2 dir=p/max(d,1e-4); float o=max(r-1.,0.);
  float st=fbm5(vec3(dir*2.6,o*1.1-uTime*.05)), fi=fbm5(vec3(dir*9.,o*2.4-uTime*.11+7.));
  float cor=exp(-o*(4.6-3.4*smoothstep(.35,.7,st)))*(.35+.9*fi);
  col+=(uMid*.62+uCore*.35)*cor*.62*smoothstep(1.-px,1.+px,r);
  col+=mix(uMid,uCore,.6)*exp(-o*20.)*1.1*smoothstep(1.-px,1.+px,r);
  // prominences: arches of plasma on the limb
  for(float i=0.;i<4.;i++){
    float at=.55+i*1.63+.25*sin(i*7.), w=.10+.05*fract(i*.37);
    float da=mod(a-at+PI,2.*PI)-PI; vec2 q=vec2(da/w,(r-1.)/(w*.95));
    q.y+=.55*(fbm3(vec3(q*1.6,uTime*.10+i*5.))-.47); q.x+=.7*(fbm3(vec3(q*1.4+9.,uTime*.08+i))-.47);
    float arch=abs(length(q)-.86);
    float fil=.4+.9*fbm3(vec3(atan(q.y,q.x)*5.-uTime*.35,length(q)*9.,i));
    col+=(uMid*1.1+uCore*.35)*(exp(-arch*arch*110.)*.62+exp(-arch*8.)*.20)*fil*fil*smoothstep(1.-px,1.+px*4.,r);
  }
  float body=smoothstep(1.+px,1.-px,r);
  if(body>0.){
    float z=sqrt(max(1.-r*r,0.)); vec3 n=vec3(p/uR,z);
    float s=uTime*.022; n.xz=rot(s)*n.xz; 
    vec3 w=vec3(fbm3(n*4.+uTime*.03),fbm3(n*4.+9.),fbm3(n*4.+17.-uTime*.03))-.47;
    float big=fbm5(n*3.2+w*2.2+uTime*.02);
    float fil=1.-abs(2.*fbm5(n*9.+w*5.-uTime*.04)-1.);
    float gran=fbm3(n*46.+w*7.+uTime*.10);
    float spot=smoothstep(.36,.27,fbm3(n*2.1+31.));
    float h=.06+.62*smoothstep(.30,.68,big)+.50*pow(fil,6.)+.55*(gran-.45);
    h*=1.-.72*spot;
    float limb=.42+.58*pow(z,.55);
    vec3 c=mix(uMid*vec3(.34,.20,.16),uMid*1.05,smoothstep(.0,.42,h)); c=mix(c,uCore*1.05,smoothstep(.36,.88,h)); c=mix(c,vec3(1.,.95,.84)*1.7,smoothstep(.86,1.25,h));
    col=mix(col,c*limb*1.08+uMid*pow(1.-z,3.)*.55,body);
  }
  col+=starfield(toUv(frag)*.95+2.,1.)*.5*smoothstep(1.15,2.2,r);
  return col;
}`;

/** The living surface of a star, seen from close by. */
export const Sun: React.FC<{ duration: number; look?: LookName }> = ({ duration: e, look = "gold" }) => {
  const t = useSeconds();
  const { width, height } = useVideoConfig();
  const wide = width > height;
  return (
    <ShaderCanvas
      shader={SHADER}
      exposure={0.95}
      uniforms={{
        ...lookUniforms(look),
        uR: track(t, wide ? [[-1, 0.5], [e + 1, 0.36]] : [[-1, 0.62], [e + 1, 0.42]]),
        uC: [track(t, [[-1, 0.2], [e + 1, 0.05]]), track(t, wide ? [[-1, 0.02], [e + 1, 0.09]] : [[-1, 0.12], [e + 1, 0.2]])],
      }}
    />
  );
};
