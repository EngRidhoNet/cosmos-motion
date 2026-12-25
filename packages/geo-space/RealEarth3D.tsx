import React, { useMemo } from "react";
import { staticFile, useVideoConfig } from "remotion";
import {
  EARTH_GLSL,
  globeUniforms,
  lonLatToVec,
  makeProjector,
  Painter,
  ramp,
  ShaderCanvas,
  useSeconds,
} from "../cinema";

const SHADER = `${EARTH_GLSL}
vec4 view(vec2 frag){
  vec2 uv=toUv(frag); vec3 ro,rd,tr; camera(uv,ro,rd);
  vec2 h=sph(ro,rd,1.); bool hit=h.x>0.&&h.x<1e8;
  vec3 col=hit?surface(ro,rd,h.x):vec3(0.);
  vec3 at=sky(ro,rd,hit?h.x:1e9,tr);
  col=col*tr+at*.85;
  vec4 p=texture(uPaint0,frag/uRes);
  col+=pow(p.rgb,vec3(1.8))*2.4;
  col=pow(aces(col*uExposure),vec3(1./2.2));
  float a=hit?1.:max(max(col.r,col.g),col.b);
  return vec4(col,a);
}
vec4 shadeAlpha(vec2 frag){
  if(!onLimb(frag)) return view(frag);
  return .25*(view(frag+vec2(-.125,-.375))+view(frag+vec2(.375,-.125))+view(frag+vec2(.125,.375))+view(frag+vec2(-.375,.125)));
}`;

/**
 * Photographic Earth (NASA Blue Marble) with single-scattering atmosphere,
 * drifting clouds, cloud shadows and ocean glint, on a transparent background.
 * The default camera frames the whole globe; lower `cameraDist` to move in.
 */
export const RealEarth3D: React.FC<{
  width?: number;
  height?: number;
  startLon?: number;
  endLon?: number;
  startLat?: number;
  endLat?: number;
  cameraDist?: number;
  durationInFrames?: number;
  markerLon?: number;
  markerLat?: number;
  texturePath?: string;
  cloudsPath?: string;
  specularPath?: string;
}> = ({
  width = 820,
  height = 820,
  startLon = 30.33,
  endLon = 65.0,
  startLat = 35.0,
  endLat = 45.0,
  cameraDist = 3.6,
  durationInFrames = 120,
  markerLon,
  markerLat,
  texturePath = staticFile("assets/earth/nasa_blue_marble_2048.jpg"),
  cloudsPath = staticFile("assets/earth/nasa_clouds_1024.png"),
  specularPath = staticFile("assets/earth/nasa_specular_2048.jpg"),
}) => {
  const t = useSeconds();
  const { fps } = useVideoConfig();
  const seconds = durationInFrames / fps;
  const camAt = (s: number) => {
    // eases in and out, but keeps turning gently so the globe never freezes
    const k = 0.82 * ramp(s, 0, seconds) + 0.18 * (s / seconds);
    return {
      lon: startLon + (endLon - startLon) * k,
      lat: startLat + (endLat - startLat) * k,
      dist: cameraDist,
      focal: 1.54,
    };
  };
  const painter = useMemo<Painter>(
    () => (ctx, { t: s, w, h }) => {
      if (markerLon === undefined || markerLat === undefined) return;
      const unit = Math.min(w, h);
      const p = makeProjector(camAt(s), w, h)(lonLatToVec(markerLon, markerLat));
      const r = unit * 0.05;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, `rgba(255,240,205,${p.visible})`);
      g.addColorStop(0.18, `rgba(255,200,90,${p.visible * 0.8})`);
      g.addColorStop(0.5, `rgba(240,150,40,${p.visible * 0.15})`);
      g.addColorStop(1, "rgba(220,120,20,0)");
      ctx.fillStyle = g;
      ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
      const phase = (s / 2.4) % 1;
      ctx.strokeStyle = `rgba(255,210,120,${p.visible * Math.sin(Math.PI * phase) ** 2 * 0.6})`;
      ctx.lineWidth = unit * 0.003;
      ctx.beginPath();
      ctx.arc(p.x, p.y, unit * (0.012 + 0.05 * phase), 0, Math.PI * 2);
      ctx.stroke();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [markerLon, markerLat, startLon, endLon, startLat, endLat, cameraDist, seconds],
  );

  const cam = camAt(t);
  return (
    <div style={{ position: "relative", width, height }}>
      <ShaderCanvas
        transparent
        shader={SHADER}
        width={width}
        height={height}
        painters={[painter]}
        textures={{ uDay: texturePath, uCloud: cloudsPath, uSpec: specularPath }}
        uniforms={{ ...globeUniforms(cam, { lon: cam.lon + 40, lat: 24 }), uCloudDrift: t * 0.01 }}
      />
    </div>
  );
};
