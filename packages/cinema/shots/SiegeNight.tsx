import React, { useMemo } from "react";
import { Painter, ShaderCanvas } from "../ShaderCanvas";
import { rand, ramp, track, useSeconds } from "../motion";

const SHADER = `
uniform vec2 uWin; uniform float uZoom, uWarm;
float beam(vec2 uv, vec2 o, float a, float width){
  vec2 d=uv-o; vec2 dir=vec2(sin(a),cos(a)); float al=dot(d,dir), ac=abs(dot(d,vec2(dir.y,-dir.x)));
  float w=.006+al*width; float e=exp(-ac*ac/(w*w)*1.6);
  return al>0.?e*exp(-al*.85)*.030/(w+.02)*(.75+.5*fbm3(vec3(uv*5.+uTime*.03,al*2.))):0.;
}
vec3 shade(vec2 frag){
  vec2 uv=toUv(frag), tc=frag/uRes;
  vec2 q=(uv-uWin)/(1.+.10*uZoom)+uWin;
  float y=q.y+.05;
  vec3 c=mix(vec3(.030,.052,.088),vec3(.006,.012,.030),smoothstep(-.1,.9,y));
  float pulse=.72+.28*n3(vec3(uTime*.9,2.,5.));
  c+=vec3(.36,.085,.025)*exp(-pow(max(y+.06,0.)*5.2,1.25))*exp(-pow((q.x+.34)*1.9,2.))*pulse*.85;
  c+=vec3(.16,.05,.025)*exp(-max(y+.06,0.)*4.)*.30;
  float cl=fbm5(vec3(q.x*1.7+uTime*.010,q.y*3.4,uTime*.013)); cl=smoothstep(.42,.75,cl);
  c+=vec3(.020,.030,.048)*cl;
  float b=beam(q,vec2(-.40,-.12),.40+.20*sin(uTime*.17),.030)
         +beam(q,vec2(.44,-.12),-.52+.17*sin(uTime*.14+1.7),.027)
         +.7*beam(q,vec2(.10,-.12),-.05+.24*sin(uTime*.11+3.6),.022);
  c+=vec3(.52,.66,.86)*b*(.15+.55*cl);
  c+=starfield(q*.9+7.,.8)*.18*(1.-cl)*smoothstep(.2,.7,y);
  vec4 p=texture(uPaint0,tc);
  c=mix(c,pow(p.rgb/max(p.a,1e-3),vec3(2.2))*.85,p.a);
  // the one lit window
  // frosted glass: the interior stays soft however close we come
  vec4 e=vec4(0.); vec2 asp=vec2(min(uRes.x,uRes.y))/uRes;
  for(int i=0;i<22;i++){ float k=float(i)+.5,r=sqrt(k/22.)*.0042*uZoom,a=k*2.39996; e+=texture(uPaint1,tc+vec2(cos(a),sin(a))*r*asp); } e/=22.;
  e*=.80+.45*fbm3(vec3((uv-uWin)/uZoom*70.,2.));
  float glass=smoothstep(.5,.51,texture(uPaint1,tc).a);
  e.rgb*=glass; vec3 warm=vec3(1.,.55,.20);
  c=mix(c,pow(e.rgb,vec3(2.2))*1.55*uWarm,glass);
  float d=length((uv-uWin)*vec2(1.,.8))/uZoom;
  c+=warm*uWarm*(.0011/(d*d+.0040)/uZoom+.030*exp(-d*7.)/uZoom);
  // snowfall: soft flakes at seven depths, never thinner than a pixel
  for(float i=0.;i<7.;i++){
    float k=1.+i*.62, s=9./k*1.9; float zoomp=1.+(uZoom-1.)*.16*k;
    vec2 g=(uv-uWin)/zoomp*s+vec2(uTime*(.34+.10*k)+.35*sin(uTime*.35+i),uTime*(.62+.34*k))*1.0+i*17.3;
    vec2 id=floor(g); vec3 h=hash3(id+i*37.);
    vec2 f=fract(g)-.5-(h.xy-.5)*.62-.13*vec2(sin(uTime*(.7+h.z)+h.x*30.),cos(uTime*.6+h.y*30.));
    float r=(.0011+.00125*k*(.5+h.z))*s;
    float fl=smoothstep(r*1.5,r*.25,length(f*vec2(1.,.9)));
    c+=mix(vec3(.40,.50,.66),warm*1.5,uWarm*.75*exp(-d*5.))*fl*(.50-.045*i)*step(.30,h.y);
  }
  return c;
}`;

type Ctx = CanvasRenderingContext2D;
const STONE = "rgb(40,48,62)";

/** Skyline in unit coordinates: x right, y up from the ground line. */
const skyline = (ctx: Ctx) => {
  ctx.fillStyle = "rgb(38,46,62)";
  ctx.beginPath();
  ctx.moveTo(-1.4, -0.4);
  ctx.lineTo(-1.4, 0.05);
  let x = -1.4;
  for (let i = 0; x < 1.4; i++) {
    const w = 0.035 + rand(i, 5) * 0.075;
    const y = 0.035 + rand(i, 6) * 0.05;
    ctx.lineTo(x, y);
    if (rand(i, 8) > 0.55) {
      ctx.lineTo(x + w * 0.5, y + 0.018);
    } else if (rand(i, 9) > 0.5) {
      ctx.lineTo(x + w * 0.3, y);
      ctx.lineTo(x + w * 0.3, y + 0.02);
      ctx.lineTo(x + w * 0.4, y + 0.02);
      ctx.lineTo(x + w * 0.4, y);
    }
    ctx.lineTo(x + w, y);
    x += w;
  }
  ctx.lineTo(1.4, -0.4);
  ctx.fill();

  // St Isaac's Cathedral
  ctx.save();
  ctx.translate(-0.17, 0.05);
  ctx.fillStyle = "rgb(30,37,52)";
  ctx.fillRect(-0.17, 0, 0.34, 0.075);
  ctx.beginPath();
  ctx.moveTo(-0.1, 0.075);
  ctx.lineTo(0, 0.112);
  ctx.lineTo(0.1, 0.075);
  ctx.fill();
  ctx.fillRect(-0.066, 0.1, 0.132, 0.052);
  for (let i = -5; i <= 5; i++) ctx.fillRect(i * 0.0128 - 0.0022, 0.1, 0.0044, 0.075);
  ctx.fillRect(-0.072, 0.15, 0.144, 0.008);
  ctx.fillRect(-0.055, 0.158, 0.11, 0.018);
  ctx.beginPath();
  ctx.moveTo(-0.057, 0.176);
  ctx.bezierCurveTo(-0.057, 0.228, -0.028, 0.25, 0, 0.254);
  ctx.bezierCurveTo(0.028, 0.25, 0.057, 0.228, 0.057, 0.176);
  ctx.fill();
  ctx.fillRect(-0.0125, 0.25, 0.025, 0.028);
  ctx.beginPath();
  ctx.ellipse(0, 0.278, 0.014, 0.013, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-0.0013, 0.288, 0.0026, 0.026);
  ctx.fillRect(-0.006, 0.3, 0.012, 0.0024);
  for (const sx of [-0.12, 0.12]) {
    ctx.fillRect(sx - 0.017, 0.075, 0.034, 0.03);
    ctx.beginPath();
    ctx.ellipse(sx, 0.105, 0.017, 0.02, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(sx - 0.001, 0.12, 0.002, 0.016);
  }
  ctx.restore();

  // Admiralty spire
  ctx.save();
  ctx.translate(0.33, 0.05);
  ctx.fillRect(-0.045, 0, 0.09, 0.05);
  ctx.fillRect(-0.028, 0.05, 0.056, 0.05);
  ctx.beginPath();
  ctx.ellipse(0, 0.1, 0.022, 0.016, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-0.0085, 0.11);
  ctx.lineTo(0, 0.315);
  ctx.lineTo(0.0085, 0.11);
  ctx.fill();
  ctx.fillRect(-0.006, 0.312, 0.013, 0.003);
  ctx.restore();
};

const WIN = { x: 0.0, y: -0.255 };

/** The seed bank's façade: three storeys, one window alight. */
const facade = (ctx: Ctx, glow: Ctx | null) => {
  const top = -0.075;
  const target = glow ?? ctx;
  if (!glow) {
    const g = ctx.createLinearGradient(0, top, 0, -1.1);
    g.addColorStop(0, "rgb(46,54,70)");
    g.addColorStop(0.35, "rgb(33,39,53)");
    g.addColorStop(1, "rgb(10,12,19)");
    ctx.fillStyle = "rgb(24,29,41)";
    ctx.beginPath();
    ctx.moveTo(-0.95, top);
    ctx.lineTo(-0.88, top + 0.06);
    ctx.lineTo(0.88, top + 0.06);
    ctx.lineTo(0.95, top);
    ctx.fill();
    for (const cx of [-0.62, -0.3, 0.24, 0.7]) {
      ctx.fillRect(cx, top + 0.05, 0.05, 0.05);
      ctx.fillStyle = "rgb(150,168,196)";
      ctx.fillRect(cx - 0.004, top + 0.098, 0.058, 0.007);
      ctx.fillStyle = "rgb(24,29,41)";
    }
    // snow on the roof
    ctx.fillStyle = "rgb(118,136,166)";
    ctx.beginPath();
    ctx.moveTo(-0.95, top);
    for (let i = 0; i <= 60; i++) {
      const x = -0.9 + (1.8 * i) / 60;
      ctx.lineTo(x, top + 0.052 + 0.012 * rand(i, 21) + (Math.abs(x) > 0.86 ? -0.03 : 0));
    }
    ctx.lineTo(0.95, top);
    ctx.fill();
    ctx.fillStyle = g;
    ctx.fillRect(-1.4, -1.4, 2.8, 1.4 + top);
    ctx.fillStyle = "rgb(62,72,92)";
    ctx.fillRect(-1.4, top - 0.018, 2.8, 0.02);
    ctx.fillStyle = "rgb(150,168,198)";
    ctx.fillRect(-1.4, top, 2.8, 0.008);
    for (let i = -70; i < 70; i++) {
      ctx.fillStyle = "rgb(24,29,41)";
      ctx.fillRect(i * 0.02, top - 0.028, 0.01, 0.01);
    }
  }
  for (let fl = 0; fl < 4; fl++) {
    const cy = WIN.y - fl * 0.27;
    if (!glow) {
      ctx.fillStyle = "rgb(50,59,77)";
      ctx.fillRect(-1.4, cy - 0.125, 2.8, 0.012);
      ctx.fillStyle = "rgb(128,146,176)";
      ctx.fillRect(-1.4, cy - 0.113, 2.8, 0.0042);
    }
    for (let i = -6; i <= 6; i++) {
      const x = WIN.x + i * 0.19;
      const lit = fl === 0 && i === 0;
      if (glow && !lit) continue;
      const W = 0.082;
      const H = 0.142;
      if (!glow) {
        ctx.fillStyle = STONE;
        ctx.fillRect(x - 0.095 - 0.012, cy - 0.113, 0.024, 0.27);
        ctx.fillStyle = "rgb(58,68,88)";
        ctx.fillRect(x - W / 2 - 0.013, cy - H / 2 - 0.008, W + 0.026, H + 0.02);
        ctx.beginPath();
        ctx.moveTo(x - 0.064, cy + H / 2 + 0.014);
        ctx.lineTo(x, cy + H / 2 + 0.041);
        ctx.lineTo(x + 0.064, cy + H / 2 + 0.014);
        ctx.fill();
        ctx.strokeStyle = "rgb(140,158,188)";
        ctx.lineWidth = 0.0045;
        ctx.beginPath();
        ctx.moveTo(x - 0.066, cy + H / 2 + 0.016);
        ctx.lineTo(x, cy + H / 2 + 0.044);
        ctx.lineTo(x + 0.066, cy + H / 2 + 0.016);
        ctx.stroke();
        const g = ctx.createLinearGradient(x, cy + H / 2, x, cy - H / 2);
        g.addColorStop(0, "rgb(12,17,29)");
        g.addColorStop(1, "rgb(23,31,48)");
        ctx.fillStyle = g;
        ctx.fillRect(x - W / 2, cy - H / 2, W, H);
        ctx.fillStyle = "rgb(152,170,200)";
        ctx.beginPath();
        ctx.ellipse(x, cy - H / 2 - 0.006, W / 2 + 0.014, 0.008, 0, 0, Math.PI, true);
        ctx.fillRect(x - W / 2 - 0.014, cy - H / 2 - 0.01, W + 0.028, 0.006);
        ctx.fill();
      }
      if (lit && glow) {
        const g = target.createRadialGradient(x + 0.012, cy - 0.03, 0.002, x, cy, 0.1);
        g.addColorStop(0, "rgb(255,222,160)");
        g.addColorStop(0.35, "rgb(246,166,78)");
        g.addColorStop(1, "rgb(150,70,26)");
        target.fillStyle = g;
        for (const sx of [0, 1]) {
          for (const [y0, y1] of [[-H / 2, -0.026], [-0.0232, 0.02], [0.0236, H / 2]]) {
            target.fillRect(sx ? x + 0.0022 : x - W / 2, cy + y0, W / 2 - 0.0022, y1 - y0);
          }
        }
        target.globalCompositeOperation = "source-atop";
        // shelves seen through the glass, and a figure bent over the table
        target.fillStyle = "rgb(120,56,20)";
        for (let s = 0; s < 3; s++) {
          target.fillRect(x - W / 2, cy + 0.055 - s * 0.024, W, 0.0022);
          for (let j = 0; j < 11; j++) {
            target.fillRect(x - W / 2 + 0.002 + j * 0.0074, cy + 0.057 - s * 0.024, 0.0046, 0.006 + rand(j, s) * 0.01);
          }
        }
        target.fillStyle = "rgb(40,16,8)";
        target.beginPath();
        target.moveTo(x - 0.041, cy - H / 2);
        target.bezierCurveTo(x - 0.04, cy - 0.044, x - 0.03, cy - 0.03, x - 0.018, cy - 0.027);
        target.bezierCurveTo(x - 0.006, cy - 0.034, x - 0.004, cy - 0.05, x + 0.004, cy - H / 2);
        target.fill();
        target.beginPath();
        target.ellipse(x - 0.0125, cy - 0.0195, 0.0085, 0.0105, -0.3, 0, Math.PI * 2);
        target.fill();
        target.globalCompositeOperation = "source-over";
      }
      if (!glow) {
        target.fillStyle = "rgb(44,53,71)";
        target.fillRect(x - 0.0022, cy - H / 2, 0.0044, H);
        target.fillRect(x - W / 2, cy + 0.02, W, 0.0036);
        target.fillRect(x - W / 2, cy - 0.026, W, 0.0028);
      }
    }
  }
};

/** Leningrad, winter 1941: searchlights, snowfall and one lit window. */
export const SiegeNight: React.FC<{ duration: number }> = ({ duration: e }) => {
  const t = useSeconds();
  const zoomAt = (s: number) => Math.exp(track(s, [[0, 0], [e * 0.5, 0.36], [e + 0.6, 1.62]]));
  const winAt = (s: number): [number, number] => [0, track(s, [[0, WIN.y], [e, 0.0]])];

  const painters = useMemo<Painter[]>(() => {
    const layer = (ctx: Ctx, s: number, w: number, h: number, power: number) => {
      const unit = Math.min(w, h);
      const [fx, fy] = winAt(s);
      const z = Math.pow(zoomAt(s), power);
      ctx.setTransform(unit * z, 0, 0, -unit * z, w / 2 + fx * unit, h / 2 - fy * unit);
      ctx.translate(-WIN.x, -WIN.y);
    };
    return [
      (ctx, { t: s, w, h }) => {
        layer(ctx, s, w, h, 0.3);
        skyline(ctx);
        layer(ctx, s, w, h, 1);
        facade(ctx, null);
      },
      (ctx, { t: s, w, h }) => {
        layer(ctx, s, w, h, 1);
        facade(ctx, ctx);
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e]);

  return (
    <ShaderCanvas
      shader={SHADER}
      painters={painters}
      exposure={1.25}
      uniforms={{ uWin: winAt(t), uZoom: zoomAt(t), uWarm: 0.75 + 0.25 * ramp(t, 0, e) }}
    />
  );
};
