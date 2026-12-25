import React from "react";
import { useVideoConfig } from "remotion";
import { track, useSeconds } from "../motion";
import { ShaderCanvas } from "../ShaderCanvas";

export type PlanetKind = "mars" | "gas" | "ice" | "lava" | "moon";
type C = readonly [number, number, number];
/** dark, base and bright ground, atmosphere, [banding, roughness, air, glow] */
const KINDS: Record<PlanetKind, { a: C; b: C; c: C; air: C; k: readonly [number, number, number, number] }> = {
  mars: { a: [0.13, 0.045, 0.025], b: [0.46, 0.17, 0.07], c: [0.78, 0.45, 0.25], air: [0.75, 0.42, 0.27], k: [0, 0.9, 0.3, 0] },
  gas: { a: [0.34, 0.16, 0.08], b: [0.74, 0.5, 0.31], c: [0.95, 0.86, 0.7], air: [0.95, 0.7, 0.45], k: [1, 0, 0.45, 0] },
  ice: { a: [0.05, 0.16, 0.34], b: [0.2, 0.44, 0.66], c: [0.8, 0.92, 0.98], air: [0.35, 0.65, 1], k: [0.55, 0.12, 0.8, 0] },
  lava: { a: [0.012, 0.01, 0.012], b: [0.05, 0.04, 0.04], c: [0.14, 0.11, 0.1], air: [1, 0.3, 0.08], k: [0, 1, 0.35, 1] },
  moon: { a: [0.09, 0.09, 0.095], b: [0.3, 0.29, 0.28], c: [0.55, 0.54, 0.52], air: [0, 0, 0], k: [0, 1.2, 0, 0] },
};

const SHADER = `
uniform vec3 uA,uB,uCc,uAir,uSunD; uniform vec4 uK,uFrame; uniform float uRing,uSpin;
float crater(vec3 p, float s){
  // rims catch the light because the height is used for the normal below
  vec3 i=floor(p*s), f=fract(p*s); float h=0.;
  for(int x=0;x<8;x++){
    vec3 o=vec3(x&1,(x>>1)&1,(x>>2)&1), g=i+o+step(.5,f)-1.; vec3 q=hash3(g.xy+g.z*37.1);
    float r=.16+.30*q.z*q.x, d=length(f-(g-i)-.2-.6*q)/r;
    h+=(smoothstep(1.,.2,d)*-.8+exp(-pow((d-1.)*5.,2.))*.55)*r;
  }
  return h/s;
}
float ground(vec3 p){
  float h=fbm5(p*2.4+3.)*.12+fbm5(p*7.+8.)*.035;
  return h+(crater(p+2.,3.3)*.30+crater(p,7.)*.34+crater(p+5.,15.)*.4)*uK.y;
}
float ringD(float r){ float n=fbm5(vec3(r*15.,2.,5.)), f=fbm3(vec3(r*64.,7.,1.)); return smoothstep(1.32,1.38,r)*(1.-smoothstep(2.18,2.26,r))*sat(.28+1.25*(n-.36)+.55*(f-.45))*(1.-.9*exp(-pow((r-1.90)/.028,2.))); }
const vec3 RN=normalize(vec3(.20,.93,.31));
vec3 shade(vec2 frag){
  vec2 uv=rot(uFrame.w)*(toUv(frag)-uFrame.xy);
  vec3 ro=vec3(0.,0.,uFrame.z), rd=normalize(vec3(uv,-1.7));
  float b=dot(ro,rd), c0=dot(ro,ro)-1., disc=b*b-c0, miss=sqrt(max(dot(ro,ro)-b*b,0.));
  float px=uFrame.z/(1.7*min(uRes.x,uRes.y))*1.1;
  vec3 col=starfield(toUv(frag)*.95+4.,1.)*.75;
  float body=smoothstep(1.+px,1.-px,miss), tH=-b-sqrt(max(disc,0.));
  vec3 surf=vec3(0.);
  if(body>0.){
    vec3 n=normalize(ro+rd*tH), q=n; q.xz=rot(uSpin)*q.xz; vec3 nn=n; vec3 base;
    if(uK.x>.3){
      float lat=q.y+.035*(fbm3(q*3.)-.47); 
      vec3 w=vec3(fbm3(vec3(q.xz*3.2,lat*13.)+uTime*.012),fbm3(q*6.+9.),0.)-.47;
      float band=fbm5(vec3(lat*8.5+w.x*.55,w.y*.7,3.)), fine=fbm5(vec3(q.xz*2.+w.x*2.2,lat*34.+w.y*3.));
      float storm=length(vec2(atan(q.x,q.z)-.35,(q.y+.32)*2.3))/.30; 
      base=mix(uA,uB,smoothstep(.30,.52,band)); base=mix(base,uCc,smoothstep(.50,.68,band*.72+fine*.30));
      base=mix(base,mix(uA*1.5,uB,fine),smoothstep(1.15,.6,storm)*.8*step(.9,uK.x));
      base=mix(uB,base,.35+.65*uK.x);
    } else {
      float e=.0035, h=ground(q); vec3 t1=normalize(cross(q,vec3(.3,1.,.2))), t2=cross(q,t1);
      vec3 g=(t1*(ground(normalize(q+t1*e))-h)+t2*(ground(normalize(q+t2*e))-h))/e;
      g.xz=rot(-uSpin)*g.xz; nn=normalize(n-g*1.5);
      float m=fbm5(q*2.2+11.), d=fbm5(q*9.+m*3.);
      base=mix(uA,uB,smoothstep(.33,.56,m)); base=mix(base,uCc,smoothstep(.45,.68,d)*.55);
      if(uAir.r>.5&&uK.w<.5) base=mix(base,vec3(.82,.80,.78),smoothstep(.90,.95,abs(q.y)+.10*(d-.47)));
    }
    float mu=dot(n,uSunD), lit=smoothstep(-.05,.18,mu)*max(dot(nn,uSunD),0.);
    if(uRing>.5){ vec3 pr=n; float k=-dot(pr,RN)/dot(uSunD,RN); if(k>0.) lit*=1.-.75*ringD(length(pr+uSunD*k)); }
    surf=base*lit*2.2+base*.006;
    if(uK.w>.5){
      vec3 w=vec3(fbm3(q*3.),fbm3(q*3.+7.),fbm3(q*3.+15.))-.47;
      float v=1.-abs(2.*fbm5(q*4.2+w*2.4)-1.), cr=pow(v,16.), pool=smoothstep(.60,.72,fbm5(q*2.1+21.));
      surf+=vec3(1.,.26,.045)*(cr*2.6+pool*(.5+1.6*fbm3(q*24.+uTime*.05)))*(.85+.15*sin(uTime*.7+m2(q)));
    }
    float rim=pow(1.-max(dot(n,-rd),0.),3.);
    surf=mix(surf,uAir*smoothstep(-.15,.5,mu)*1.25,rim*uK.z);
  }
  // thin shell of air beyond the limb
  vec3 np=normalize(ro+rd*(-b)); float mu=dot(np,uSunD), alt=max(miss-1.,0.);
  col+=uAir*uK.z*exp(-alt*30.)*smoothstep(-.25,.6,mu)*1.1;
  col=mix(col,surf,body);
  if(uRing>.5){
    float t=-dot(ro,RN)/dot(rd,RN); vec3 p=ro+rd*t; float r=length(p), a=ringD(r)*.93;
    if(t>0.&&(body<.5||t<tH)){
      float s=dot(p,uSunD), ms=sqrt(max(r*r-s*s,0.)); float sh=s<0.?smoothstep(.96,1.05,ms):1.;
      vec3 rc=mix(uB,uCc,.35+.65*fbm3(vec3(r*22.,1.,9.)))*1.15;
      col=mix(col,rc*(.02+sh*.95),a);
    }
  }
  return col;
}`.replace("m2(q)", "q.x*5.+q.y*3.");

/** Drawing near to another world. */
export const Planet: React.FC<{ duration: number; kind?: PlanetKind; rings?: boolean }> = ({
  duration: e,
  kind = "mars",
  rings = false,
}) => {
  const t = useSeconds();
  const { width, height } = useVideoConfig();
  const wide = width > height;
  const p = KINDS[kind];
  const a = track(t, [[-1, 1.5], [e + 1, 0.98]]);
  const far = rings ? 1.75 : 1;
  return (
    <ShaderCanvas
      shader={SHADER}
      uniforms={{
        uA: p.a, uB: p.b, uCc: p.c, uAir: p.air, uK: p.k,
        uRing: rings ? 1 : 0,
        uSunD: [Math.sin(a) * 0.95, 0.31, Math.cos(a) * 0.95],
        uSpin: 0.6 + t * 0.028,
        uFrame: [
          track(t, [[-1, -0.09], [e + 1, 0.02]]),
          wide ? 0.05 : 0.11,
          track(t, [[-1, 6.6 * far], [e + 1, 4.3 * far]]) + (wide ? 0.7 : 0),
          track(t, [[-1, 0.3], [e + 1, 0.16]]),
        ],
      }}
    />
  );
};
