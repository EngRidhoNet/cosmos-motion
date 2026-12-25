import { staticFile } from "remotion";

export type Vec3 = [number, number, number];
const D = Math.PI / 180;

export const lonLatToVec = (lon: number, lat: number): Vec3 => [
  Math.cos(lat * D) * Math.sin(lon * D),
  Math.sin(lat * D),
  Math.cos(lat * D) * Math.cos(lon * D),
];

export interface GlobeCamera {
  lon: number;
  lat: number;
  /** Distance from the centre, in Earth radii. */
  dist: number;
  focal?: number;
  roll?: number;
  /** Lens shift in short-side units; keeps perspective undistorted. */
  offset?: [number, number];
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a);
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Mirrors the GLSL camera so 2D overlays stick to the rendered globe. */
export const makeProjector = (cam: GlobeCamera, w: number, h: number) => {
  const { focal = 1.6, roll = 0, offset = [0, 0] } = cam;
  const dir = lonLatToVec(cam.lon, cam.lat);
  const right = norm(cross([0, 1, 0], dir));
  const up = cross(dir, right);
  const ro: Vec3 = [dir[0] * cam.dist, dir[1] * cam.dist, dir[2] * cam.dist];
  const c = Math.cos(roll);
  const s = Math.sin(roll);
  const unit = Math.min(w, h);
  return (p: Vec3) => {
    const rel: Vec3 = [p[0] - ro[0], p[1] - ro[1], p[2] - ro[2]];
    const z = -dot(rel, dir);
    const u = (focal * dot(rel, right)) / z;
    const v = (focal * dot(rel, up)) / z;
    const len = Math.hypot(...rel);
    // closest approach of the sight line to the planet's centre
    const along = -dot(ro, rel) / len;
    const miss = Math.sqrt(Math.max(0, cam.dist ** 2 - along ** 2));
    const behind = len > along;
    const visible = behind ? Math.min(1, Math.max(0, (miss - 0.985) / 0.03)) : 1;
    return {
      x: w / 2 + (offset[0] + c * u - s * v) * unit,
      y: h / 2 - (offset[1] + s * u + c * v) * unit,
      visible,
    };
  };
};

/** Great-circle point at fraction k, lifted off the surface mid-way. */
export const arcPoint = (a: Vec3, b: Vec3, k: number, lift: number): Vec3 => {
  const om = Math.acos(Math.min(1, Math.max(-1, dot(a, b))));
  const s = Math.sin(om) || 1;
  const r = 1.004 + lift * om * Math.sin(Math.PI * k);
  const p = Math.sin((1 - k) * om) / s;
  const q = Math.sin(k * om) / s;
  return [(a[0] * p + b[0] * q) * r, (a[1] * p + b[1] * q) * r, (a[2] * p + b[2] * q) * r];
};

export const earthTextures = () => ({
  uDay: staticFile("assets/earth/nasa_blue_marble_2048.jpg"),
  uCloud: staticFile("assets/earth/nasa_clouds_1024.png"),
  uSpec: staticFile("assets/earth/nasa_specular_2048.jpg"),
});

export const globeUniforms = (cam: GlobeCamera, sun: { lon: number; lat: number }) => ({
  uCam: [cam.lon * D, cam.lat * D, cam.dist, cam.focal ?? 1.6],
  uLens: [cam.offset?.[0] ?? 0, cam.offset?.[1] ?? 0, cam.roll ?? 0],
  uSun: lonLatToVec(sun.lon, sun.lat),
});

export const EARTH_GLSL = `
uniform vec4 uCam; uniform vec3 uLens, uSun; uniform float uCloudDrift;
const float HR=.0062, RA=1.037;
const vec3 BR=vec3(7.0,16.4,40.);
vec3 ll(float lon,float lat){ return vec3(cos(lat)*sin(lon),sin(lat),cos(lat)*cos(lon)); }
vec2 sph(vec3 ro, vec3 rd, float r){ float b=dot(ro,rd), c=dot(ro,ro)-r*r, h=b*b-c; if(h<0.) return vec2(1e9,-1e9); h=sqrt(h); return vec2(-b-h,-b+h); }
void camera(vec2 uv, out vec3 ro, out vec3 rd){
  vec3 d=ll(uCam.x,uCam.y), r=normalize(cross(vec3(0.,1.,0.),d)), u=cross(d,r);
  vec2 q=rot(uLens.z)*(uv-uLens.xy);
  ro=d*uCam.z; rd=normalize(r*q.x+u*q.y-d*uCam.w);
}
vec2 equi(vec3 n){ return vec2(atan(n.x,n.z)/(2.*PI)+.5, asin(clamp(n.y,-1.,1.))/PI+.5); }
float depthToSun(vec3 p){
  float b=dot(p,uSun), m2=dot(p,p)-b*b;
  float shade_=b<0.?smoothstep(.972,.9995,sqrt(max(m2,0.))):1.;
  float t1=sph(p,uSun,RA).y, dt=t1/5., s=0.;
  for(float i=0.;i<5.;i++){ s+=exp(-(length(p+uSun*(i+.5)*dt)-1.)/HR); }
  return s*dt+(1.-shade_)*2.;
}
/* Single Rayleigh scattering: gives the blue limb and the red terminator. */
vec3 sky(vec3 ro, vec3 rd, float tmax, out vec3 trans){
  vec2 a=sph(ro,rd,RA); trans=vec3(1.);
  float t0=max(a.x,0.), t1=min(a.y,tmax); if(t1<=t0) return vec3(0.);
  const float N=16.; float dt=(t1-t0)/N, od=0.; vec3 s=vec3(0.);
  for(float i=0.;i<N;i++){
    vec3 p=ro+rd*(t0+(i+.5)*dt); float d=exp(-(length(p)-1.)/HR)*dt;
    od+=d; s+=d*exp(-BR*(od+depthToSun(p)));
  }
  trans=exp(-BR*od);
  float mu=dot(rd,uSun);
  return s*BR*(.0597*(1.+mu*mu)*16.+.55*pow(sat(mu),24.));
}
float cloudAt(vec3 n, float lod){
  float c=cos(uCloudDrift), s=sin(uCloudDrift); n.xz=mat2(c,-s,s,c)*n.xz;
  float d=textureLod(uCloud,equi(n),max(lod-1.,0.)).a*1.7;
  return sat(d*(.72+.56*fbm3(n*38.)));
}
vec3 surface(vec3 ro, vec3 rd, float t){
  vec3 n=normalize(ro+rd*t); float ndv=max(dot(n,-rd),.12);
  float lod=log2(t/(uCam.w*min(uRes.x,uRes.y))*2048./(2.*PI)/sqrt(ndv)+1e-4);
  vec3 day=pow(textureLod(uDay,equi(n),max(lod,0.)).rgb,vec3(2.2));
  float water=textureLod(uSpec,equi(n),max(lod,0.)).r;
  day=mix(day,day*(.82+.4*fbm3(n*90.)),.7*(1.-water));
  float mu=dot(n,uSun);
  float lit=smoothstep(-.06,.22,mu)*max(mu,.0)+.02*smoothstep(-.2,.05,mu);
  float cl=cloudAt(n,lod), sh=cloudAt(normalize(n+uSun*.012),lod);
  vec3 sunT=exp(-BR*depthToSun(n*1.0015)*1.);
  vec3 c=day*1.25*(1.-.55*sh);
  vec3 hv=normalize(uSun-rd);
  c+=water*vec3(1.,.86,.66)*(pow(max(dot(n,hv),0.),160.)*.15+pow(max(dot(n,hv),0.),22.)*.014)*(1.-cl);
  c=mix(c,vec3(.95),sat(cl*1.15)*.92);
  return c*lit*sunT*1.75+day*vec3(.10,.16,.30)*.035+cl*vec3(.10,.16,.30)*.012;
}
/* Only the planet's outline needs supersampling; everything else is smooth. */
bool onLimb(vec2 frag){
  vec3 ro,rd; camera(toUv(frag),ro,rd); float b=dot(ro,rd), miss=sqrt(max(dot(ro,ro)-b*b,0.));
  return abs(miss-1.)<2.*uCam.z/(uCam.w*min(uRes.x,uRes.y));
}
`;
