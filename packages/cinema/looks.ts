import type { LookName, TimeName } from "./film";

type C = readonly [number, number, number];

/** Light, body and shadow colour of a scene, in linear RGB. */
export const LOOKS: Record<LookName, { core: C; mid: C; edge: C }> = {
  ember: { core: [1, 0.6, 0.27], mid: [0.88, 0.23, 0.24], edge: [0.1, 0.34, 0.5] },
  ice: { core: [0.72, 0.88, 1], mid: [0.2, 0.46, 0.95], edge: [0.13, 0.15, 0.48] },
  emerald: { core: [0.88, 1, 0.55], mid: [0.12, 0.68, 0.4], edge: [0.03, 0.26, 0.36] },
  violet: { core: [1, 0.7, 0.82], mid: [0.58, 0.22, 0.85], edge: [0.1, 0.16, 0.52] },
  gold: { core: [1, 0.84, 0.5], mid: [0.95, 0.46, 0.12], edge: [0.36, 0.13, 0.09] },
};
export const LOOK_GLSL = "uniform vec3 uCore, uMid, uEdge;\n";
export const lookUniforms = (look: LookName = "ember") => {
  const { core, mid, edge } = LOOKS[look];
  return { uCore: core, uMid: mid, uEdge: edge };
};

interface Sky {
  zenith: C;
  horizon: C;
  sun: C;
  /** Position relative to the horizon line, in short-side units. */
  sunAt: readonly [number, number];
  sunSize: number;
  stars: number;
  cloud: number;
  /** Overall light falling on the land or sea. */
  ambient: number;
}
export const SKIES: Record<TimeName, Sky> = {
  dawn: { zenith: [0.055, 0.12, 0.27], horizon: [0.95, 0.46, 0.27], sun: [1, 0.62, 0.34], sunAt: [0.1, 0.075], sunSize: 0.03, stars: 0.12, cloud: 0.5, ambient: 0.75 },
  day: { zenith: [0.07, 0.22, 0.52], horizon: [0.52, 0.7, 0.84], sun: [1, 0.93, 0.8], sunAt: [0.2, 0.62], sunSize: 0.034, stars: 0, cloud: 0.62, ambient: 1.1 },
  dusk: { zenith: [0.07, 0.06, 0.2], horizon: [0.92, 0.27, 0.13], sun: [1, 0.44, 0.18], sunAt: [-0.09, 0.05], sunSize: 0.036, stars: 0.25, cloud: 0.6, ambient: 0.6 },
  night: { zenith: [0.006, 0.013, 0.036], horizon: [0.035, 0.085, 0.14], sun: [0.78, 0.88, 1], sunAt: [0.13, 0.5], sunSize: 0.026, stars: 1, cloud: 0.3, ambient: 0.2 },
  storm: { zenith: [0.035, 0.045, 0.06], horizon: [0.2, 0.24, 0.27], sun: [0.62, 0.7, 0.76], sunAt: [-0.1, 0.3], sunSize: 0, stars: 0, cloud: 1, ambient: 0.4 },
};

export const skyUniforms = (time: TimeName = "dusk", rise = 0) => {
  const s = SKIES[time];
  return {
    uZenith: s.zenith,
    uHorizon: s.horizon,
    uSunCol: s.sun,
    uSunAt: [s.sunAt[0], s.sunAt[1] + rise, s.sunSize],
    uSky: [s.stars, s.cloud, s.ambient],
  };
};

/** `skyAt(p)`: p is relative to the horizon, in short-side units, y up. */
export const SKY_GLSL = `
uniform vec3 uZenith, uHorizon, uSunCol, uSunAt, uSky;
vec3 skyAt(vec2 p, float detail){
  float y=max(p.y,0.);
  vec2 s=p-uSunAt.xy; float d=length(s);
  float low=exp(-max(uSunAt.y,0.)*4.);
  vec3 c=mix(uHorizon,uZenith,1.-exp(-y*3.4));
  c+=uSunCol*uHorizon*low*.55*exp(-length(s*vec2(.75,1.9))*3.2);
  c+=uSunCol*(uSky.z+.12)*(.010/(d*d+.018)+.16*exp(-d*4.5));
  if(detail>.5){
    // layered cloud, seen in perspective and lit from the sun's side
    vec2 q=vec2(p.x,1.)/(y+.22); q.x+=uTime*.012;
    float w=fbm3(vec3(q*.9,uTime*.01));
    float n=fbm5(vec3(q*vec2(1.15,2.1)+w*1.3,4.));
    float n2=fbm5(vec3((q+normalize(vec2(-s.x,.6))*-.09)*vec2(1.15,2.1)+w*1.3,4.));
    float cov=smoothstep(.62-.20*uSky.y,.80-.10*uSky.y,n)*smoothstep(0.,.10,y);
    float edge=sat((n-n2)*6.+.42);
    vec3 cl=mix(uZenith*.75+uHorizon*.10,uSunCol*(uSky.z*.85+.06)+uHorizon*.25,edge*(.35+.65*exp(-d*1.6)));
    float a=cov*(.35+.5*uSky.y);
    if(uSky.x>0.){
      vec3 st=starfield(rot(.35)*p*.95+7.,1.)*smoothstep(.0,.35,y);
      c+=st*uSky.x*(1.-a)*.8;
    }
    c+=uSunCol*smoothstep(uSunAt.z+.0012,uSunAt.z-.0012,d)*step(.001,uSunAt.z)*(uSky.x>.9?1.6:7.)*(1.-a*.75);
    c=mix(c,cl,a);
  }
  return c;
}`;
