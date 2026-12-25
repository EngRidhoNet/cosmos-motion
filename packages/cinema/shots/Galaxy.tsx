import React from "react";
import { ShaderCanvas } from "../ShaderCanvas";
import { track, useSeconds } from "../motion";

const SHADER = `
uniform float uElev, uDist, uSpin, uRoll;
vec4 disc(vec3 p){           // rgb emission, a extinction
  float r=length(p.xz);
  if(r>1.75) return vec4(0.);
  float a=atan(p.z,p.x)+uSpin;
  vec2 q=vec2(cos(a),sin(a))*r;
  float w=fbm3(vec3(q*3.2,1.7))-.47;
  float ph=2.*a-5.2*log(r+.045)+w*2.6;
  float arm=pow(.5+.5*cos(ph),2.4);
  float arm2=pow(.5+.5*cos(2.*ph+1.2),3.)*.35;
  float lane=pow(.5+.5*cos(ph+.95),5.);
  float n=fbm5(vec3(q*8.5,p.y*7.+3.));
  float h=.020+.028*r;
  float v=exp(-abs(p.y)/h);
  float fall=exp(-r*1.9)*(1.-smoothstep(1.15,1.7,r));
  float br=sqrt(dot(p*vec3(1.,1.45,1.),p*vec3(1.,1.45,1.)));
  float bulge=exp(-br*11.)*6.+exp(-br*4.6)*.34;
  vec3 young=mix(vec3(1.,.70,.45),vec3(.42,.62,1.),smoothstep(.12,.62,r));
  vec3 e=young*(arm*1.25+arm2+.05)*smoothstep(.25,.72,n)*fall*v*6.4;
  float hii=smoothstep(.60,.74,fbm3(vec3(q*15.,9.)))*arm;
  e+=vec3(1.,.24,.34)*hii*fall*v*8.;
  e+=vec3(1.,.72,.42)*bulge*1.15;
  float dust=(lane*2.+.2)*smoothstep(.42,.70,fbm5(vec3(q*6.,21.)+w))*exp(-abs(p.y)/.014)*smoothstep(.06,.22,r)*(1.-smoothstep(.9,1.5,r));
  return vec4(e,dust*24.);
}
vec3 shade(vec2 frag){
  vec2 uv=rot(uRoll)*(toUv(frag)-vec2(0.,.10));
  float ce=cos(uElev), se=sin(uElev);
  vec3 cd=vec3(0.,se,ce), ro=cd*uDist;
  vec3 right=vec3(1.,0.,0.), up=cross(cd,right);
  vec3 rd=normalize(right*uv.x+up*uv.y-cd*1.35);
  vec3 bg=starfield(uv*.9+3.,1.)*.8;
  float H=.26, t0=(H-ro.y)/rd.y, t1=(-H-ro.y)/rd.y;
  float a=max(min(t0,t1),0.), b=min(max(t0,t1),uDist+2.4);
  vec3 col=vec3(0.); float T=1.;
  if(b>a){
    const float N=52.; float dt=(b-a)/N, t=a+dt*hash1(frag+fract(uTime)*47.);
    for(float i=0.;i<N;i++){
      vec3 p=ro+rd*t; vec4 s=disc(p);
      col+=T*s.rgb*dt*1.35; T*=exp(-s.a*dt*vec3(1.).x); t+=dt;
    }
  }
  // resolved stars embedded in the plane
  float tp=-ro.y/rd.y; vec3 pp=ro+rd*tp; float r=length(pp.xz);
  if(tp>0.&&r<1.7){
    vec2 q=rot(uSpin)*pp.xz;
    vec4 s=disc(vec3(pp.x,0.,pp.z)); float lum=dot(s.rgb,vec3(.33));
    float foot=1.35/tp;
    vec3 st=(starLayer(q*foot,58./foot,.8,.85,8.)+starLayer(q*foot,27./foot,.6,1.05,5.)*1.5);
    col+=st*sat(lum*.9)*.9*T;
  }
  return col+bg*T*(1.-.6*exp(-r*1.2)*step(0.,tp));
}`;

/** A barred-free grand-design spiral: volumetric disc, dust lanes, H II. */
export const Galaxy: React.FC<{ duration: number }> = ({ duration }) => {
  const t = useSeconds();
  const e = duration;
  return (
    <ShaderCanvas
      shader={SHADER}
      exposure={1.05}
      uniforms={{
        uElev: track(t, [[-1, 1.02], [e, 0.42]]),
        uDist: track(t, [[-1, 3.7], [e + 1, 1.95]]),
        uSpin: t * 0.035 + 0.6,
        uRoll: track(t, [[-1, -0.5], [e, -0.24]]),
      }}
    />
  );
};
