/** Shared GLSL prelude for every ShaderCanvas shot. */
export const GLSL_COMMON = `#version 300 es
precision highp float;
precision highp sampler3D;
out vec4 outColor;
uniform vec2 uRes;
uniform float uTime, uExposure, uGrain;
uniform sampler3D uNoise;
uniform sampler2D uPaint0, uPaint1;

#define PI 3.14159265359
#define sat(x) clamp(x, 0., 1.)

/* Short side spans [-.5, .5]; +y is up. Same framing in 9:16 and 16:9. */
vec2 toUv(vec2 frag){ return (frag - .5*uRes) / min(uRes.x, uRes.y); }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }

float hash1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 hash3(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }

/* Value noise from a wrapped 32^3 lattice; quintic so gradients stay smooth. */
float n3(vec3 p){
  vec3 i=floor(p), f=fract(p);
  f=f*f*f*(f*(f*6.-15.)+10.);
  return textureLod(uNoise,(i+f+.5)/32.,0.).r;
}
const mat3 M3 = mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float fbm3(vec3 p){ return .5*n3(p)+.25*n3(M3*p*2.02+7.1)+.125*n3(p*4.1+M3[0]*13.)+.0625*n3(M3*p*8.3+3.7); }
float fbm5(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n3(p); p=M3*p*2.03+5.3; a*=.5; } return s; }
float fbm2(vec2 p, float z){ return fbm5(vec3(p,z)); }

/* One layer of point stars. Size is measured in *pixels* and never drops
   below ~1px, so stars glide sub-pixel smoothly instead of flickering. */
vec3 starLayer(vec2 uv, float scale, float density, float px, float seed){
  vec2 g=uv*scale, id=floor(g), f=fract(g)-.5;
  vec3 h=hash3(id+seed*17.3), k=hash3(id*1.7+seed*5.1+31.);
  if(h.z>density) return vec3(0.);
  vec2 d=(f-(h.xy-.5)*.7)/scale*min(uRes.x,uRes.y);
  float mag=pow(k.x,5.);
  px*=max(min(uRes.x,uRes.y)/1080.,.55);
  float r=px*(.75+1.5*mag);
  float core=exp(-dot(d,d)/(r*r));
  float halo=mag*.10*exp(-length(d)/(r*3.2))*smoothstep(.5,.15,length(f));
  float tw=.85+.15*sin(uTime*(.5+k.y*1.4)+k.z*6.283);
  vec3 tint=mix(vec3(1.,.74,.50),vec3(.62,.78,1.),smoothstep(.15,.85,k.y));
  tint=mix(tint,vec3(1.),.35);
  return tint*(core*(.25+3.2*mag)+halo*3.)*tw;
}
vec3 starfield(vec2 uv, float px){
  return starLayer(uv,46.,.55,px*.85,1.)*.45
       + starLayer(uv*rot(.6),24.,.45,px,2.)*.8
       + starLayer(uv*rot(1.3),10.,.35,px*1.35,3.)*1.3;
}

/* Filmic curve (Hable-style ACES fit) + grain + dither: one grade for all. */
vec3 aces(vec3 x){ return sat((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14)); }
vec3 finish(vec3 c, vec2 frag){
  vec2 v=(frag-.5*uRes)/uRes;
  c*=1.-.55*smoothstep(.25,.95,length(v*vec2(1.05,1.12))*1.15);
  c=aces(max(c,0.)*uExposure);
  c=pow(c,vec3(1./2.2));
  float l=dot(c,vec3(.3,.6,.1));
  float g=hash1(frag+fract(uTime*7.13)*917.)+hash1(frag+fract(uTime*3.71)*613.+71.)-1.;
  return c+g*(.0075+.012*l*(1.-l))*uGrain;
}
`;
