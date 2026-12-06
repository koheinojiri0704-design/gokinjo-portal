import fs from "node:fs";
import path from "node:path";
import type { OpeningItem } from "../lib/types.ts";
import { partitionOpeningsBy90Days } from "../lib/dedupe.ts";
import { computeWalkTimesForTarget, type AnchorCoords } from "./compute-walk-times.ts";

interface RawOpening extends OpeningItem {
  lat?: number;
  lng?: number;
}

export async function fetchOpenings(
  anchors: AnchorCoords,
  now: Date = new Date()
): Promise<{ activeNewOpenings: OpeningItem[]; promotedToPlaces: OpeningItem[] }> {
  const curatedPath = path.resolve(process.cwd(), "data/official-curated.json");
  if (!fs.existsSync(curatedPath)) {
    return { activeNewOpenings: [], promotedToPlaces: [] };
  }
  const raw = JSON.parse(fs.readFileSync(curatedPath, "utf-8")) as { openings?: RawOpening[] };
  const items: OpeningItem[] = [];

  for (const op of raw.openings ?? []) {
    const walkTimes =
      typeof op.lat === "number" && typeof op.lng === "number"
        ? await computeWalkTimesForTarget(op.lat, op.lng, anchors, false)
        : op.walkTimes ?? [];
    const { lat: _lat, lng: _lng, ...clean } = op;
    items.push({
      ...clean,
      walkTimes
    });
  }

  return partitionOpeningsBy90Days(items, now);
}
