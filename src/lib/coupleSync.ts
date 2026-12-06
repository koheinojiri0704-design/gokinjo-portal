import type { CoupleState, PriorityLevel, SavedEntry, UserRole, VisitedEntry } from "../../lib/types.ts";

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

interface CompactSyncPayload {
  v: 1;
  s?: CompactSavedEntry[];
  vis?: Record<string, CompactVisitedEntry>;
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
    qa: state.quiz.answeredIds,
    qc: state.quiz.correctIds,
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

    return {
      saved,
      visited,
      quiz: {
        answeredIds: Array.isArray(parsed.qa) ? parsed.qa.filter((x): x is string => typeof x === "string") : [],
        correctIds: Array.isArray(parsed.qc) ? parsed.qc.filter((x): x is string => typeof x === "string") : []
      },
      updatedAt: typeof parsed.u === "string" ? parsed.u : new Date().toISOString()
    };
  } catch {
    return null;
  }
}

export function mergeCoupleState(
  local: CoupleState,
  incoming: Partial<CoupleState>
): { merged: CoupleState; addedSaved: number; addedVisited: number; addedQuiz: number } {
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

  const prevAnswered = new Set(local.quiz.answeredIds);
  const nextAnswered = new Set(local.quiz.answeredIds);
  let addedQuiz = 0;
  for (const qid of incoming.quiz?.answeredIds ?? []) {
    if (!prevAnswered.has(qid)) addedQuiz++;
    nextAnswered.add(qid);
  }
  const nextCorrect = new Set([...local.quiz.correctIds, ...(incoming.quiz?.correctIds ?? [])]);

  const nowIso = new Date().toISOString();
  return {
    merged: {
      ...local,
      saved: Array.from(savedMap.values()),
      visited: mergedVisited,
      quiz: {
        ...local.quiz,
        answeredIds: Array.from(nextAnswered),
        correctIds: Array.from(nextCorrect)
      },
      updatedAt: nowIso
    },
    addedSaved,
    addedVisited,
    addedQuiz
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
