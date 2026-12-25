import React from "react";
import { useVideoConfig } from "remotion";
import type { LookName } from "../film";
import { LOOK_GLSL, lookUniforms } from "../looks";
import { track, useSeconds } from "../motion";
import { ShaderCanvas } from "../ShaderCanvas";

const SHADER = `${LOOK_GLSL}
uniform float uTurn, uDist, uTilt, uRise;
const float P=3.4;                                   // height of one full turn
float cap(vec3 p, vec3 a, vec3 b, float r){ vec3 q=p-a, d=b-a; return length(q-d*sat(dot(q,d)/dot(d,d)))-r; }
/* x distance, y material (0 backbone, 1 and 2 paired bases) */
vec2 map(vec3 p){
  float tw=2.*PI/P, step_=P/10.5;
  float best=1e3, m=0.;
  // strands: nearest of a short chain of beads, so the backbone has texture
  float id=floor(p.y/step_+.5);
  for(float i=-1.;i<=1.;i++){
    float y=(id+i)*step_, a=y*tw+uTurn; 
    vec3 u=vec3(cos(a),0.,sin(a)), v=vec3(cos(a+2.45),0.,sin(a+2.45));
    vec3 A=u+vec3(0.,y,0.), B=v+vec3(0.,y,0.);
    float a2=(y+step_)*tw+uTurn;
    vec3 A2=vec3(cos(a2),y+step_,sin(a2)), B2=vec3(cos(a2+2.45),y+step_,sin(a2+2.45));
    float s=min(cap(p,A,A2,.092),cap(p,B,B2,.092));
    s=min(s,min(length(p-A)-.135,length(p-B)-.135));
    if(s<best){ best=s; m=0.; }
    vec3 M=mix(A,B,.5); float g=hash1(vec2(id+i,3.));
    float l=cap(p,A,mix(A,B,.475),.072), r=cap(p,mix(A,B,.525),B,.072);
    if(l<best){ best=l; m=1.+step(.5,g)*.5; } if(r<best){ best=r; m=2.+step(.5,g)*.5; }
  }
  return vec2(best,m);
}
vec3 shade(vec2 frag){
  vec2 uv=rot(uTilt)*toUv(frag);
  vec3 ro=vec3(0.,uRise,uDist), rd=normalize(vec3(uv,-1.5));
  vec3 L=normalize(vec3(-.55,.6,.58));
  float l=length(toUv(frag)*vec2(1.,.7));
  vec3 bg=uEdge*.20*exp(-l*1.7)+uMid*.035*exp(-l*2.6)+uEdge*.018;
  float mote=fbm5(vec3(uv*2.6,uTime*.03)); bg*=.55+1.1*mote;
  vec3 col=bg; float t=max(uDist-1.7,.1), glow=0.; vec2 h=vec2(1.); bool hit=false;
  for(int i=0;i<70;i++){
    vec3 p=ro+rd*t; h=map(p);
    glow+=exp(-max(h.x,0.)*7.)*.012;
    if(h.x<.0012*t){ hit=true; break; }
    t+=h.x*.82; if(t>uDist+1.8) break;
  }
  if(hit){
    vec3 p=ro+rd*t; vec2 e=vec2(.002,0.);
    vec3 n=normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x));
    float dif=max(dot(n,L),0.), rim=pow(1.-max(dot(n,-rd),0.),2.6), back=max(dot(n,-L),0.);
    float ao=sat(.35+map(p+n*.18).x*3.6);
    vec3 b=h.y<.5?mix(uMid,uCore,.42):(h.y<1.25?uMid:(h.y<1.75?mix(uCore,vec3(1.),.2):(h.y<2.25?mix(uEdge,uMid,.45)*1.5:uCore*.8)));
    float sp=pow(max(dot(reflect(rd,n),L),0.),36.);
    vec3 c=b*(dif*.80+.045+back*.05)*ao+uCore*rim*.70+vec3(1.,.96,.9)*sp*.45;
    c+=b*.10*(fbm3(p*13.)-.3);
    float depth=smoothstep(uDist-1.2,uDist+1.35,t);
    col=mix(c,bg*1.5+b*.05,depth*.78);
  }
  col+=mix(uMid,uCore,.35)*glow*.55;
  col+=uCore*(starLayer(uv+vec2(0.,uTime*.008),12.,.5,2.4,3.)+starLayer(uv*1.2+vec2(uTime*.006,-uTime*.01),6.,.45,4.6,8.)*.45)*.20;
  return col;
}`;

/** A turning double helix, close enough to touch. */
export const Dna: React.FC<{ duration: number; look?: LookName }> = ({ duration: e, look = "ice" }) => {
  const t = useSeconds();
  const { width, height } = useVideoConfig();
  const wide = width > height;
  return (
    <ShaderCanvas
      shader={SHADER}
      exposure={1.1}
      uniforms={{
        ...lookUniforms(look),
        uTurn: t * 0.3,
        uRise: track(t, [[-1, -0.6], [e + 1, 0.9]]),
        uDist: track(t, [[-1, 5.6], [e + 1, 7.4]]) + (wide ? -0.6 : 0),
        uTilt: track(t, wide ? [[-1, 0.95], [e + 1, 0.7]] : [[-1, 0.5], [e + 1, 0.24]]),
      }}
    />
  );
};
