import React from "react";
import type { LookName } from "../film";
import { LOOK_GLSL, lookUniforms } from "../looks";
import { useSeconds } from "../motion";
import { ShaderCanvas } from "../ShaderCanvas";

const SHADER = `${LOOK_GLSL}
uniform float uGo;
vec3 shade(vec2 frag){
  vec2 uv=toUv(frag); vec2 q=rot(.5+uGo*.10)*uv;
  float w=fbm3(vec3(q*1.4,2.+uTime*.006))-.47, n=fbm5(vec3(q*1.9+w*1.7,5.+uTime*.008));
  float veil=smoothstep(.34,.78,n);
  vec3 c=mix(uEdge*.030,mix(uEdge,uMid,.40)*.17,veil)+uCore*.012*pow(veil,4.);
  c*=.42+.58*smoothstep(.10,.62,length(uv*vec2(1.,.72)));       // calm centre for words
  // three depths drifting past at their own pace
  c+=starLayer(q*(1.-uGo*.10),46.,.5,.85,1.)*.45+starLayer(q*(1.-uGo*.20),23.,.42,1.05,2.)*.75+starLayer(q*(1.-uGo*.34),9.,.32,1.4,3.)*1.1;
  return c;
}`;

/** A quiet sky that leaves room for words. */
export const Stars: React.FC<{ duration: number; look?: LookName }> = ({ duration, look = "ice" }) => {
  const t = useSeconds();
  return <ShaderCanvas shader={SHADER} uniforms={{ ...lookUniforms(look), uGo: t / Math.max(duration, 10) }} />;
};
