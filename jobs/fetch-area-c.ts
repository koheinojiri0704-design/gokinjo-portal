import fs from "node:fs";
import path from "node:path";
import type { EventItem } from "../lib/types.ts";
import { computeWalkTimesForTarget, type AnchorCoords } from "./compute-walk-times.ts";

export async function fetchAreaCEvents(anchors: AnchorCoords): Promise<EventItem[]> {
  const curatedPath = path.resolve(process.cwd(), "data/official-curated.json");
  if (!fs.existsSync(curatedPath)) return [];
  const raw = JSON.parse(fs.readFileSync(curatedPath, "utf-8")) as { areaCEvents?: EventItem[] };
  const events: EventItem[] = [];

  for (const item of raw.areaCEvents ?? []) {
    const walkTimes =
      typeof item.lat === "number" && typeof item.lng === "number"
        ? await computeWalkTimesForTarget(item.lat, item.lng, anchors, false)
        : item.walkTimes ?? [];
    events.push({
      ...item,
      walkTimes
    });
  }
  return events;
}
