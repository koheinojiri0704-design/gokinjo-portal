import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { ChecklistSpot, EventItem, Place, WalkRoute } from "../lib/types.ts";
import { getChecklistVisual, getEventVisual, getPlaceVisual, getRouteVisual } from "../src/lib/visuals.ts";

function toPublicDiskPath(src: string): string {
  const normalized = src.replace(/^\/+/, "");
  return path.resolve(process.cwd(), "public", normalized);
}

describe("Strict exact-place photo matching and disk integrity", () => {
  const root = process.cwd();
  const places = JSON.parse(fs.readFileSync(path.join(root, "data/places.json"), "utf-8")) as Place[];
  const checklist = JSON.parse(fs.readFileSync(path.join(root, "data/checklist.json"), "utf-8")) as ChecklistSpot[];
  const routes = JSON.parse(fs.readFileSync(path.join(root, "data/routes.json"), "utf-8")) as WalkRoute[];
  const eventsPath = path.join(root, "data/generated/events.json");
  const events = fs.existsSync(eventsPath)
    ? (JSON.parse(fs.readFileSync(eventsPath, "utf-8")) as EventItem[])
    : [];

  it("provides a verified existing photo for every checklist spot (30/30)", () => {
    expect(checklist.length).toBeGreaterThanOrEqual(30);
    for (const spot of checklist) {
      const vis = getChecklistVisual(spot);
      expect(vis, `Missing checklist visual for ${spot.id}`).not.toBeNull();
      expect(fs.existsSync(toPublicDiskPath(vis!.src)), `Missing image file for ${spot.id}: ${vis!.src}`).toBe(true);
    }
  });

  it("returns null instead of mismatched generic photos for local cafes and everyday shops without exact photos", () => {
    const noPhotoPlaceIds = [
      "sofu-coffee",
      "watchhouse-fetter-lane",
      "rosslyn-coffee-royal-exchange",
      "waitrose-barbican",
      "baroque-hair-nails"
    ];
    for (const id of noPhotoPlaceIds) {
      const place = places.find((p) => p.id === id);
      expect(place, `Place missing: ${id}`).toBeDefined();
      expect(getPlaceVisual(place!), `Expected null visual for ${id}`).toBeNull();
    }
  });

  it("ensures every non-null VisualAsset across places, events, and routes points to an existing file in public/", () => {
    for (const p of places) {
      const vis = getPlaceVisual(p);
      if (vis) {
        expect(fs.existsSync(toPublicDiskPath(vis.src)), `Missing place image for ${p.id}: ${vis.src}`).toBe(true);
      }
    }
    for (const ev of events) {
      const vis = getEventVisual(ev);
      if (vis) {
        expect(fs.existsSync(toPublicDiskPath(vis.src)), `Missing event image for ${ev.id}: ${vis.src}`).toBe(true);
      }
    }
    for (const r of routes) {
      const vis = getRouteVisual(r);
      if (vis) {
        expect(fs.existsSync(toPublicDiskPath(vis.src)), `Missing route image for ${r.id}: ${vis.src}`).toBe(true);
      }
    }
  });
});
