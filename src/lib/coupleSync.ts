import type {
  ChecklistProgressEntry,
  CoupleState,
  PriorityLevel,
  SavedEntry,
  UserRole,
  VisitedEntry
} from "../../lib/types.ts";

interface CompactSavedEntry {
  i: string; // targetId
  t: "p" | "e"; // targetType: place | event
  b: "h" | "w"; // savedBy: husband | wife
  s: string; // savedAt ISO
  d?: string; // plannedDate
  p: "h" | "m" | "l"; // priority
}

interface CompactVisitedEntry {
  r: 1 | 2 | 3 | 4 | 5;
  m: string;
  b: "h" | "w";
  u: string;
}

interface CompactChecklistEntry {
  st: "c" | "w"; // conquered | want
  d?: string; // visitedDate
  m?: string; // memo
  b: "h" | "w";
  u: string;
}

interface CompactSyncPayload {
  v: 1;
  s?: CompactSavedEntry[];
  vis?: Record<string, CompactVisitedEntry>;
  ck?: Record<string, CompactChecklistEntry>;
  qa?: string[];
  qc?: string[];
  u?: string;
}

function encodePriority(p: PriorityLevel): "h" | "m" | "l" {
  return p === "high" ? "h" : p === "low" ? "l" : "m";
}

function decodePriority(p: string): PriorityLevel {
  return p === "h" ? "high" : p === "l" ? "low" : "medium";
}

function encodeRole(r: UserRole): "h" | "w" {
  return r === "wife" ? "w" : "h";
}

function decodeRole(r: string): UserRole {
  return r === "w" ? "wife" : "husband";
}

export function encodeSyncPayload(state: CoupleState): string {
  const payload: CompactSyncPayload = {
    v: 1,
    s: state.saved.map((entry) => ({
      i: entry.targetId,
      t: entry.targetType === "event" ? "e" : "p",
      b: encodeRole(entry.savedBy),
      s: entry.savedAt,
      ...(entry.plannedDate ? { d: entry.plannedDate } : {}),
      p: encodePriority(entry.priority)
    })),
    vis: Object.fromEntries(
      Object.entries(state.visited).map(([k, v]) => [
        k,
        {
          r: v.rating,
          m: v.memo,
          b: encodeRole(v.updatedBy),
          u: v.updatedAt
        }
      ])
    ),
    ck: Object.fromEntries(
      Object.entries(state.checklist ?? {}).map(([k, v]) => [
        k,
        {
          st: v.status === "conquered" ? "c" : "w",
          ...(v.visitedDate ? { d: v.visitedDate } : {}),
          ...(v.memo ? { m: v.memo } : {}),
          b: encodeRole(v.updatedBy),
          u: v.updatedAt
        }
      ])
    ),
    u: state.updatedAt
  };

  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeSyncPayload(token: string): Partial<CoupleState> | null {
  try {
    if (!token || typeof token !== "string") return null;
    const cleaned = token.trim();
    const padded = cleaned.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((cleaned.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as CompactSyncPayload;
    if (!parsed || parsed.v !== 1) return null;

    const saved: SavedEntry[] = Array.isArray(parsed.s)
      ? parsed.s
          .filter((x) => x && typeof x.i === "string" && x.i.length > 0)
          .map((x) => ({
            targetId: x.i,
            targetType: x.t === "e" ? "event" : "place",
            savedBy: decodeRole(x.b),
            savedAt: typeof x.s === "string" ? x.s : new Date().toISOString(),
            plannedDate: typeof x.d === "string" ? x.d : undefined,
            priority: decodePriority(x.p)
          }))
      : [];

    const visited: Record<string, VisitedEntry> = {};
    if (parsed.vis && typeof parsed.vis === "object") {
      for (const [placeId, raw] of Object.entries(parsed.vis)) {
        if (!raw || typeof raw !== "object") continue;
        const ratingNum = Number(raw.r);
        const rating = ([1, 2, 3, 4, 5].includes(ratingNum) ? ratingNum : 5) as 1 | 2 | 3 | 4 | 5;
        visited[placeId] = {
          placeId,
          rating,
          memo: typeof raw.m === "string" ? raw.m : "",
          updatedBy: decodeRole(raw.b),
          updatedAt: typeof raw.u === "string" ? raw.u : new Date().toISOString()
        };
      }
    }

    const checklist: Record<string, ChecklistProgressEntry> = {};
    if (parsed.ck && typeof parsed.ck === "object") {
      for (const [spotId, raw] of Object.entries(parsed.ck)) {
        if (!raw || typeof raw !== "object") continue;
        checklist[spotId] = {
          spotId,
          status: raw.st === "c" ? "conquered" : "want",
          visitedDate: typeof raw.d === "string" ? raw.d : undefined,
          memo: typeof raw.m === "string" ? raw.m : undefined,
          updatedBy: decodeRole(raw.b),
          updatedAt: typeof raw.u === "string" ? raw.u : new Date().toISOString()
        };
      }
    }

    return {
      saved,
      visited,
      checklist,
      updatedAt: typeof parsed.u === "string" ? parsed.u : new Date().toISOString()
    };
  } catch {
    return null;
  }
}

export function mergeCoupleState(
  local: CoupleState,
  incoming: Partial<CoupleState>
): { merged: CoupleState; addedSaved: number; addedVisited: number; addedChecklist: number } {
  const savedMap = new Map<string, SavedEntry>();
  for (const entry of local.saved) {
    savedMap.set(`${entry.targetType}:${entry.targetId}`, entry);
  }
  let addedSaved = 0;
  for (const entry of incoming.saved ?? []) {
    const key = `${entry.targetType}:${entry.targetId}`;
    const prev = savedMap.get(key);
    if (!prev) {
      savedMap.set(key, entry);
      addedSaved++;
    } else if (entry.savedAt > prev.savedAt) {
      savedMap.set(key, entry);
    }
  }

  const mergedVisited: Record<string, VisitedEntry> = { ...local.visited };
  let addedVisited = 0;
  for (const [placeId, entry] of Object.entries(incoming.visited ?? {})) {
    const prev = mergedVisited[placeId];
    if (!prev) {
      mergedVisited[placeId] = entry;
      addedVisited++;
    } else if (entry.updatedAt > prev.updatedAt) {
      mergedVisited[placeId] = entry;
    }
  }

  const mergedChecklist: Record<string, ChecklistProgressEntry> = { ...(local.checklist ?? {}) };
  let addedChecklist = 0;
  for (const [spotId, entry] of Object.entries(incoming.checklist ?? {})) {
    const prev = mergedChecklist[spotId];
    if (!prev) {
      mergedChecklist[spotId] = entry;
      addedChecklist++;
    } else if (entry.updatedAt > prev.updatedAt) {
      mergedChecklist[spotId] = entry;
    }
  }

  const nowIso = new Date().toISOString();
  return {
    merged: {
      ...local,
      saved: Array.from(savedMap.values()),
      visited: mergedVisited,
      checklist: mergedChecklist,
      updatedAt: nowIso
    },
    addedSaved,
    addedVisited,
    addedChecklist
  };
}

export function buildAppShareUrl(): string {
  const base = import.meta.env.BASE_URL || "/";
  return new URL(base, window.location.origin).href;
}

export function buildPartnerSyncUrl(state: CoupleState): string {
  const token = encodeSyncPayload(state);
  const baseUrl = buildAppShareUrl().replace(/\/$/, "");
  const isStatic = import.meta.env.VITE_STATIC_MODE === "true";
  return isStatic
    ? `${baseUrl}/#/saved?sync=${encodeURIComponent(token)}`
    : `${window.location.origin}/saved?sync=${encodeURIComponent(token)}`;
}
