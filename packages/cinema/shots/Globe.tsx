import React, { useMemo } from "react";
import type { Place } from "../film";
import type { Key } from "../motion";
import { ExpeditionGlobe, ExpeditionStop } from "./ExpeditionGlobe";

/**
 * Routes between any places. The first place is the origin; the camera path
 * and arrival times follow from the list. With `chain`, every leg starts
 * where the previous one ended.
 */
export const Globe: React.FC<{ duration: number; places: Place[]; chain?: boolean; font?: string }> = ({
  duration: e,
  places,
  chain = false,
  font,
}) => {
  const plan = useMemo(() => {
    const [origin, ...rest] = places;
    const first = 3.1;
    const step = rest.length > 1 ? Math.max(0.7, (e - 3 - first) / (rest.length - 1)) : 0;
    // Longitudes are unwrapped so the camera always turns the short way round.
    const lon = [origin.lon];
    for (const p of rest) {
      const prev = lon[lon.length - 1];
      lon.push(prev + ((((p.lon - prev) % 360) + 540) % 360) - 180);
    }
    const stops: ExpeditionStop[] = rest.map((p, i) => ({
      name: p.name,
      year: p.note ?? "",
      lon: p.lon,
      lat: p.lat,
      at: first + i * step,
      side: lon[i + 1] < lon[i] ? "left" : "right",
      start: chain ? places[i] : undefined,
    }));
    const tame = (lat: number) => Math.max(-38, Math.min(48, lat * 0.8 + 4));
    const cameraLon: Key[] = [[-0.5, lon[0] + 6]];
    const cameraLat: Key[] = [[-0.5, tame(origin.lat)]];
    stops.forEach((s, i) => {
      cameraLon.push([s.at + 0.3, lon[i + 1]]);
      cameraLat.push([s.at + 0.3, tame(s.lat)]);
    });
    const drift = lon[lon.length - 1] >= lon[0] ? 5 : -5;
    cameraLon.push([e + 1.5, lon[lon.length - 1] + drift]);
    cameraLat.push([e + 1.5, tame(rest[rest.length - 1].lat)]);
    // Neighbouring places deserve a closer look than intercontinental ones.
    const spread = Math.max(...lon.map((l) => Math.abs(l - lon[0])), ...places.map((p) => Math.abs(p.lat - origin.lat)));
    return { origin, stops, cameraLon, cameraLat, pullBack: spread < 25 ? -1.15 : spread < 50 ? -0.6 : 0 };
  }, [places, chain, e]);
  return <ExpeditionGlobe duration={e} font={font} {...plan} />;
};
