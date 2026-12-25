import React from "react";
import { AbsoluteFill, OffthreadVideo, staticFile, useVideoConfig } from "remotion";
import { drift, track, useSeconds } from "../motion";
import { ShaderCanvas } from "../ShaderCanvas";

export type Grade = "film" | "archive" | "none";
const GRADES: Record<Grade, number> = { none: 0, film: 1, archive: 2 };
const resolve = (src: string) => (/^(https?:|data:|blob:)/.test(src) ? src : staticFile(src));

const SHADER = `
uniform vec2 uFocus; uniform float uZoom, uWhole, uGrade;
vec3 pick(vec2 q, float lod){ return pow(textureLod(uImg,clamp(q,.001,.999),lod).rgb,vec3(2.2)); }
vec3 grade(vec3 c){
  float l=dot(c,vec3(.30,.59,.11));
  if(uGrade>1.5){ c=mix(vec3(l),c,.12)*vec3(1.10,.96,.78); c=c*.93+.012; }
  else if(uGrade>.5){ c=mix(vec3(l),c,.88); c*=mix(vec3(.90,.98,1.10),vec3(1.10,1.,.88),smoothstep(.02,.55,l)); }
  return c;
}
vec3 shade(vec2 frag){
  vec2 size=vec2(textureSize(uImg,0)); float ia=size.x/size.y, fa=uRes.x/uRes.y;
  vec2 tc=frag/uRes;
  vec2 cover=ia>fa?vec2(fa/ia,1.):vec2(1.,ia/fa), whole=ia>fa?vec2(1.,ia/fa):vec2(fa/ia,1.);
  vec2 f=vec2(uFocus.x,1.-uFocus.y);
  vec2 span=cover/uZoom; vec2 mid=clamp(f,span*.5,1.-span*.5);
  float lod=max(log2(size.y*span.y/uRes.y),0.);
  vec3 c;
  if(uWhole>.5){
    // the full picture on a soft, dark copy of itself
    float bl=max(log2(size.y/uRes.y)+5.2,4.); c=vec3(0.);
    for(float i=0.;i<9.;i++){ float a=i*2.4; c+=pick(mid+(tc-.5)*span*.8+vec2(cos(a),sin(a))*.02*sqrt(i),bl); }
    c=grade(c/9.)*.20;
    vec2 q=(tc-vec2(.5,.545))*whole/(1.+(uZoom-1.)*.55)*1.10+.5;
    vec2 e=abs(q-.5)-.5, px=fwidth(q)*.8;
    vec2 in_=smoothstep(px,-px,e); float sh=max(e.x*uRes.x/whole.x,e.y*uRes.y/whole.y)/min(uRes.x,uRes.y);
    c*=1.-.72*exp(-max(sh,0.)*13.);
    c=mix(c,grade(pick(q,max(log2(size.y*whole.y/uRes.y),0.))),in_.x*in_.y);
  } else c=grade(pick(mid+(tc-.5)*span,lod));
  if(uGrade>.5){
    vec2 uv=toUv(frag);
    c+=vec3(1.,.55,.24)*.050*exp(-length(uv-vec2(.62,.70))*2.2)*(.8+.2*sin(uTime*.4));
    vec3 m=starLayer(uv+vec2(uTime*.006,uTime*.010),9.,.35,3.2,5.)+starLayer(uv*1.3-vec2(uTime*.008,-uTime*.006),15.,.3,2.,9.);
    c+=vec3(1.,.86,.66)*m*.055;
  }
  return c*1.12;
}`;

/** The author's own picture: slow camera, film grade, floating dust. */
export const Photo: React.FC<{
  duration: number;
  src: string;
  /** Point of interest, [0..1, 0..1] from the top left. The camera moves towards it. */
  focus?: [number, number];
  fit?: "cover" | "whole";
  grade?: Grade;
}> = ({ duration: e, src, focus = [0.5, 0.42], fit = "cover", grade = "film" }) => {
  const t = useSeconds();
  const sway = 0.004;
  return (
    <ShaderCanvas
      shader={SHADER}
      textures={{ uImg: resolve(src) }}
      uniforms={{
        uFocus: [
          track(t, [[-1, 0.5 + (focus[0] - 0.5) * 0.45], [e + 1, focus[0]]]) + drift(t * 0.16, 1) * sway,
          track(t, [[-1, 0.5 + (focus[1] - 0.5) * 0.45], [e + 1, focus[1]]]) + drift(t * 0.13, 2) * sway,
        ],
        uZoom: track(t, [[-1, 1.04], [e + 1, 1.24]]),
        uWhole: fit === "whole" ? 1 : 0,
        uGrade: GRADES[grade],
      }}
    />
  );
};

const FILTERS: Record<Grade, string> = {
  none: "none",
  film: "saturate(.88) contrast(1.07) brightness(.96)",
  archive: "grayscale(.88) sepia(.32) contrast(1.05) brightness(.95)",
};

/** The author's own footage in the same grade. Its sound is not used. */
export const Clip: React.FC<{ duration: number; src: string; startAt?: number; grade?: Grade }> = ({
  duration: e,
  src,
  startAt = 0,
  grade = "film",
}) => {
  const t = useSeconds();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: "#000", overflow: "hidden" }}>
      <OffthreadVideo
        src={resolve(src)}
        muted
        trimBefore={Math.round(startAt * fps)}
        style={{ width: "100%", height: "100%", objectFit: "cover", scale: String(track(t, [[-1, 1.02], [e + 1, 1.1]])), filter: FILTERS[grade] }}
      />
      {grade === "none" ? null : (
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 46%, transparent 45%, rgba(3,4,9,.55) 100%)" }} />
      )}
    </AbsoluteFill>
  );
};
