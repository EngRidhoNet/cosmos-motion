import React from "react";
import { useVideoConfig } from "remotion";
import type { TimeName } from "../film";
import { SKY_GLSL, skyUniforms } from "../looks";
import { ramp, track, useSeconds } from "../motion";
import { ShaderCanvas } from "../ShaderCanvas";

const SHADER = `${SKY_GLSL}
uniform float uHy, uPan, uLights;
vec3 town(vec2 p){
  float px=1.1/min(uRes.x,uRes.y);
  vec3 c=skyAt(p,1.); vec3 air=skyAt(vec2(p.x*.6,.02),0.);
  c+=vec3(1.,.52,.22)*exp(-max(p.y,0.)*6.5)*.10*uLights;
  const float N=5.;
  for(float i=0.;i<N;i++){
    float k=i/(N-1.), z=mix(2.7,1.,k);
    float x=p.x*z*3.6+uPan/z*3.+i*31.7;
    for(float j=0.;j<2.;j++){                         // two interleaved rows hide the grid
      float gx=x+j*.53+j*7., id=floor(gx), f=fract(gx)-.5;
      vec3 q=hash3(vec2(id,i*13.+j*5.));
      float centre=exp(-pow((gx-i*31.7-j*7.-uPan/z*3.)/(z*3.6)/.62,2.));
      float w=.27+.20*q.x, h=(.055+.10*q.y+(.07+.34*pow(q.z,3.))*centre)*mix(1.18,.55,k);
      float top=h; float ax=abs(f);
      if(q.x>.55) top+=step(ax,w*.62)*h*.09; 
      if(q.y>.70) top+=step(ax,w*.34)*h*.10;
      if(q.z>.80) top+=.075*step(ax,.0055*z+px*2.);
      float a=smoothstep(px,-px,p.y-top)*smoothstep(px*4.*z,-px*4.*z,ax-w);
      if(q.z>.80) a=max(a,smoothstep(px,-px,p.y-top)*smoothstep(px*3.*z,0.,ax));
      if(a<=0.) continue;
      vec3 wall=mix(vec3(.018,.024,.040),vec3(.006,.008,.014),k)*(1.+uSky.z*1.6)+uZenith*.07;
      wall=mix(wall,air*.55,exp(-k*3.2)*.56);
      // windows come on one by one
      vec2 g=vec2(f/w*floor(3.+4.*q.x)*.5+.5,(p.y)*mix(150.,88.,k)); vec2 wi=floor(g), wf=abs(fract(g)-.5);
      float r=hash1(wi+vec2(id*7.1,i*3.3+j)), on=smoothstep(r-.03,r+.03,uLights*(.28+.42*q.y));
      float lod=smoothstep(.0,.55,fract(g.y)*0.+1./(mix(150.,88.,k)*px*2.2));
      float win=smoothstep(.36,.26,wf.x)*smoothstep(.32,.22,wf.y)*step(ax,w*.92)*step(p.y,h-.006);
      vec3 lamp=mix(vec3(1.,.60,.26),vec3(.72,.86,1.),step(.80,hash1(wi*1.7+id)))*(.5+.8*hash1(wi*2.3+id));
      wall+=lamp*win*on*lod*mix(.42,.95,k)*step(.005,p.y);
      wall+=uSunCol*uSky.z*.10*smoothstep(.0,.5,(f*sign(uSunAt.x-p.x)+w)/w-.9);
      if(q.z>.80) wall+=vec3(1.,.10,.05)*exp(-pow(length(vec2(ax/(z*3.6),p.y-top+.002))/.0035,2.))*(.5+.5*sin(uTime*1.7+id*2.))*3.*uLights;
      c=mix(c,wall,a);
    }
  }
  return c;
}
vec3 shade(vec2 frag){
  vec2 p=toUv(frag)-vec2(0.,uHy);
  if(p.y>=0.) return town(p);
  float d=-p.y, persp=1./(d+.05);
  // still water: the reflection stretches and breaks into ripples
  float r1=fbm3(vec3(p.x*3.*persp*.35,persp*5.5,uTime*.22))-.47, r2=fbm3(vec3(p.x*17.,persp*17.,uTime*.45))-.47;
  vec2 q=vec2(p.x+(r1*.055+r2*.016)*sat(d*5.+.12),d*.92+r1*.10*sat(d*4.)+r2*.03*sat(d*8.));
  vec3 a=town(vec2(q.x,max(q.y,.001)));
  vec3 b=town(vec2(q.x+.004,max(q.y+.018+.05*d,.001)));
  vec3 c=(a+b)*.5*mix(.62,.30,sat(d*1.6))*vec3(.86,.94,1.);
  c+=uZenith*.05+uSunCol*uSky.z*.10*exp(-pow((p.x-uSunAt.x)/.10,2.))*smoothstep(-.05,.35,r1+r2);
  return mix(c,vec3(1.,.62,.32)*.35*uLights+c,exp(-d*170.));
}`;

/** A skyline over water as its windows light up. */
export const City: React.FC<{ duration: number; time?: TimeName }> = ({ duration: e, time = "dusk" }) => {
  const t = useSeconds();
  const { width, height } = useVideoConfig();
  const wide = width > height;
  const dark = { dawn: 0.45, day: 0.12, dusk: 0.8, night: 1, storm: 0.7 }[time];
  return (
    <ShaderCanvas
      shader={SHADER}
      exposure={time === "night" ? 1.45 : 1}
      uniforms={{
        ...skyUniforms(time),
        uHy: track(t, wide ? [[-1, -0.16], [e + 1, -0.12]] : [[-1, -0.12], [e + 1, -0.06]]),
        uPan: t * 0.02,
        uLights: dark * (0.35 + 0.65 * ramp(t, 0, e * 0.8)),
      }}
    />
  );
};
