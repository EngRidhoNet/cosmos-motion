import React from "react";
import type { LookName } from "../film";
import { LOOK_GLSL, lookUniforms } from "../looks";
import { track, useSeconds } from "../motion";
import { ShaderCanvas } from "../ShaderCanvas";

const SHADER = `${LOOK_GLSL}
uniform float uZoom, uGo;
/* One depth layer: soft bodies on a jittered grid, each wobbling on its own. */
vec4 layer(vec2 uv, float scale, float seed, float blur, float focus){
  vec2 p=uv*scale, base=floor(p); vec4 acc=vec4(0.);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 id=base+vec2(x,y); vec3 h=hash3(id+seed*19.7), k=hash3(id*1.31+seed*7.3);
    if(k.z<.16) continue;
    vec2 c=id+.5+(h.xy-.5)*.46+.09*vec2(sin(uTime*(.22+.2*k.x)+h.x*6.3),cos(uTime*(.19+.2*k.y)+h.y*6.3));
    vec2 d=p-c; float a=atan(d.y,d.x), R=.30+.17*h.z;
    vec2 dir=vec2(cos(a),sin(a));
    float wob=fbm3(vec3(dir*1.25+h.xy*9.,uTime*.11+k.x*5.))-.47;
    float r=length(d*vec2(1.,1.+.22*(k.y-.5))), e=r-R*(1.+wob*.42);
    float soft=.006+blur;
    float in_=smoothstep(soft,-soft,e); if(in_<=.001&&e>.25) continue;
    float mem=exp(-pow(e/(.013+blur*.8),2.)), inner=exp(-pow((e+.032)/(.016+blur),2.));
    vec2 nc=d-R*.25*(k.xy-.5); float nr=length(nc)-R*(.35+.07*sin(a*2.+h.x*6.));
    float nuc=smoothstep(soft*1.3,-soft*1.3,nr), nm=exp(-pow(nr/(.012+blur),2.));
    float chrom=fbm5(vec3(nc*13.+h.xy*7.,uTime*.05)), cyt=fbm5(vec3(d*8.5+h.yx*11.,uTime*.07+3.));
    float gr=smoothstep(.62,.72,fbm3(vec3(d*24.+h.xy*31.,uTime*.09)))*focus;
    float depth=sat(-e/R);
    vec3 col=mix(uEdge,uMid,.35+.5*k.x)*(.13+.42*cyt*cyt*2.)*(1.-.35*depth);
    col+=uMid*(mem*1.05+inner*.24)+uCore*mem*pow(sat(dir.x*.5+dir.y*.7),2.)*.95;
    col+=uCore*gr*.42*in_*(1.-nuc);
    col=mix(col,mix(uMid*.55,uCore,smoothstep(.34,.70,chrom))*(.42+.55*chrom),nuc*.86);
    col+=uCore*nm*.40+uCore*exp(-pow(length(nc-R*.05)/(R*.085+blur),2.))*.55;
    float al=sat(in_*.80+mem*.5);
    acc.rgb=mix(acc.rgb,col,al); acc.a=max(acc.a,al);
    acc.rgb+=uMid*.045*exp(-max(e,0.)*16.)*(1.-al);
  }
  return acc;
}
vec3 shade(vec2 frag){
  vec2 uv=rot(uGo*.16)*toUv(frag)*uZoom+vec2(uGo*.05,-uGo*.09);
  float l=length(toUv(frag)-vec2(.10,.24));
  vec3 c=mix(uEdge*.34+uMid*.05,uEdge*.05,smoothstep(.0,1.05,l));
  c+=uCore*.05*exp(-l*3.2);
  vec4 a=layer(uv*.92+3.1,5.6,1.,.115,0.); c=mix(c,a.rgb*.42+c*.35,a.a*.62);
  vec4 b=layer(uv+vec2(uGo*.03,0.),3.5,2.,.042,.35); c=mix(c,b.rgb*.80,b.a*.84);
  vec4 d=layer(uv*1.06+vec2(uGo*.07,uGo*.02)+7.7,2.05,3.,.0025,1.); c=mix(c,d.rgb*1.12,d.a*.93);
  // drifting specks between the lens and the slide
  c+=uCore*(starLayer(uv*1.1+uGo*.06,13.,.55,2.6,4.)+starLayer(uv*1.3-uGo*.05,7.,.4,4.2,6.)*.5)*.22;
  return c*(.62+.62*exp(-l*1.5));
}`;

/** Living cells, three depths deep. */
export const Cells: React.FC<{ duration: number; look?: LookName }> = ({ duration: e, look = "emerald" }) => {
  const t = useSeconds();
  return (
    <ShaderCanvas
      shader={SHADER}
      exposure={1.25}
      uniforms={{ ...lookUniforms(look), uZoom: track(t, [[-1, 1.12], [e + 1, 0.8]]), uGo: t * 0.12 }}
    />
  );
};
