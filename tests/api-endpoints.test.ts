import express from "express";
import dotenv from "dotenv";
import path from "node:path";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import type { Server } from "node:http";
import { apiRouter } from "../server/routes.ts";
import { containsForbiddenPersonalInfo } from "../lib/privacy.ts";

describe("Express API endpoints & privacy runtime guarantees", () => {
  let server: Server;
  let baseUrl = "";

  beforeAll(async () => {
    dotenv.config({ path: path.resolve(process.cwd(), ".env") });
    const app = express();
    app.use(express.json());
    app.use("/api", apiRouter);
    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        if (addr && typeof addr === "object") {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("returns /api/today payload without leaking anchor coords or personal addresses", async () => {
    const res = await fetch(`${baseUrl}/api/today`);
    expect(res.status).toBe(200);
    const text = await res.text();
    const json = JSON.parse(text);

    expect(json.areaLabels.home).toBe("Aldersgate St, EC1A 一帯");
    expect(json.areaLabels.office).toBe("Leadenhall Building 一帯");
    expect(Array.isArray(json.featuredDeals)).toBe(true);
    expect(Array.isArray(json.featuredCafes)).toBe(true);
    expect(typeof json.checklistTotal).toBe("number");
    expect(json.headlineOneLiner).not.toMatch(/大幅遅延|運転見合わせ|道路規制/);
    expect(containsForbiddenPersonalInfo(text)).toBe(false);

    const secretLat = process.env.HOME_ANCHOR_LAT;
    const secretLng = process.env.HOME_ANCHOR_LNG;
    if (secretLat) expect(text).not.toContain(secretLat);
    if (secretLng) expect(text).not.toContain(secretLng);
  });

  it("supports /api/places, /api/events, /api/deals, /api/checklist, /api/walk, /api/search, and /api/export", async () => {
    for (const ep of ["/api/places", "/api/events", "/api/deals", "/api/checklist", "/api/walk", "/api/crime-stats", "/api/openings", "/api/sources"]) {
      const r = await fetch(`${baseUrl}${ep}`);
      expect(r.status).toBe(200);
      const body = await r.text();
      expect(containsForbiddenPersonalInfo(body)).toBe(false);
    }

    const walkRes = await fetch(`${baseUrl}/api/walk`);
    const walkJson = await walkRes.json();
    expect(Array.isArray(walkJson.checklist)).toBe(true);
    expect("quiz" in walkJson).toBe(false);

    const searchRes = await fetch(`${baseUrl}/api/search?q=Barbican`);
    expect(searchRes.status).toBe(200);
    const searchJson = await searchRes.json();
    expect(searchJson.places.length).toBeGreaterThanOrEqual(1);

    const exportRes = await fetch(`${baseUrl}/api/export`);
    expect(exportRes.status).toBe(200);
    const exportText = await exportRes.text();
    const exportJson = JSON.parse(exportText);
    expect("quiz" in exportJson).toBe(false);
    expect(containsForbiddenPersonalInfo(exportText)).toBe(false);
  });
});
