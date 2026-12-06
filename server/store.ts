import fs from "node:fs";
import path from "node:path";
import type {
  AlertItem,
  ChecklistSpot,
  CommuteLineStatus,
  CoupleState,
  CrimeAreaStats,
  DealItem,
  EventItem,
  HistoryItem,
  OpeningItem,
  PipelineMeta,
  Place,
  WalkRoute
} from "../lib/types.ts";

const DATA_DIR = path.resolve(process.cwd(), "data");
const GEN_DIR = path.join(DATA_DIR, "generated");
const STATE_DIR = path.join(DATA_DIR, "state");
const COUPLE_STATE_FILE = path.join(STATE_DIR, "couple-state.json");

function readJson<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
  } catch {
    return fallback;
  }
}

export function loadPlaces(): Place[] {
  const all = readJson<Place[]>(path.join(DATA_DIR, "places.json"), []);
  return all.filter((p) => !p.isClosed);
}

export function loadHistory(): HistoryItem[] {
  return readJson<HistoryItem[]>(path.join(DATA_DIR, "history.json"), []);
}

export function loadRoutes(): WalkRoute[] {
  return readJson<WalkRoute[]>(path.join(DATA_DIR, "routes.json"), []);
}

export function loadChecklist(): ChecklistSpot[] {
  return readJson<ChecklistSpot[]>(path.join(DATA_DIR, "checklist.json"), []);
}

export function loadDeals(): DealItem[] {
  const gen = readJson<DealItem[]>(path.join(GEN_DIR, "deals.json"), []);
  if (gen.length > 0) return gen;
  return readJson<DealItem[]>(path.join(DATA_DIR, "deals-curated.json"), []);
}

export function loadAlerts(): AlertItem[] {
  return readJson<AlertItem[]>(path.join(GEN_DIR, "alerts.json"), []);
}

export function loadCommute(): CommuteLineStatus[] {
  return readJson<CommuteLineStatus[]>(path.join(GEN_DIR, "commute.json"), []);
}

export function loadEvents(): EventItem[] {
  return readJson<EventItem[]>(path.join(GEN_DIR, "events.json"), []);
}

export function loadArchivedEvents(): EventItem[] {
  return readJson<EventItem[]>(path.join(GEN_DIR, "events-archive.json"), []);
}

export function loadOpenings(): OpeningItem[] {
  return readJson<OpeningItem[]>(path.join(GEN_DIR, "openings.json"), []);
}

export function loadCrimeStats(): CrimeAreaStats[] {
  return readJson<CrimeAreaStats[]>(path.join(GEN_DIR, "crime-stats.json"), []);
}

export function loadPipelineMeta(): PipelineMeta | null {
  return readJson<PipelineMeta | null>(path.join(GEN_DIR, "pipeline-meta.json"), null);
}

const DEFAULT_COUPLE_STATE: CoupleState = {
  saved: [],
  visited: {},
  checklist: {},
  notifications: {
    safetyAndTransport: true,
    fridayHighlight: true,
    newOpenings: false
  },
  defaultAnchor: "home",
  updatedAt: new Date(0).toISOString()
};

export function loadCoupleState(): CoupleState {
  const raw = readJson<Partial<CoupleState>>(COUPLE_STATE_FILE, {});
  return {
    saved: Array.isArray(raw.saved) ? raw.saved : [],
    visited: raw.visited && typeof raw.visited === "object" ? raw.visited : {},
    checklist: raw.checklist && typeof raw.checklist === "object" ? raw.checklist : {},
    notifications: {
      safetyAndTransport: raw.notifications?.safetyAndTransport ?? true,
      fridayHighlight: raw.notifications?.fridayHighlight ?? true,
      newOpenings: raw.notifications?.newOpenings ?? false
    },
    defaultAnchor: raw.defaultAnchor === "office" ? "office" : "home",
    updatedAt: raw.updatedAt ?? DEFAULT_COUPLE_STATE.updatedAt
  };
}

export function saveCoupleState(next: CoupleState): CoupleState {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  const stamped: CoupleState = {
    ...next,
    updatedAt: new Date().toISOString()
  };
  const tmp = `${COUPLE_STATE_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(stamped, null, 2) + "\n", "utf-8");
  fs.renameSync(tmp, COUPLE_STATE_FILE);
  return stamped;
}
