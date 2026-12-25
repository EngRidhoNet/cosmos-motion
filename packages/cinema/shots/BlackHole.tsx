import React from "react";
import { useVideoConfig } from "remotion";
import type { LookName } from "../film";
import { LOOK_GLSL, lookUniforms } from "../looks";
import { track, useSeconds } from "../motion";
import { ShaderCanvas } from "../ShaderCanvas";

/* Light is integrated along its true curved path around a non-rotating black
 * hole (units: Schwarzschild radius = 1), so the far side of the disc appears
 * lifted over the top of the shadow, as general relativity predicts. */
const SHADER = `${LOOK_GLSL}
uniform float uDist, uElev, uRoll, uShift;
const float R0=2.7, R1=9.5;
vec3 disc(vec3 p, vec3 dir, out float a){
  float r=length(p.xz);
  a=0.; if(r<R0||r>R1) return vec3(0.);
  float w=1.55*pow(r,-1.5), an=atan(p.z,p.x)+w*(uTime+26.);
  vec2 c=vec2(cos(an),sin(an));
  float n=fbm5(vec3(c*r*.55,r*2.3)), fine=fbm3(vec3(c*r*1.5,r*7.5+4.));
  float dens=smoothstep(.22,.72,n)*.8+.55*smoothstep(.32,.66,fine)*(.4+n);
  float fade=smoothstep(R0,R0+.55,r)*(1.-smoothstep(R1*.42,R1,r));
  // gas moving towards us is brighter: relativistic beaming
  vec3 v=normalize(vec3(p.z,0.,-p.x))*sqrt(.5/r);
  float dop=pow(1./(1.+dot(v,dir)*.95),3.2);
  float heat=pow(R0/r,1.35);
  vec3 col=mix(mix(uMid,uCore,smoothstep(.22,.62,heat)),vec3(1.,.95,.86),smoothstep(.55,1.,heat)*.75);
  a=sat(dens*fade*1.25);
  return col*(.12+dens)*fade*heat*dop*4.2;
}
vec3 far(vec3 d){
  // stars on the faces of a cube, so bent rays always find some
  vec3 q=abs(d); vec2 uv; float f;
  if(q.z>q.x&&q.z>q.y){ uv=d.xy/q.z; f=d.z>0.?1.:2.; }
  else if(q.x>q.y){ uv=d.zy/q.x; f=d.x>0.?3.:4.; }
  else { uv=d.xz/q.y; f=d.y>0.?5.:6.; }
  // the point straight behind the hole would smear into one solid ring
  float axis=length(cross(d,vec3(0.,sin(uElev),cos(uElev))));
  vec3 c=starfield(uv*.62+f*9.7,1.)*.75*(d.z<0.?smoothstep(.02,.16,axis):1.);
  float m=fbm5(d*2.6+3.); 
  return c+(uEdge*.6+uMid*.25)*pow(smoothstep(.42,.82,m),2.)*.16;
}
vec3 shade(vec2 frag){
  vec2 uv=rot(uRoll)*(toUv(frag)-vec2(0.,uShift));
  float ce=cos(uElev), se=sin(uElev);
  vec3 cd=vec3(0.,se,ce), pos=cd*uDist, right=vec3(1.,0.,0.), up=cross(cd,right);
  vec3 vel=normalize(right*uv.x+up*uv.y-cd*1.55);
  vec3 h=cross(pos,vel); float h2=dot(h,h);
  vec3 col=vec3(0.); float T=1., near=1e3; bool gone=false;
  for(int i=0;i<150;i++){
    float r=length(pos); near=min(near,r);
    if(r<1.){ gone=true; break; }
    if(r>uDist+4.) break;
    float dt=clamp((r-.9)*.13,.03,.9);
    vec3 acc=-1.5*h2*pos/pow(r,5.);
    vec3 v2=vel+acc*dt*.5, np=pos+v2*dt;
    float r2=length(np); vel=v2-1.5*h2*np/pow(max(r2,.6),5.)*dt*.5;
    if(np.y*pos.y<0.){
      float k=pos.y/(pos.y-np.y), a; vec3 e=disc(mix(pos,np,k),normalize(vel),a);
      col+=T*e; T*=1.-a*.86;
    }
    pos=np; if(T<.02) break;
  }
  if(!gone) col+=T*far(normalize(vel));
  return col+uMid*.010*exp(-length(uv)*2.4);
}`;

/** A black hole and the light it bends. */
export const BlackHole: React.FC<{ duration: number; look?: LookName }> = ({ duration: e, look }) => {
  const t = useSeconds();
  const { width, height } = useVideoConfig();
  return (
    <ShaderCanvas
      shader={SHADER}
      exposure={0.95}
      uniforms={{
        ...lookUniforms(look),
        uDist: track(t, [[-1, 27], [e + 1, 18.5]]),
        uElev: track(t, [[-1, 0.2], [e * 0.6, 0.12], [e + 1, 0.075]]),
        uRoll: track(t, [[-1, -0.34], [e + 1, -0.16]]),
        uShift: height >= width ? 0.12 : 0.05,
      }}
    />
  );
};
