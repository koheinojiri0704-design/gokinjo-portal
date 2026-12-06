import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import type { AnchorId, Place, WalkTime } from "../lib/types.ts";
import { PUBLIC_AREA_CENTERS } from "../lib/privacy.ts";
import { estimateWalkTimeFromCoords, STANDARD_WALK_METERS_PER_MIN, toDistanceBand } from "../lib/walkTime.ts";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

export interface AnchorCoords {
  home: { lat: number; lng: number };
  office: { lat: number; lng: number };
}

export function loadServerAnchorCoords(): AnchorCoords {
  const homeLat = Number(process.env.HOME_ANCHOR_LAT);
  const homeLng = Number(process.env.HOME_ANCHOR_LNG);
  const officeLat = Number(process.env.OFFICE_ANCHOR_LAT);
  const officeLng = Number(process.env.OFFICE_ANCHOR_LNG);
  const validHome = process.env.HOME_ANCHOR_LAT && process.env.HOME_ANCHOR_LNG && !Number.isNaN(homeLat) && !Number.isNaN(homeLng);
  const validOffice = process.env.OFFICE_ANCHOR_LAT && process.env.OFFICE_ANCHOR_LNG && !Number.isNaN(officeLat) && !Number.isNaN(officeLng);
  return {
    home: validHome
      ? { lat: homeLat, lng: homeLng }
      : { lat: PUBLIC_AREA_CENTERS.home.lat, lng: PUBLIC_AREA_CENTERS.home.lng },
    office: validOffice
      ? { lat: officeLat, lng: officeLng }
      : { lat: PUBLIC_AREA_CENTERS.office.lat, lng: PUBLIC_AREA_CENTERS.office.lng }
  };
}

async function queryOsrmDistanceMeters(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): Promise<number | null> {
  const url = `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${fromLng},${fromLat};${toLng},${toLat}?overview=false`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, {
      headers: { "User-Agent": "GokinjoPortal/1.0" },
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = (await res.json()) as { code?: string; routes?: { distance?: number }[] };
    const dist = json.routes?.[0]?.distance;
    if (typeof dist === "number" && dist > 0) return dist;
    return null;
  } catch {
    return null;
  }
}

export async function computeWalkTime(
  anchor: AnchorId,
  anchorCoord: { lat: number; lng: number },
  targetLat: number,
  targetLng: number,
  useOsrm = true
): Promise<WalkTime> {
  if (useOsrm) {
    const distMeters = await queryOsrmDistanceMeters(
      anchorCoord.lat,
      anchorCoord.lng,
      targetLat,
      targetLng
    );
    if (distMeters !== null) {
      return {
        anchor,
        minutes: Math.max(1, Math.round(distMeters / STANDARD_WALK_METERS_PER_MIN)),
        distanceBand: toDistanceBand(distMeters)
      };
    }
  }
  return estimateWalkTimeFromCoords(anchor, anchorCoord.lat, anchorCoord.lng, targetLat, targetLng);
}

export async function computeWalkTimesForTarget(
  targetLat: number,
  targetLng: number,
  anchors: AnchorCoords,
  useOsrm = true
): Promise<WalkTime[]> {
  const [home, office] = await Promise.all([
    computeWalkTime("home", anchors.home, targetLat, targetLng, useOsrm),
    computeWalkTime("office", anchors.office, targetLat, targetLng, useOsrm)
  ]);
  return [home, office];
}

async function main() {
  const anchors = loadServerAnchorCoords();
  const placesPath = path.resolve(process.cwd(), "data/places.json");
  const places = JSON.parse(fs.readFileSync(placesPath, "utf-8")) as Place[];

  console.log(`Computing walkTimes for ${places.length} places (OSRM + 4.8km/h standard pace)...`);
  for (const place of places) {
    if (typeof place.lat === "number" && typeof place.lng === "number") {
      place.walkTimes = await computeWalkTimesForTarget(place.lat, place.lng, anchors, true);
    }
  }
  fs.writeFileSync(placesPath, JSON.stringify(places, null, 2) + "\n", "utf-8");

  // Verify known landmark distances without printing raw anchor coords
  const barbicanStation = await computeWalkTime("home", anchors.home, 51.5204, -0.0979, true);
  const farringdonStation = await computeWalkTime("home", anchors.home, 51.5203, -0.1053, true);
  const leadenhallMarket = await computeWalkTime("office", anchors.office, 51.5128, -0.0835, true);
  console.log("Known landmark verification:");
  console.log(`  Home -> Barbican Station: ${barbicanStation.minutes} min (${barbicanStation.distanceBand})`);
  console.log(`  Home -> Farringdon Station: ${farringdonStation.minutes} min (${farringdonStation.distanceBand})`);
  console.log(`  Office -> Leadenhall Market: ${leadenhallMarket.minutes} min (${leadenhallMarket.distanceBand})`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
