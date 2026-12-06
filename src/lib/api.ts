import type {
  AlertItem,
  AnchorId,
  ChecklistProgressEntry,
  ChecklistSpot,
  CommuteLineStatus,
  CoupleState,
  CrimeAreaStats,
  DealItem,
  EventItem,
  HistoryItem,
  NotificationSettings,
  OpeningItem,
  PipelineMeta,
  Place,
  PriorityLevel,
  UserRole,
  WalkRoute,
  WeatherData
} from "../../lib/types.ts";
import { decodeSyncPayload, mergeCoupleState } from "./coupleSync.ts";
import { staticApi } from "./staticApi.ts";
import { readCache, writeCache } from "./storage.ts";

export const IS_STATIC_MODE = import.meta.env.VITE_STATIC_MODE === "true";

export interface PublicAreaCenters {
  home: { lat: number; lng: number; radiusMeters: number; label: string };
  office: { lat: number; lng: number; radiusMeters: number; label: string };
}

export interface TodayPayload {
  londonDateStr: string;
  londonDateHeader: string;
  isWeekendFocus: boolean;
  headlineOneLiner: string;
  areaLabels: Record<"home" | "office" | "london", string>;
  publicAreaCenters: PublicAreaCenters;
  alerts: AlertItem[];
  highAlertCount: number;
  weather: WeatherData;
  commuteLines: CommuteLineStatus[];
  todayEvents: EventItem[];
  weekendHighlights: EventItem[];
  featuredOutings?: EventItem[];
  featuredDeals?: DealItem[];
  featuredCafes?: Place[];
  checklistTotal?: number;
  featuredChecklistSpot?: ChecklistSpot | null;
  recentOpenings: OpeningItem[];
  todayRoute: WalkRoute | null;
  lastUpdatedAt: string;
  pipelineMeta: PipelineMeta | null;
}

async function fetchWithCache<T>(url: string, cacheKey?: string): Promise<T> {
  try {
    const res = await fetch(url, { credentials: "include" });
    if (res.status === 401) {
      throw new Error("UNAUTHORIZED");
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as T;
    if (cacheKey) writeCache(cacheKey, data);
    return data;
  } catch (err) {
    if ((err as Error).message === "UNAUTHORIZED") throw err;
    if (cacheKey) {
      const cached = readCache<T>(cacheKey);
      if (cached) return cached;
    }
    throw err;
  }
}

const serverApi = {
  getAuthStatus: () =>
    fetch("/api/auth/status", { credentials: "include" }).then((r) =>
      r.json() as Promise<{ authEnabled: boolean; authenticated: boolean }>
    ),

  login: async (passcode: string) => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ passcode })
    });
    if (!res.ok) throw new Error("パスコードが一致しません");
    return res.json();
  },

  getToday: () => fetchWithCache<TodayPayload>("/api/today", "today"),

  getPlaces: () =>
    fetchWithCache<{ places: Place[]; publicAreaCenters: PublicAreaCenters; areaLabels: Record<string, string> }>(
      "/api/places",
      "places"
    ),

  getPlace: (id: string) =>
    fetchWithCache<{ place: Place; publicAreaCenters: PublicAreaCenters }>(`/api/places/${id}`, `place.${id}`),

  getEvents: () => fetchWithCache<{ events: EventItem[]; lastUpdatedAt: string }>("/api/events", "events"),

  getEvent: (id: string) =>
    fetchWithCache<{ event: EventItem; isEnded: boolean; publicAreaCenters: PublicAreaCenters }>(
      `/api/events/${id}`,
      `event.${id}`
    ),

  getDeals: () => fetchWithCache<{ deals: DealItem[]; lastUpdatedAt: string }>("/api/deals", "deals"),

  getChecklist: () => fetchWithCache<{ spots: ChecklistSpot[] }>("/api/checklist", "checklist"),

  getAlerts: () =>
    fetchWithCache<{ alerts: AlertItem[]; commuteLines: CommuteLineStatus[]; lastUpdatedAt: string }>(
      "/api/alerts",
      "alerts"
    ),

  getCrimeStats: () => fetchWithCache<{ stats: CrimeAreaStats[] }>("/api/crime-stats", "crimeStats"),

  getOpenings: () =>
    fetchWithCache<{ openings: OpeningItem[]; lastUpdatedAt: string }>("/api/openings", "openings"),

  getWalk: () =>
    fetchWithCache<{
      routes: WalkRoute[];
      history: HistoryItem[];
      checklist: ChecklistSpot[];
      publicAreaCenters: PublicAreaCenters;
    }>("/api/walk", "walk"),

  getSources: () =>
    fetchWithCache<{
      meta: PipelineMeta | null;
      sources: { name: string; urls: string[]; latestFetchedAt: string }[];
    }>("/api/sources", "sources"),

  search: (q: string) =>
    fetchWithCache<{
      places: Place[];
      events: (EventItem & { isEnded?: boolean })[];
      openings: OpeningItem[];
      history: HistoryItem[];
      routes: WalkRoute[];
      checklist?: ChecklistSpot[];
      deals?: DealItem[];
    }>(`/api/search?q=${encodeURIComponent(q)}`),

  getState: () => fetchWithCache<{ state: CoupleState }>("/api/state", "state"),

  saveFavorite: async (payload: {
    targetId: string;
    targetType: "place" | "event";
    savedBy: UserRole;
    plannedDate?: string;
    priority: PriorityLevel;
  }) => {
    const res = await fetch("/api/state/saved", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("保存に失敗しました");
    const data = (await res.json()) as { state: CoupleState };
    writeCache("state", data);
    return data.state;
  },

  removeFavorite: async (targetType: "place" | "event", targetId: string) => {
    const res = await fetch(`/api/state/saved/${targetType}/${encodeURIComponent(targetId)}`, {
      method: "DELETE",
      credentials: "include"
    });
    if (!res.ok) throw new Error("削除に失敗しました");
    const data = (await res.json()) as { state: CoupleState };
    writeCache("state", data);
    return data.state;
  },

  saveVisited: async (
    placeId: string,
    payload: { rating: 1 | 2 | 3 | 4 | 5; memo: string; updatedBy: UserRole }
  ) => {
    const res = await fetch(`/api/state/visited/${encodeURIComponent(placeId)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("記録に失敗しました");
    const data = (await res.json()) as { state: CoupleState };
    writeCache("state", data);
    return data.state;
  },

  updateChecklist: async (
    spotId: string,
    payload: Omit<ChecklistProgressEntry, "spotId" | "updatedAt">
  ) => {
    const res = await fetch(`/api/state/checklist/${encodeURIComponent(spotId)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("攻略チェックの保存に失敗しました");
    const data = (await res.json()) as { state: CoupleState };
    writeCache("state", data);
    return data.state;
  },

  removeChecklist: async (spotId: string) => {
    const res = await fetch(`/api/state/checklist/${encodeURIComponent(spotId)}`, {
      method: "DELETE",
      credentials: "include"
    });
    if (!res.ok) throw new Error("攻略チェックの解除に失敗しました");
    const data = (await res.json()) as { state: CoupleState };
    writeCache("state", data);
    return data.state;
  },

  updateSettings: async (payload: { defaultAnchor?: AnchorId; notifications?: Partial<NotificationSettings> }) => {
    const res = await fetch("/api/state/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("設定更新に失敗しました");
    const data = (await res.json()) as { state: CoupleState };
    writeCache("state", data);
    return data.state;
  },

  mergePartnerSync: async (token: string) => {
    const incoming = decodeSyncPayload(token);
    if (!incoming) return null;
    const { state: current } = await serverApi.getState();
    const { merged, addedSaved, addedVisited, addedChecklist } = mergeCoupleState(current, incoming);
    let latest = current;
    for (const s of merged.saved) {
      latest = await serverApi.saveFavorite({
        targetId: s.targetId,
        targetType: s.targetType,
        savedBy: s.savedBy,
        plannedDate: s.plannedDate,
        priority: s.priority
      });
    }
    for (const v of Object.values(merged.visited)) {
      latest = await serverApi.saveVisited(v.placeId, {
        rating: v.rating,
        memo: v.memo,
        updatedBy: v.updatedBy
      });
    }
    for (const c of Object.values(merged.checklist ?? {})) {
      latest = await serverApi.updateChecklist(c.spotId, {
        status: c.status,
        visitedDate: c.visitedDate,
        memo: c.memo,
        updatedBy: c.updatedBy
      });
    }
    return { state: latest, addedSaved, addedVisited, addedChecklist };
  },

  manualRefresh: async () => {
    const res = await fetch("/api/admin/refresh", {
      method: "POST",
      credentials: "include"
    });
    if (!res.ok) throw new Error("更新に失敗しました");
    return res.json();
  },

  downloadBackup: async () => {
    const a = document.createElement("a");
    a.href = "/api/export";
    a.download = "gokinjo-portal-backup.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
};

export const api = IS_STATIC_MODE ? staticApi : serverApi;
