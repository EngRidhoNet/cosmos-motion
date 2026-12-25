import React from "react";
import { useVideoConfig } from "remotion";
import { ShaderCanvas } from "../ShaderCanvas";
import { EARTH_GLSL, earthTextures, globeUniforms } from "../earth";
import { track, useSeconds } from "../motion";

const SHADER = `${EARTH_GLSL}
vec3 view(vec2 frag){
  vec2 uv=toUv(frag); vec3 ro,rd,tr; camera(uv,ro,rd);
  vec2 h=sph(ro,rd,1.); bool hit=h.x>0.&&h.x<1e8;
  vec3 col=hit?surface(ro,rd,h.x):starfield(rot(uLens.z*.6)*uv*.95+uCam.x*.35+2.,1.)*.75;
  vec3 at=sky(ro,rd,hit?h.x:1e9,tr);
  col=col*tr+at*1.25;
  // the Sun: disc, glow and its gradual eclipse by the limb
  vec3 cd=ll(uCam.x,uCam.y), cr=normalize(cross(vec3(0.,1.,0.),cd)), cu=cross(cd,cr);
  float sz=-dot(uSun,cd); vec2 sq=vec2(dot(uSun,cr),dot(uSun,cu))/max(sz,.05)*uCam.w;
  float ang=sz>.05?length(rot(-uLens.z)*sq+uLens.xy-uv)*.72:9.;
  float b=dot(ro,uSun), miss=sqrt(max(dot(ro,ro)-b*b,0.));
  float vis=b<0.?smoothstep(.992,1.03,miss):1.;
  float occ=hit?0.:1.;
  col+=vec3(1.,.93,.82)*vis*occ*smoothstep(.0225,.0195,ang)*9.;
  col+=vis*(vec3(1.,.80,.58)*.0011/(ang*ang+.0009)+vec3(1.,.66,.42)*.030*exp(-ang*4.6)/(ang+.07))*(.35+.65*occ);
  return col;
}
vec3 shade(vec2 frag){
  if(!onLimb(frag)) return view(frag);
  return .25*(view(frag+vec2(-.125,-.375))+view(frag+vec2(.375,-.125))+view(frag+vec2(.125,.375))+view(frag+vec2(-.375,.125)));
}`;

/** Orbital sunrise: the camera leaves the night side and the day rolls in. */
export const EarthSunrise: React.FC<{ duration: number }> = ({ duration: e }) => {
  const t = useSeconds();
  const { width, height } = useVideoConfig();
  const wide = width > height;
  const cam = {
    lon: track(t, [[-1, -60], [e * 0.2, -51.5], [e * 0.52, -43], [e + 1, 52]]),
    lat: track(t, [[-1, 4], [e + 1, 20]]),
    dist: track(t, [[-1, 1.95], [e * 0.45, 2.15], [e + 1, 4.05]]),
    roll: track(t, [[-1, 1.35], [e * 0.45, 1.12], [e + 1, 0.24]]),
    offset: [
      track(t, [[-1, 0.06], [e, 0]]),
      track(t, wide ? [[-1, -0.82], [e * 0.45, -0.76], [e + 1, 0.05]] : [[-1, -0.6], [e * 0.45, -0.52], [e + 1, 0.13]]),
    ] as [number, number],
  };
  return (
    <ShaderCanvas
      shader={SHADER}
      textures={earthTextures()}
      exposure={1}
      uniforms={{ ...globeUniforms(cam, { lon: 100, lat: 10 }), uCloudDrift: t * 0.004 }}
    />
  );
};
