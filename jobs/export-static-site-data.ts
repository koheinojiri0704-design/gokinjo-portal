import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { containsForbiddenPersonalInfo } from "../lib/privacy.ts";
import { localizeDealItem } from "../lib/localize.ts";
import type {
  AlertItem,
  ChecklistSpot,
  CommuteLineStatus,
  CrimeAreaStats,
  DealItem,
  EventItem,
  HistoryItem,
  OpeningItem,
  PipelineMeta,
  Place,
  WalkRoute
} from "../lib/types.ts";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const GEN_DIR = path.join(DATA_DIR, "generated");
const PUBLIC_DIR = path.join(ROOT, "public");
const OUT_DIR = path.join(PUBLIC_DIR, "static-data");

function readJson<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

function main() {
  const places = readJson<Place[]>(path.join(DATA_DIR, "places.json"), []).filter((p) => !p.isClosed);
  const routes = readJson<WalkRoute[]>(path.join(DATA_DIR, "routes.json"), []);
  const history = readJson<HistoryItem[]>(path.join(DATA_DIR, "history.json"), []);
  const checklist = readJson<ChecklistSpot[]>(path.join(DATA_DIR, "checklist.json"), []);
  const generatedDealsPath = path.join(GEN_DIR, "deals.json");
  const rawDeals = fs.existsSync(generatedDealsPath)
    ? readJson<DealItem[]>(generatedDealsPath, [])
    : readJson<DealItem[]>(path.join(DATA_DIR, "deals-curated.json"), []);
  const deals = rawDeals.map(localizeDealItem);
  const alerts = readJson<AlertItem[]>(path.join(GEN_DIR, "alerts.json"), []);
  const commute = readJson<CommuteLineStatus[]>(path.join(GEN_DIR, "commute.json"), []);
  const crimeStats = readJson<CrimeAreaStats[]>(path.join(GEN_DIR, "crime-stats.json"), []);
  const events = readJson<EventItem[]>(path.join(GEN_DIR, "events.json"), []);
  const eventsArchive = readJson<EventItem[]>(path.join(GEN_DIR, "events-archive.json"), []);
  const openings = readJson<OpeningItem[]>(path.join(GEN_DIR, "openings.json"), []);
  const pipelineMeta = readJson<PipelineMeta | null>(path.join(GEN_DIR, "pipeline-meta.json"), null);

  const bundle = {
    exportedAt: new Date().toISOString(),
    places,
    routes,
    history,
    checklist,
    deals,
    alerts,
    commute,
    crimeStats,
    events,
    eventsArchive,
    openings,
    pipelineMeta
  };

  const jsonStr = JSON.stringify(bundle);
  if (containsForbiddenPersonalInfo(jsonStr)) {
    throw new Error("Privacy audit failed: forbidden personal info found in static bundle");
  }

  const envPath = path.join(ROOT, ".env");
  if (fs.existsSync(envPath)) {
    const envVars = dotenv.parse(fs.readFileSync(envPath, "utf-8"));
    const secrets = [
      envVars.HOME_ANCHOR_LAT,
      envVars.HOME_ANCHOR_LNG,
      envVars.VAPID_PRIVATE_KEY,
      envVars.APP_PASSCODE,
      envVars.APP_ACCESS_TOKEN,
      envVars.APP_SESSION_SECRET
    ].filter((v): v is string => Boolean(v && v.length > 4));
    for (const secret of secrets) {
      if (jsonStr.includes(secret)) {
        throw new Error(`Privacy audit failed: secret value leaked in static bundle`);
      }
    }
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, "bundle.json"), jsonStr + "\n", "utf-8");
  fs.writeFileSync(path.join(PUBLIC_DIR, ".nojekyll"), "", "utf-8");
  console.log(
    `Exported static bundle (${places.length} places, ${events.length} events, ${deals.length} deals, ${checklist.length} checklist, ${alerts.length} alerts, ${(Buffer.byteLength(jsonStr) / 1024).toFixed(1)} KiB)`
  );
}

main();
