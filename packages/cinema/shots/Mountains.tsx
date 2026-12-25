import React, { useMemo } from "react";
import { useVideoConfig } from "remotion";
import type { TimeName } from "../film";
import { SKY_GLSL, skyUniforms } from "../looks";
import { track, useSeconds } from "../motion";
import { stargazers } from "../paint";
import { Painter, ShaderCanvas } from "../ShaderCanvas";

const SHADER = `${SKY_GLSL}
uniform float uHy, uPan, uRise, uPeople;
float ridge(float x, float seed){
  float h=0., a=.5, f=1.;
  for(int i=0;i<6;i++){ float n=n3(vec3(x*f+seed*3.7,seed,float(i)*2.3)); h+=a*(i<3?1.-abs(2.*n-1.):n); a*=.46; f*=2.13; }
  return h;
}
vec3 shade(vec2 frag){
  vec2 uv=toUv(frag)-vec2(0.,uHy); float px=1.1/min(uRes.x,uRes.y);
  vec3 c=skyAt(uv,1.);
  vec3 air=skyAt(vec2(uv.x*.6,.012),0.);
  float toSun=exp(-length(vec2(uv.x-uSunAt.x,0.))*1.6);
  const float N=7.;
  for(float i=0.;i<N;i++){
    float k=i/(N-1.), z=mix(5.2,.72,pow(k,.8));
    float x=uv.x*z*.62+uPan/z*1.9+i*11.3;
    float base=.10-.62*pow(k,1.35)-uRise*k*.13;
    float amp=mix(.17,.30,k)*(1.+.25*sin(i*2.7));
    float h=base+amp*(ridge(x*1.15,i+2.)-.46);
    float crest=h;
    if(k>.62){                                       // forest crown on the near hills
      float near=(k-.62)/.38;
      for(float j=0.;j<3.;j++){
        float tx=x*mix(92.,58.,near)*(1.+j*.37)+j*5.3, id=floor(tx); vec3 q=hash3(vec2(id,i*5.+j));
        float f=(fract(tx)-.5-(q.x-.5)*.34)/(.34+.16*q.y);
        h=max(h,crest+mix(.009,.030,near)*(.25+q.z)*pow(sat(1.-abs(f)),.85));
      }
    }
    float d=h-uv.y;
    float a=smoothstep(-px,px,d);
    float e=.004, slope=(ridge((x+e)*1.15,i+2.)-ridge(x*1.15,i+2.))/e;
    float face=sat(.5+slope*.34*sign(x*0.+uv.x-uSunAt.x+.0001));
    if(a<=0.) continue; d=max(crest-uv.y,0.);
    vec3 rock=mix(vec3(.050,.066,.080),vec3(.018,.028,.034),k)*(uSky.z*1.1+.10)+uZenith*.05;
    rock+=uSunCol*face*toSun*uSky.z*.10*(1.-k)*exp(-d*16.);
    float hz=exp(-pow(k,1.05)*3.1)*.93;
    vec3 body=mix(rock,air*(.62+.38*toSun),hz);
    // light catching the crest, mist pooling in the valley below it
    body+=uSunCol*exp(-d*95.)*toSun*uSky.z*.30*(1.-.55*k);
    float mist=smoothstep(.02,.34,d)*(.55+.9*(fbm5(vec3(uv.x*2.2/z*3.+uTime*.018+i,uv.y*5.,i*3.+uTime*.01))-.3));
    body=mix(body,air*(.70+.5*toSun),sat(mist)*(1.-pow(k,2.2))*.80);
    c=mix(c,body,a);
  }
  if(uPeople>.5){
    vec4 p=texture(uPaint0,frag/uRes);
    float rim=1.-texture(uPaint0,(frag+vec2(sign(uSunAt.x-uv.x)*2.6,2.6)*min(uRes.x,uRes.y)/1080.)/uRes).a;
    c=mix(c,vec3(.010,.012,.016)+uSunCol*rim*(.10+uSky.z*.55),p.a);
  }
  return c;
}`;

/** Ridge after ridge, dissolving into the distance. */
export const Mountains: React.FC<{ duration: number; time?: TimeName; people?: boolean }> = ({
  duration: e,
  time = "dawn",
  people = false,
}) => {
  const t = useSeconds();
  const { width, height } = useVideoConfig();
  const wide = width > height;
  const hy = (s: number) => track(s, wide ? [[-1, 0.0], [e + 1, 0.05]] : [[-1, 0.03], [e + 1, 0.1]]);
  const painters = useMemo<Painter[]>(
    () => [
      (ctx, { t: s, w, h }) => {
        if (!people) return;
        const u = Math.min(w, h);
        const x = w / 2 + u * (0.02 - 0.012 * s * 0.2);
        const feet = h / 2 - hy(s) * u + u * (wide ? 0.4 : 0.46);
        // the outcrop they stand on
        ctx.fillStyle = "rgb(8,9,12)";
        ctx.beginPath();
        ctx.moveTo(x - u * 0.62, h + 4);
        ctx.bezierCurveTo(x - u * 0.42, feet + u * 0.2, x - u * 0.24, feet + u * 0.02, x - u * 0.06, feet - u * 0.004);
        ctx.bezierCurveTo(x + u * 0.1, feet - u * 0.012, x + u * 0.16, feet + u * 0.03, x + u * 0.3, feet + u * 0.13);
        ctx.quadraticCurveTo(x + u * 0.52, feet + u * 0.25, x + u * 0.66, h + 4);
        ctx.fill();
        stargazers(ctx, x, feet + u * 0.006, u * 0.24, [8, 9, 12], Math.sin(s * 1.5));
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [people, e, wide],
  );
  return (
    <ShaderCanvas
      shader={SHADER}
      painters={painters}
      exposure={time === "night" ? 1.6 : 0.95}
      uniforms={{
        ...skyUniforms(time, time === "dawn" ? track(t, [[-1, 0.03], [e + 1, 0.12]]) : 0.06),
        uHy: hy(t),
        uPan: t * 0.03,
        uRise: track(t, [[-1, 0], [e + 1, 1]]),
        uPeople: people ? 1 : 0,
      }}
    />
  );
};
