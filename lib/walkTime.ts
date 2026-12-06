import type { AnchorId, WalkTime } from "./types.ts";

/**
 * 標準歩行速度は 4.8 km/h (= 80 m/min) に固定する（第6章 モジュールK）
 * 直線距離に対して実際の都市街路迂回係数 1.24 を掛ける
 */
export const STANDARD_WALK_METERS_PER_MIN = 80;
export const STREET_DETOUR_FACTOR = 1.24;

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function toDistanceBand(meters: number): WalkTime["distanceBand"] {
  if (meters <= 500) return "under500m";
  if (meters <= 1000) return "under1km";
  if (meters <= 2000) return "under2km";
  return "over2km";
}

export function estimateWalkTimeFromCoords(
  anchor: AnchorId,
  anchorLat: number,
  anchorLng: number,
  targetLat: number,
  targetLng: number
): WalkTime {
  const straightMeters = haversineMeters(anchorLat, anchorLng, targetLat, targetLng);
  const routeMeters = straightMeters * STREET_DETOUR_FACTOR;
  const minutes = Math.max(1, Math.round(routeMeters / STANDARD_WALK_METERS_PER_MIN));
  return {
    anchor,
    minutes,
    distanceBand: toDistanceBand(routeMeters)
  };
}

export function formatDistanceBandJa(band: WalkTime["distanceBand"]): string {
  switch (band) {
    case "under500m":
      return "500m圏内";
    case "under1km":
      return "1km圏内";
    case "under2km":
      return "2km圏内";
    case "over2km":
      return "2km超";
  }
}

export function getWalkTimeForAnchor(walkTimes: WalkTime[], anchor: AnchorId): WalkTime | undefined {
  return walkTimes.find((w) => w.anchor === anchor);
}
