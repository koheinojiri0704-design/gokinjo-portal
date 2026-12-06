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
  WeatherData,
  WeatherHour
} from "../../lib/types.ts";
import { GENERAL_AREA_LABELS, PUBLIC_AREA_CENTERS } from "../../lib/privacy.ts";
import {
  localizeAlert,
  localizeDealItem,
  localizeEvent,
  localizeTflReasonJa,
  selectFeaturedCafes,
  selectFeaturedOutings
} from "../../lib/localize.ts";
import {
  addDaysToDateString,
  diffDaysLondon,
  formatLondonDateHeader,
  getEventHorizon,
  getLondonDateString,
  getLondonSeasonalGreeting,
  isEventEnded,
  isWeekendFocusDayLondon
} from "../../lib/time.ts";
import type { PublicAreaCenters, TodayPayload } from "./api.ts";
import { decodeSyncPayload, mergeCoupleState } from "./coupleSync.ts";
import { readCache, writeCache } from "./storage.ts";

interface StaticBundle {
  exportedAt: string;
  places: Place[];
  routes: WalkRoute[];
  history: HistoryItem[];
  checklist: ChecklistSpot[];
  deals: DealItem[];
  alerts: AlertItem[];
  commute: CommuteLineStatus[];
  crimeStats: CrimeAreaStats[];
  events: EventItem[];
  eventsArchive: EventItem[];
  openings: OpeningItem[];
  pipelineMeta: PipelineMeta | null;
}

const STATE_STORAGE_KEY = "gokinjo_couple_state_v1";
const BUNDLE_CACHE_KEY = "staticBundle";
const WEATHER_CACHE_KEY = "liveWeather";
const TFL_CACHE_KEY = "liveTfl";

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

function readLocalCoupleState(): CoupleState {
  try {
    const raw = localStorage.getItem(STATE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_COUPLE_STATE };
    const parsed = JSON.parse(raw) as Partial<CoupleState>;
    return {
      saved: Array.isArray(parsed.saved) ? parsed.saved : [],
      visited: parsed.visited && typeof parsed.visited === "object" ? parsed.visited : {},
      checklist: parsed.checklist && typeof parsed.checklist === "object" ? parsed.checklist : {},
      notifications: {
        safetyAndTransport: parsed.notifications?.safetyAndTransport ?? true,
        fridayHighlight: parsed.notifications?.fridayHighlight ?? true,
        newOpenings: parsed.notifications?.newOpenings ?? false
      },
      defaultAnchor: parsed.defaultAnchor === "office" ? "office" : "home",
      updatedAt: parsed.updatedAt || new Date().toISOString()
    };
  } catch {
    return { ...DEFAULT_COUPLE_STATE };
  }
}

function writeLocalCoupleState(next: CoupleState): CoupleState {
  const stamped: CoupleState = { ...next, updatedAt: new Date().toISOString() };
  try {
    localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(stamped));
  } catch {
    // ignore storage quota errors
  }
  return stamped;
}

function getDayIndex(dateStr: string, mod: number): number {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
  }
  return mod > 0 ? hash % mod : 0;
}

let inMemoryBundle: StaticBundle | null = null;

async function loadBundle(force = false): Promise<StaticBundle> {
  if (!force && inMemoryBundle) return inMemoryBundle;
  const baseUrl = import.meta.env.BASE_URL || "/";
  const url = `${baseUrl}static-data/bundle.json`;
  try {
    const res = await fetch(force ? `${url}?t=${Date.now()}` : url, { cache: force ? "reload" : "default" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as StaticBundle;
    inMemoryBundle = data;
    writeCache(BUNDLE_CACHE_KEY, data);
    return data;
  } catch (err) {
    if (inMemoryBundle) return inMemoryBundle;
    const cached = readCache<StaticBundle>(BUNDLE_CACHE_KEY);
    if (cached) {
      inMemoryBundle = cached;
      return cached;
    }
    throw err;
  }
}

// Weather client fetch (CORS-enabled Open-Meteo UK Met Office model, public area center only)
function wmoToJapanese(code: number): string {
  if (code === 0) return "快晴";
  if (code === 1 || code === 2) return "晴れ・薄曇り";
  if (code === 3) return "曇り";
  if (code === 45 || code === 48) return "霧";
  if (code >= 51 && code <= 57) return "霧雨";
  if (code >= 61 && code <= 67) return "雨";
  if (code >= 71 && code <= 77) return "雪";
  if (code >= 80 && code <= 82) return "にわか雨";
  if (code >= 85 && code <= 86) return "雪のにわか雨";
  if (code >= 95) return "雷雨";
  return "曇り・変わりやすい天気";
}

function summarizeRainHours(hours: WeatherHour[]): string {
  const rainy = hours.filter((h) => h.precipProb >= 40 || h.precipMm >= 0.3);
  if (rainy.length === 0) return "日中の大きな雨の心配は低めです";
  const labels = rainy.map((h) => h.time.slice(11, 16));
  if (labels.length === 1) return `${labels[0]} 頃に一時雨の見込み`;
  return `${labels[0]}〜${labels[labels.length - 1]} 頃に雨の可能性`;
}

function summarizeCommuteHome(hours: WeatherHour[]): string {
  const evening = hours.filter((h) => {
    const hr = Number(h.time.slice(11, 13));
    return hr >= 17 && hr <= 21;
  });
  if (evening.length === 0) return "今夜の帰宅時間帯はおおむね穏やかです";
  const maxProb = Math.max(...evening.map((h) => h.precipProb));
  const avgTemp = Math.round(evening.reduce((s, h) => s + h.tempC, 0) / evening.length);
  if (maxProb >= 50) {
    return `今夜の帰宅時間帯（17–21時）は傘があると安心（降水確率最大 ${maxProb}%・気温 ${avgTemp}°C前後）`;
  }
  if (maxProb >= 25) {
    return `今夜の帰宅時間帯（17–21時）はにわか雨に注意（降水確率 ${maxProb}%・${avgTemp}°C前後）`;
  }
  return `今夜の帰宅時間帯（17–21時）は傘なしで歩けそうです（${avgTemp}°C前後・降水確率 ${maxProb}%以下）`;
}

async function fetchLiveWeather(force = false): Promise<WeatherData> {
  const cached = readCache<{ data: WeatherData; expiresAt: number }>(WEATHER_CACHE_KEY);
  const nowMs = Date.now();
  if (!force && cached && cached.expiresAt > nowMs) {
    return cached.data;
  }

  const { lat, lng } = PUBLIC_AREA_CENTERS.home;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&hourly=temperature_2m,precipitation_probability,precipitation,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Europe%2FLondon&forecast_days=3&models=ukmo_seamless`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    const json = (await res.json()) as {
      hourly: {
        time: string[];
        temperature_2m: (number | null)[];
        precipitation_probability: (number | null)[];
        precipitation: (number | null)[];
        weather_code: (number | null)[];
      };
      daily: {
        time: string[];
        weather_code: (number | null)[];
        temperature_2m_max: (number | null)[];
        temperature_2m_min: (number | null)[];
        precipitation_probability_max: (number | null)[];
      };
    };

    const fetchedAt = new Date().toISOString();
    const todayStr = getLondonDateString();
    const tomorrowStr = addDaysToDateString(todayStr, 1);

    const todayIdx = Math.max(0, json.daily.time.indexOf(todayStr));
    const tomorrowIdx = Math.max(todayIdx + 1, json.daily.time.indexOf(tomorrowStr));

    const hourlyAll: WeatherHour[] = json.hourly.time.map((t, i) => {
      const code = json.hourly.weather_code[i] ?? 3;
      return {
        time: t,
        tempC: Math.round(json.hourly.temperature_2m[i] ?? 8),
        precipProb: Math.round(json.hourly.precipitation_probability[i] ?? 0),
        precipMm: Number((json.hourly.precipitation[i] ?? 0).toFixed(1)),
        weatherCode: code,
        labelJa: wmoToJapanese(code)
      };
    });

    const todayHours = hourlyAll.filter((h) => h.time.startsWith(todayStr));
    const todayCode = json.daily.weather_code[todayIdx] ?? 3;
    const tomorrowCode = json.daily.weather_code[tomorrowIdx] ?? 3;

    const data: WeatherData = {
      fetchedAt,
      todaySummaryJa: wmoToJapanese(todayCode),
      todayCode,
      tempMaxC: Math.round(json.daily.temperature_2m_max[todayIdx] ?? 10),
      tempMinC: Math.round(json.daily.temperature_2m_min[todayIdx] ?? 5),
      rainHoursSummary: summarizeRainHours(todayHours),
      commuteHomeNote: summarizeCommuteHome(todayHours),
      tomorrowSummaryJa: wmoToJapanese(tomorrowCode),
      tomorrowTempMaxC: Math.round(json.daily.temperature_2m_max[tomorrowIdx] ?? 10),
      tomorrowTempMinC: Math.round(json.daily.temperature_2m_min[tomorrowIdx] ?? 5),
      tomorrowPrecipProbMax: Math.round(json.daily.precipitation_probability_max[tomorrowIdx] ?? 0),
      hourly: hourlyAll.slice(0, 48),
      source: {
        name: "Open-Meteo (UK Met Office UKV モデル)",
        url: "https://open-meteo.com/en/docs/ukmo-api",
        fetchedAt
      }
    };

    writeCache(WEATHER_CACHE_KEY, { data, expiresAt: nowMs + 15 * 60 * 1000 });
    return data;
  } catch (err) {
    if (cached) return cached.data;
    const fallbackAt = new Date().toISOString();
    return {
      fetchedAt: fallbackAt,
      todaySummaryJa: "取得保留中",
      todayCode: 3,
      tempMaxC: 9,
      tempMinC: 4,
      rainHoursSummary: "気象データの再取得をお待ちください",
      commuteHomeNote: `オフラインまたは通信待機中です（${(err as Error).message}）`,
      tomorrowSummaryJa: "未取得",
      tomorrowTempMaxC: 9,
      tomorrowTempMinC: 4,
      tomorrowPrecipProbMax: 0,
      hourly: [],
      source: {
        name: "Open-Meteo (UK Met Office UKV モデル)",
        url: "https://open-meteo.com/en/docs/ukmo-api",
        fetchedAt: fallbackAt
      }
    };
  }
}

// Live TfL client fetch (CORS-enabled TfL Unified API)
const TARGET_LINES: { id: string; label: string; anchorGroup: AnchorId }[] = [
  { id: "circle", label: "Circle", anchorGroup: "home" },
  { id: "hammersmith-city", label: "Hammersmith & City", anchorGroup: "home" },
  { id: "metropolitan", label: "Metropolitan", anchorGroup: "home" },
  { id: "elizabeth", label: "Elizabeth line", anchorGroup: "home" },
  { id: "central", label: "Central", anchorGroup: "office" },
  { id: "northern", label: "Northern", anchorGroup: "office" },
  { id: "waterloo-city", label: "Waterloo & City", anchorGroup: "office" },
  { id: "dlr", label: "DLR", anchorGroup: "office" },
  { id: "district", label: "District", anchorGroup: "office" }
];

function translateStatusJa(desc: string): string {
  const lower = desc.toLowerCase();
  if (lower.includes("good service")) return "平常運転";
  if (lower.includes("minor delays")) return "一部遅延";
  if (lower.includes("severe delays")) return "大幅遅延";
  if (lower.includes("part closure")) return "一部区間運休";
  if (lower.includes("planned closure")) return "計画運休";
  if (lower.includes("part suspended")) return "一部運転見合わせ";
  if (lower.includes("suspended")) return "運転見合わせ";
  if (lower.includes("reduced service")) return "減便運転";
  if (lower.includes("special service")) return "特別ダイヤ";
  return desc;
}

function scoreSeverity(lineId: string, desc: string, reason: string): AlertItem["severity"] {
  const text = `${desc} ${reason}`.toLowerCase();
  if (lineId === "waterloo-city" && text.includes("monday to friday only")) return "low";
  if (
    text.includes("strike") ||
    text.includes("severe delays") ||
    text.includes("suspended") ||
    text.includes("station closed") ||
    text.includes("no service on the entire")
  ) {
    return "high";
  }
  if (
    text.includes("part closure") ||
    text.includes("minor delays") ||
    text.includes("reduced service") ||
    text.includes("planned closure")
  ) {
    return "medium";
  }
  return "low";
}

async function fetchLiveTfl(
  fallbackCommute: CommuteLineStatus[],
  fallbackAlerts: AlertItem[],
  force = false
): Promise<{ commuteLines: CommuteLineStatus[]; alerts: AlertItem[] }> {
  const cached = readCache<{
    commuteLines: CommuteLineStatus[];
    liveAlerts: AlertItem[];
    expiresAt: number;
  }>(TFL_CACHE_KEY);
  const nowMs = Date.now();
  const baseNonLiveAlerts = fallbackAlerts.filter((a) => !a.id.startsWith("tfl-live-"));

  if (!force && cached && cached.expiresAt > nowMs) {
    return {
      commuteLines: cached.commuteLines,
      alerts: [...cached.liveAlerts, ...baseNonLiveAlerts]
    };
  }

  try {
    const lineIds = TARGET_LINES.map((l) => l.id).join(",");
    const res = await fetch(`https://api.tfl.gov.uk/Line/${lineIds}/Status?detail=true`);
    if (!res.ok) throw new Error(`TfL HTTP ${res.status}`);
    const lineData = (await res.json()) as Array<{
      id: string;
      name: string;
      lineStatuses?: Array<{
        statusSeverity: number;
        statusSeverityDescription: string;
        reason?: string;
        validityPeriods?: Array<{ fromDate?: string; toDate?: string }>;
      }>;
    }>;

    const now = new Date();
    const fetchedAt = now.toISOString();
    const todayStr = getLondonDateString(now);
    const byId = new Map(lineData.map((l) => [l.id, l]));
    const commuteLines: CommuteLineStatus[] = [];
    const liveAlerts: AlertItem[] = [];

    for (const target of TARGET_LINES) {
      const entry = byId.get(target.id);
      const st = entry?.lineStatuses?.[0];
      const statusLabel = st?.statusSeverityDescription ?? "Good Service";
      const reason = st?.reason?.trim();
      const statusJa = translateStatusJa(statusLabel);
      const isGood = statusLabel.toLowerCase() === "good service";
      const reasonJa = isGood ? undefined : localizeTflReasonJa(target.label, statusJa, reason);
      commuteLines.push({
        lineId: target.id,
        name: target.label,
        anchorGroup: target.anchorGroup,
        severityScore: st?.statusSeverity ?? 10,
        statusLabel,
        statusJa,
        reason: reasonJa,
        isDisrupted: !isGood,
        officialUrl: "https://tfl.gov.uk/tube-dlr-overground/status",
        fetchedAt
      });

      if (!isGood) {
        const vp = st?.validityPeriods?.[0];
        const validFrom = vp?.fromDate ?? fetchedAt;
        const validUntil = vp?.toDate ?? `${todayStr}T23:59:59Z`;
        const severity = scoreSeverity(target.id, statusLabel, reason ?? "");
        liveAlerts.push(
          localizeAlert({
            id: `tfl-live-${target.id}-${todayStr}`,
            kind: "transport",
            severity,
            title: `${target.label}: ${statusJa}`,
            body: reasonJa || `${target.label} は現在「${statusJa}」です。`,
            validFrom,
            validUntil,
            affectedLines: [target.label],
            sources: [
              {
                name: "TfL 公式運行状況 API (リアルタイム)",
                url: "https://tfl.gov.uk/tube-dlr-overground/status",
                fetchedAt
              }
            ],
            updatedAt: fetchedAt
          })
        );
      }
    }

    writeCache(TFL_CACHE_KEY, {
      commuteLines,
      liveAlerts,
      expiresAt: nowMs + 5 * 60 * 1000
    });
    return {
      commuteLines,
      alerts: [...liveAlerts, ...baseNonLiveAlerts.map(localizeAlert)]
    };
  } catch {
    if (cached) {
      return {
        commuteLines: cached.commuteLines,
        alerts: [...cached.liveAlerts.map(localizeAlert), ...baseNonLiveAlerts.map(localizeAlert)]
      };
    }
    return {
      commuteLines: fallbackCommute.map((c) => ({
        ...c,
        reason: c.reason ? localizeTflReasonJa(c.name, c.statusJa, c.reason) : undefined
      })),
      alerts: fallbackAlerts.map(localizeAlert)
    };
  }
}

function getPublicAreaCenters(): PublicAreaCenters {
  return {
    home: { ...PUBLIC_AREA_CENTERS.home },
    office: { ...PUBLIC_AREA_CENTERS.office }
  };
}

export const staticApi = {
  getAuthStatus: async () => ({ authEnabled: false, authenticated: true }),

  login: async () => ({ ok: true }),

  getToday: async (): Promise<TodayPayload> => {
    const bundle = await loadBundle();
    const now = new Date();
    const todayStr = getLondonDateString(now);

    const [weather, tfl] = await Promise.all([
      fetchLiveWeather(false),
      fetchLiveTfl(bundle.commute, bundle.alerts, false)
    ]);

    const activeEvents = bundle.events
      .filter((e) => !isEventEnded(e.endsAt, now))
      .map(localizeEvent);
    const openings = bundle.openings.filter((o) => !o.isClosed);

    const activeAlerts = tfl.alerts
      .map(localizeAlert)
      .filter((a) => !a.resolved && (a.severity === "high" || a.severity === "medium"));

    const sameDayHigh = activeAlerts.find(
      (a) => a.severity === "high" && a.validFrom.slice(0, 10) <= todayStr
    );
    const severeCommute = tfl.commuteLines.find(
      (c) => c.severityScore <= 4 && c.lineId !== "waterloo-city" && c.lineId !== "district"
    );
    let headlineOneLiner = isWeekendFocusDayLondon(now)
      ? "今日はどこに出かけよう？ ご近所＆ロンドンの注目スポット"
      : getLondonSeasonalGreeting(now);
    if (sameDayHigh) {
      headlineOneLiner = sameDayHigh.title;
    } else if (severeCommute) {
      headlineOneLiner = `${severeCommute.name} で ${severeCommute.statusJa} が発生中`;
    }

    const todayLocalEvents = activeEvents
      .filter((e) => (e.area === "home" || e.area === "office") && getEventHorizon(e.startsAt, e.endsAt, now) === "today")
      .slice(0, 3);

    const weekendHighlights = activeEvents
      .filter((e) => {
        const h = getEventHorizon(e.startsAt, e.endsAt, now);
        return h === "weekend" || (isWeekendFocusDayLondon(now) && h === "today");
      })
      .slice(0, 3);

    const featuredOutings = selectFeaturedOutings(activeEvents, 8);
    const deals = (bundle.deals ?? []).map(localizeDealItem);
    const featuredDeals = deals.slice(0, 3);
    const featuredCafes = selectFeaturedCafes(bundle.places, 4);
    const checklist = bundle.checklist ?? [];

    const recentOpenings = openings
      .filter((o) => {
        if (o.isUpcoming || !o.openedOn) return false;
        const days = diffDaysLondon(o.openedOn.slice(0, 10), todayStr);
        return days >= 0 && days <= 30;
      })
      .slice(0, 2);

    const todayRoute = bundle.routes.length > 0 ? bundle.routes[getDayIndex(todayStr, bundle.routes.length)] : null;
    const featuredChecklistSpot =
      checklist.length > 0 ? checklist[getDayIndex(todayStr, checklist.length)] : null;

    return {
      londonDateStr: todayStr,
      londonDateHeader: formatLondonDateHeader(now),
      isWeekendFocus: isWeekendFocusDayLondon(now),
      headlineOneLiner,
      areaLabels: GENERAL_AREA_LABELS,
      publicAreaCenters: getPublicAreaCenters(),
      alerts: activeAlerts,
      highAlertCount: activeAlerts.filter((a) => a.severity === "high").length,
      weather,
      commuteLines: tfl.commuteLines,
      todayEvents: todayLocalEvents,
      weekendHighlights,
      featuredOutings,
      featuredDeals,
      featuredCafes,
      checklistTotal: checklist.length,
      featuredChecklistSpot,
      recentOpenings,
      todayRoute,
      lastUpdatedAt:
        bundle.pipelineMeta?.lastSuccessfulRunAt ?? bundle.pipelineMeta?.lastRunAt ?? bundle.exportedAt,
      pipelineMeta: bundle.pipelineMeta
    };
  },

  getPlaces: async () => {
    const bundle = await loadBundle();
    return {
      places: bundle.places,
      publicAreaCenters: getPublicAreaCenters(),
      areaLabels: GENERAL_AREA_LABELS
    };
  },

  getPlace: async (id: string) => {
    const bundle = await loadBundle();
    const place = bundle.places.find((p) => p.id === id);
    if (!place) throw new Error("スポットが見つかりません");
    return { place, publicAreaCenters: getPublicAreaCenters() };
  },

  getEvents: async () => {
    const bundle = await loadBundle();
    const now = new Date();
    return {
      events: bundle.events.filter((e) => !isEventEnded(e.endsAt, now)).map(localizeEvent),
      lastUpdatedAt: bundle.pipelineMeta?.lastSuccessfulRunAt ?? bundle.exportedAt
    };
  },

  getEvent: async (id: string) => {
    const bundle = await loadBundle();
    const now = new Date();
    const event =
      bundle.events.find((e) => e.id === id) ?? bundle.eventsArchive.find((e) => e.id === id);
    if (!event) throw new Error("イベントが見つかりません");
    return {
      event: localizeEvent(event),
      isEnded: isEventEnded(event.endsAt, now),
      publicAreaCenters: getPublicAreaCenters()
    };
  },

  getDeals: async () => {
    const bundle = await loadBundle();
    return {
      deals: (bundle.deals ?? []).map(localizeDealItem),
      lastUpdatedAt: bundle.pipelineMeta?.lastSuccessfulRunAt ?? bundle.exportedAt
    };
  },

  getChecklist: async () => {
    const bundle = await loadBundle();
    return {
      spots: bundle.checklist ?? []
    };
  },

  getAlerts: async () => {
    const bundle = await loadBundle();
    const tfl = await fetchLiveTfl(bundle.commute, bundle.alerts, false);
    return {
      alerts: tfl.alerts.map(localizeAlert),
      commuteLines: tfl.commuteLines,
      lastUpdatedAt: tfl.commuteLines[0]?.fetchedAt ?? bundle.exportedAt
    };
  },

  getCrimeStats: async () => {
    const bundle = await loadBundle();
    return { stats: bundle.crimeStats };
  },

  getOpenings: async () => {
    const bundle = await loadBundle();
    return {
      openings: bundle.openings,
      lastUpdatedAt: bundle.pipelineMeta?.lastSuccessfulRunAt ?? bundle.exportedAt
    };
  },

  getWalk: async () => {
    const bundle = await loadBundle();
    return {
      routes: bundle.routes,
      history: bundle.history,
      checklist: bundle.checklist ?? [],
      publicAreaCenters: getPublicAreaCenters()
    };
  },

  getSources: async () => {
    const bundle = await loadBundle();
    const sourceMap = new Map<string, { name: string; urls: Set<string>; latestFetchedAt: string }>();
    const addRef = (name: string, url: string, fetchedAt: string) => {
      const entry = sourceMap.get(name) ?? { name, urls: new Set<string>(), latestFetchedAt: fetchedAt };
      entry.urls.add(url);
      if (fetchedAt > entry.latestFetchedAt) entry.latestFetchedAt = fetchedAt;
      sourceMap.set(name, entry);
    };
    for (const list of [
      bundle.places,
      bundle.events,
      bundle.alerts,
      bundle.openings,
      bundle.history,
      bundle.routes,
      bundle.checklist ?? [],
      bundle.deals ?? []
    ]) {
      for (const item of list) {
        for (const s of item.sources ?? []) addRef(s.name, s.url, s.fetchedAt);
      }
    }
    for (const c of bundle.crimeStats) addRef(c.source.name, c.source.url, c.source.fetchedAt);

    return {
      meta: bundle.pipelineMeta,
      sources: Array.from(sourceMap.values()).map((s) => ({
        name: s.name,
        urls: Array.from(s.urls).slice(0, 5),
        latestFetchedAt: s.latestFetchedAt
      }))
    };
  },

  search: async (rawQ: string) => {
    const bundle = await loadBundle();
    const q = rawQ.trim().toLowerCase();
    const now = new Date();
    if (!q) {
      return { places: [], events: [], openings: [], history: [], routes: [], checklist: [], deals: [] };
    }

    const places = bundle.places.filter((p) =>
      `${p.name} ${p.nameEn ?? ""} ${p.category} ${p.description} ${p.addressNote ?? ""} ${p.cafeTip ?? ""}`
        .toLowerCase()
        .includes(q)
    );
    const seen = new Set<string>();
    const events = [
      ...bundle.events.map((e) => ({ ...localizeEvent(e), isEnded: isEventEnded(e.endsAt, now) })),
      ...bundle.eventsArchive.map((e) => ({ ...localizeEvent(e), isEnded: true }))
    ].filter((e) => {
      if (seen.has(e.id)) return false;
      seen.add(e.id);
      return `${e.title} ${e.titleEn ?? ""} ${e.venue} ${e.category} ${e.description ?? ""}`.toLowerCase().includes(q);
    });
    const openings = bundle.openings.filter((o) =>
      `${o.placeName} ${o.placeNameEn ?? ""} ${o.category} ${o.addressNote ?? ""}`.toLowerCase().includes(q)
    );
    const history = bundle.history.filter((h) =>
      `${h.title} ${h.era} ${h.yearLabel} ${h.summary}`.toLowerCase().includes(q)
    );
    const routes = bundle.routes.filter((r) =>
      `${r.title} ${r.summary} ${r.stops.map((s) => s.name).join(" ")}`.toLowerCase().includes(q)
    );
    const checklist = (bundle.checklist ?? []).filter((c) =>
      `${c.name} ${c.nameEn} ${c.areaTag} ${c.summary} ${c.bestSeason} ${c.bestTimeOfDay}`.toLowerCase().includes(q)
    );
    const deals = (bundle.deals ?? [])
      .map(localizeDealItem)
      .filter((d) => `${d.title} ${d.titleEn ?? ""} ${d.badge} ${d.summary}`.toLowerCase().includes(q));

    return { places, events, openings, history, routes, checklist, deals };
  },

  getState: async () => ({ state: readLocalCoupleState() }),

  saveFavorite: async (payload: {
    targetId: string;
    targetType: "place" | "event";
    savedBy: UserRole;
    plannedDate?: string;
    priority: PriorityLevel;
  }): Promise<CoupleState> => {
    const cur = readLocalCoupleState();
    const idx = cur.saved.findIndex(
      (s) => s.targetType === payload.targetType && s.targetId === payload.targetId
    );
    const nextEntry = {
      targetId: payload.targetId,
      targetType: payload.targetType,
      savedBy: payload.savedBy,
      savedAt: new Date().toISOString(),
      plannedDate: payload.plannedDate,
      priority: payload.priority
    };
    const nextSaved = [...cur.saved];
    if (idx >= 0) nextSaved[idx] = nextEntry;
    else nextSaved.unshift(nextEntry);
    return writeLocalCoupleState({ ...cur, saved: nextSaved });
  },

  removeFavorite: async (targetType: "place" | "event", targetId: string): Promise<CoupleState> => {
    const cur = readLocalCoupleState();
    return writeLocalCoupleState({
      ...cur,
      saved: cur.saved.filter((s) => !(s.targetType === targetType && s.targetId === targetId))
    });
  },

  saveVisited: async (
    placeId: string,
    payload: { rating: 1 | 2 | 3 | 4 | 5; memo: string; updatedBy: UserRole }
  ): Promise<CoupleState> => {
    const cur = readLocalCoupleState();
    return writeLocalCoupleState({
      ...cur,
      visited: {
        ...cur.visited,
        [placeId]: {
          placeId,
          rating: payload.rating,
          memo: payload.memo,
          updatedBy: payload.updatedBy,
          updatedAt: new Date().toISOString()
        }
      }
    });
  },

  updateChecklist: async (
    spotId: string,
    payload: Omit<ChecklistProgressEntry, "spotId" | "updatedAt">
  ): Promise<CoupleState> => {
    const cur = readLocalCoupleState();
    return writeLocalCoupleState({
      ...cur,
      checklist: {
        ...(cur.checklist ?? {}),
        [spotId]: {
          spotId,
          status: payload.status,
          visitedDate: payload.visitedDate,
          memo: payload.memo,
          updatedBy: payload.updatedBy,
          updatedAt: new Date().toISOString()
        }
      }
    });
  },

  removeChecklist: async (spotId: string): Promise<CoupleState> => {
    const cur = readLocalCoupleState();
    const nextChecklist = { ...(cur.checklist ?? {}) };
    delete nextChecklist[spotId];
    return writeLocalCoupleState({
      ...cur,
      checklist: nextChecklist
    });
  },

  updateSettings: async (payload: {
    defaultAnchor?: AnchorId;
    notifications?: Partial<NotificationSettings>;
  }): Promise<CoupleState> => {
    const cur = readLocalCoupleState();
    return writeLocalCoupleState({
      ...cur,
      defaultAnchor: payload.defaultAnchor ?? cur.defaultAnchor,
      notifications: { ...cur.notifications, ...(payload.notifications ?? {}) }
    });
  },

  mergePartnerSync: async (
    token: string
  ): Promise<{ state: CoupleState; addedSaved: number; addedVisited: number; addedChecklist: number } | null> => {
    const incoming = decodeSyncPayload(token);
    if (!incoming) return null;
    const cur = readLocalCoupleState();
    const result = mergeCoupleState(cur, incoming);
    const saved = writeLocalCoupleState(result.merged);
    return {
      state: saved,
      addedSaved: result.addedSaved,
      addedVisited: result.addedVisited,
      addedChecklist: result.addedChecklist
    };
  },

  manualRefresh: async () => {
    const bundle = await loadBundle(true);
    await Promise.all([
      fetchLiveWeather(true),
      fetchLiveTfl(bundle.commute, bundle.alerts, true)
    ]);
    return { ok: true };
  },

  downloadBackup: async () => {
    const bundle = await loadBundle();
    const payload = {
      exportedAt: new Date().toISOString(),
      areaLabels: GENERAL_AREA_LABELS,
      coupleState: readLocalCoupleState(),
      places: bundle.places,
      routes: bundle.routes,
      history: bundle.history,
      checklist: bundle.checklist ?? [],
      deals: bundle.deals ?? []
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "gokinjo-portal-backup.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
};
