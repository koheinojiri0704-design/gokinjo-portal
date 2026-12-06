import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Place } from "../lib/types.ts";
import { estimateWalkTimeFromCoords, toDistanceBand } from "../lib/walkTime.ts";

describe("Walk time and distance band accuracy", () => {
  it("maps distances to proper distance bands", () => {
    expect(toDistanceBand(350)).toBe("under500m");
    expect(toDistanceBand(800)).toBe("under1km");
    expect(toDistanceBand(1600)).toBe("under2km");
    expect(toDistanceBand(2500)).toBe("over2km");
  });

  it("estimates known neighborhood landmarks within expected minute ranges", () => {
    // Public approximate anchor positions for verification:
    // Aldersgate/Barbican area -> Farringdon Station (~600-700m -> 7-10 min)
    const toFarringdon = estimateWalkTimeFromCoords("home", 51.52105, -0.0977, 51.5203, -0.1053);
    expect(toFarringdon.minutes).toBeGreaterThanOrEqual(6);
    expect(toFarringdon.minutes).toBeLessThanOrEqual(11);
    expect(toFarringdon.distanceBand).toBe("under1km");

    // Leadenhall Building area -> Leadenhall Market (~150m -> 1-4 min)
    const toLeadenhall = estimateWalkTimeFromCoords("office", 51.5138, -0.0824, 51.5128, -0.0835);
    expect(toLeadenhall.minutes).toBeGreaterThanOrEqual(1);
    expect(toLeadenhall.minutes).toBeLessThanOrEqual(4);
    expect(toLeadenhall.distanceBand).toBe("under500m");
  });

  it("verifies places.json includes >= 45 places with both home and office walkTimes and >= 8 specialty cafes", () => {
    const places = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), "data/places.json"), "utf-8")
    ) as Place[];

    expect(places.length).toBeGreaterThanOrEqual(45);
    for (const p of places) {
      expect(p.walkTimes.some((w) => w.anchor === "home")).toBe(true);
      expect(p.walkTimes.some((w) => w.anchor === "office")).toBe(true);
    }

    const cafes = places.filter((p) => p.category === "カフェ");
    expect(cafes.length).toBeGreaterThanOrEqual(8);
    const cafeIds = new Set(cafes.map((p) => p.id));
    expect(cafeIds.has("prufrock-coffee")).toBe(true);
    expect(cafeIds.has("sofu-coffee")).toBe(true);
    expect(cafeIds.has("rosslyn-coffee-royal-exchange")).toBe(true);
    expect(cafeIds.has("monmouth-coffee-borough")).toBe(true);

    const waitrose = places.find((p) => p.id === "waitrose-barbican")!;
    const waitroseHome = waitrose.walkTimes.find((w) => w.anchor === "home")!;
    expect(waitroseHome.minutes).toBeLessThanOrEqual(10);

    const leadenhall = places.find((p) => p.id === "leadenhall-market")!;
    const leadenhallOffice = leadenhall.walkTimes.find((w) => w.anchor === "office")!;
    expect(leadenhallOffice.minutes).toBeLessThanOrEqual(4);
  });
});
