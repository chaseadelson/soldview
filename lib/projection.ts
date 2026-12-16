/**
 * lib/projection.ts — equirectangular projection of geocoded points
 * into percentage positions inside a map box.
 *
 * Lives in lib/ (NOT in components/SchematicMap.tsx) on purpose:
 * SchematicMap is a client component ("use client"), and Next.js
 * forbids calling a client module's functions from a server
 * component — doing so throws "Attempted to call projectPoints()
 * from the server but projectPoints is on the client" at runtime.
 * Server pages (agent home's ActiveOrderCard, installer routes)
 * project pins server-side, so the function must live somewhere
 * both sides can import. SchematicMap re-exports it for its
 * existing client-side importers.
 */

import type { GeoPoint } from "./geocode";

/**
 * Project lat/lng points into percentage positions. Longitude is
 * scaled by cos(mean latitude) (equirectangular). Points are padded
 * into the middle 76% of the box; a single point (or zero span) sits
 * at the centre.
 */
export function projectPoints(
  points: GeoPoint[],
): { left: number; top: number }[] {
  if (points.length === 0) return [];
  const meanLat = points.reduce((s, p) => s + p.lat, 0) / points.length;
  const kx = Math.cos((meanLat * Math.PI) / 180) || 1;
  const xs = points.map((p) => p.lon * kx);
  const ys = points.map((p) => p.lat);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const PAD = 12; // percent kept clear on each side
  const usable = 100 - PAD * 2;
  return points.map((_, i) => ({
    left: spanX < 1e-9 ? 50 : PAD + ((xs[i] - minX) / spanX) * usable,
    top: spanY < 1e-9 ? 50 : PAD + ((maxY - ys[i]) / spanY) * usable,
  }));
}
