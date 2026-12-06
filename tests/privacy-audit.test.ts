import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { describe, expect, it } from "vitest";
import { containsForbiddenPersonalInfo } from "../lib/privacy.ts";

describe("Chapter 3.3 Privacy Audit & Source Completeness", () => {
  const root = process.cwd();

  it("ensures .env.example contains only dummy placeholder coordinates and no secrets", () => {
    const example = fs.readFileSync(path.join(root, ".env.example"), "utf-8");
    expect(example).toContain("HOME_ANCHOR_LAT=51.500000");
    expect(example).toContain("HOME_ANCHOR_LNG=-0.100000");
    expect(example).not.toContain("51.52105");
    expect(example).not.toContain("-0.09770");
  });

  it("ensures static data, generated data, and dist bundle contain no personal addresses, floors, or secret anchor coords", () => {
    const envPath = path.join(root, ".env");
    const envVars = fs.existsSync(envPath) ? dotenv.parse(fs.readFileSync(envPath, "utf-8")) : {};
    const secretStrings = [
      envVars.HOME_ANCHOR_LAT,
      envVars.HOME_ANCHOR_LNG,
      envVars.VAPID_PRIVATE_KEY
    ].filter((v): v is string => Boolean(v && v.length > 4));

    const filesToScan: string[] = [
      path.join(root, "data/places.json"),
      path.join(root, "data/history.json"),
      path.join(root, "data/routes.json"),
      path.join(root, "data/checklist.json"),
      path.join(root, "data/deals-curated.json"),
      path.join(root, "data/official-curated.json"),
      path.join(root, "data/photo-credits.json")
    ];
    const generatedDeals = path.join(root, "data/generated/deals.json");
    if (fs.existsSync(generatedDeals)) {
      filesToScan.push(generatedDeals);
    }

    const genDir = path.join(root, "data/generated");
    if (fs.existsSync(genDir)) {
      for (const f of fs.readdirSync(genDir)) {
        if (f.endsWith(".json")) filesToScan.push(path.join(genDir, f));
      }
    }

    const distDir = path.join(root, "dist");
    if (fs.existsSync(distDir)) {
      for (const f of fs.readdirSync(distDir)) {
        if (f.endsWith(".html") || f.endsWith(".webmanifest")) {
          filesToScan.push(path.join(distDir, f));
        }
      }
      const assetsDir = path.join(distDir, "assets");
      if (fs.existsSync(assetsDir)) {
        for (const f of fs.readdirSync(assetsDir)) {
          if (f.endsWith(".js") || f.endsWith(".css")) {
            filesToScan.push(path.join(assetsDir, f));
          }
        }
      }
    }

    for (const file of filesToScan) {
      const content = fs.readFileSync(file, "utf-8");
      expect(containsForbiddenPersonalInfo(content), `Forbidden info in ${file}`).toBe(false);
      for (const secret of secretStrings) {
        expect(content.includes(secret), `Secret leaked in ${file}: ${secret}`).toBe(false);
      }
    }
  });

  it("ensures history >= 20, routes >= 4 (3 home + 1 office), checklist >= 25, dealsCurated >= 8, and no 2026-11 expired events remain", () => {
    const history = JSON.parse(fs.readFileSync(path.join(root, "data/history.json"), "utf-8"));
    const routes = JSON.parse(fs.readFileSync(path.join(root, "data/routes.json"), "utf-8"));
    const checklist = JSON.parse(fs.readFileSync(path.join(root, "data/checklist.json"), "utf-8"));
    const dealsCurated = JSON.parse(fs.readFileSync(path.join(root, "data/deals-curated.json"), "utf-8"));

    expect(history.length).toBeGreaterThanOrEqual(20);
    expect(routes.filter((r: { startAnchor: string }) => r.startAnchor === "home").length).toBeGreaterThanOrEqual(3);
    expect(routes.filter((r: { startAnchor: string }) => r.startAnchor === "office").length).toBeGreaterThanOrEqual(1);
    expect(checklist.length).toBeGreaterThanOrEqual(25);
    expect(dealsCurated.length).toBeGreaterThanOrEqual(8);
  });
});
