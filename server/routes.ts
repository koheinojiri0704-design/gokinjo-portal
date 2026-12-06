import { Router } from "express";
import { z } from "zod";
import {
  diffDaysLondon,
  getEventHorizon,
  formatLondonDateHeader,
  getLondonDateString,
  getLondonSeasonalGreeting,
  isEventEnded,
  isWeekendFocusDayLondon
} from "../lib/time.ts";
import { GENERAL_AREA_LABELS, PUBLIC_AREA_CENTERS } from "../lib/privacy.ts";
import {
  localizeAlert,
  localizeDealItem,
  localizeEvent,
  localizeTflReasonJa,
  selectFeaturedCafes,
  selectFeaturedOutings
} from "../lib/localize.ts";
import { runDailyPipeline } from "../jobs/run-daily.ts";
import { isAuthEnabled, isRequestAuthenticated, setAuthCookie } from "./auth.ts";
import { getWeatherData } from "./weather.ts";
import {
  ensureVapidConfigured,
  removeSubscription,
  saveSubscription,
  sendTestNotification
} from "./push.ts";
import {
  loadAlerts,
  loadArchivedEvents,
  loadChecklist,
  loadCommute,
  loadCoupleState,
  loadCrimeStats,
  loadDeals,
  loadEvents,
  loadHistory,
  loadOpenings,
  loadPipelineMeta,
  loadPlaces,
  loadRoutes,
  saveCoupleState
} from "./store.ts";

export const apiRouter = Router();

function getDayIndex(dateStr: string, mod: number): number {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
  }
  return mod > 0 ? hash % mod : 0;
}

apiRouter.get("/health", (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

apiRouter.get("/auth/status", (req, res) => {
  res.json({
    authEnabled: isAuthEnabled(),
    authenticated: isRequestAuthenticated(req)
  });
});

apiRouter.post("/auth/login", (req, res) => {
  const passcode = typeof req.body?.passcode === "string" ? req.body.passcode : "";
  const expectedPass = process.env.APP_PASSCODE?.trim();
  const expectedToken = process.env.APP_ACCESS_TOKEN?.trim();
  if (!isAuthEnabled()) {
    res.json({ ok: true });
    return;
  }
  if ((expectedPass && passcode === expectedPass) || (expectedToken && passcode === expectedToken)) {
    setAuthCookie(res);
    res.json({ ok: true });
    return;
  }
  res.status(401).json({ error: "パスコードが一致しません" });
});

apiRouter.post("/auth/logout", (_req, res) => {
  res.clearCookie("waganiwa_session", { path: "/" });
  res.json({ ok: true });
});

apiRouter.get("/today", async (_req, res) => {
  const now = new Date();
  const todayStr = getLondonDateString(now);
  const weather = await getWeatherData(false);
  const allAlerts = loadAlerts().map(localizeAlert);
  const commuteLines = loadCommute().map((c) => ({
    ...c,
    reason: c.reason ? localizeTflReasonJa(c.name, c.statusJa, c.reason) : undefined
  }));
  const allEvents = loadEvents()
    .filter((e) => !isEventEnded(e.endsAt, now))
    .map(localizeEvent);
  const openings = loadOpenings().filter((o) => !o.isClosed);
  const places = loadPlaces();
  const routes = loadRoutes();
  const checklist = loadChecklist();
  const deals = loadDeals().map(localizeDealItem);
  const meta = loadPipelineMeta();

  // 第5章: ホーム画面に出すのは緊急度「高」と「中」のみ
  const activeAlerts = allAlerts.filter((a) => !a.resolved && (a.severity === "high" || a.severity === "medium"));

  // 当日発生中の緊急度「高」がある場合のみヘッドラインで注意喚起し、平時はおでかけ気分の上がる見出しにする
  const sameDayHigh = activeAlerts.find(
    (a) => a.severity === "high" && a.validFrom.slice(0, 10) <= todayStr
  );
  const severeCommute = commuteLines.find(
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

  // 今日・今夜のイベント（自宅編・職場編から最大3件）
  const todayLocalEvents = allEvents
    .filter((e) => (e.area === "home" || e.area === "office") && getEventHorizon(e.startsAt, e.endsAt, now) === "today")
    .slice(0, 3);

  // 今週末の目玉（最大3件）
  const weekendEvents = allEvents
    .filter((e) => {
      const h = getEventHorizon(e.startsAt, e.endsAt, now);
      return h === "weekend" || (isWeekendFocusDayLondon(now) && h === "today");
    })
    .slice(0, 3);

  const featuredOutings = selectFeaturedOutings(allEvents, 8);
  const featuredDeals = deals.slice(0, 3);
  const featuredCafes = selectFeaturedCafes(places, 4);

  // 直近30日以内の開店から最大2件
  const recentOpenings = openings
    .filter((o) => {
      if (o.isUpcoming || !o.openedOn) return false;
      const days = diffDaysLondon(o.openedOn.slice(0, 10), todayStr);
      return days >= 0 && days <= 30;
    })
    .slice(0, 2);

  const todayRoute = routes.length > 0 ? routes[getDayIndex(todayStr, routes.length)] : null;
  const featuredChecklistSpot =
    checklist.length > 0 ? checklist[getDayIndex(todayStr, checklist.length)] : null;

  res.json({
    londonDateStr: todayStr,
    londonDateHeader: formatLondonDateHeader(now),
    isWeekendFocus: isWeekendFocusDayLondon(now),
    headlineOneLiner,
    areaLabels: GENERAL_AREA_LABELS,
    publicAreaCenters: PUBLIC_AREA_CENTERS,
    alerts: activeAlerts,
    highAlertCount: activeAlerts.filter((a) => a.severity === "high").length,
    weather,
    commuteLines,
    todayEvents: todayLocalEvents,
    weekendHighlights: weekendEvents,
    featuredOutings,
    featuredDeals,
    featuredCafes,
    checklistTotal: checklist.length,
    featuredChecklistSpot,
    recentOpenings,
    todayRoute,
    lastUpdatedAt: meta?.lastSuccessfulRunAt ?? meta?.lastRunAt ?? now.toISOString(),
    pipelineMeta: meta
  });
});

apiRouter.get("/places", (_req, res) => {
  res.json({
    places: loadPlaces(),
    publicAreaCenters: PUBLIC_AREA_CENTERS,
    areaLabels: GENERAL_AREA_LABELS
  });
});

apiRouter.get("/places/:id", (req, res) => {
  const found = loadPlaces().find((p) => p.id === req.params.id);
  if (!found) {
    res.status(404).json({ error: "スポットが見つかりません" });
    return;
  }
  res.json({ place: found, publicAreaCenters: PUBLIC_AREA_CENTERS });
});

apiRouter.get("/events", (_req, res) => {
  const now = new Date();
  const active = loadEvents()
    .filter((e) => !isEventEnded(e.endsAt, now))
    .map(localizeEvent);
  res.json({
    events: active,
    lastUpdatedAt: loadPipelineMeta()?.lastSuccessfulRunAt ?? now.toISOString()
  });
});

apiRouter.get("/events/:id", (req, res) => {
  const now = new Date();
  const active = loadEvents();
  const archived = loadArchivedEvents();
  const found = active.find((e) => e.id === req.params.id) ?? archived.find((e) => e.id === req.params.id);
  if (!found) {
    res.status(404).json({ error: "イベントが見つかりません" });
    return;
  }
  res.json({
    event: localizeEvent(found),
    isEnded: isEventEnded(found.endsAt, now),
    publicAreaCenters: PUBLIC_AREA_CENTERS
  });
});

apiRouter.get("/deals", (_req, res) => {
  const deals = loadDeals().map(localizeDealItem);
  res.json({
    deals,
    lastUpdatedAt: loadPipelineMeta()?.lastSuccessfulRunAt ?? new Date().toISOString()
  });
});

apiRouter.get("/checklist", (_req, res) => {
  res.json({
    spots: loadChecklist()
  });
});

apiRouter.get("/alerts", (_req, res) => {
  res.json({
    alerts: loadAlerts().map(localizeAlert),
    commuteLines: loadCommute().map((c) => ({
      ...c,
      reason: c.reason ? localizeTflReasonJa(c.name, c.statusJa, c.reason) : undefined
    })),
    lastUpdatedAt: loadPipelineMeta()?.lastSuccessfulRunAt ?? new Date().toISOString()
  });
});

apiRouter.get("/crime-stats", (_req, res) => {
  res.json({ stats: loadCrimeStats() });
});

apiRouter.get("/openings", (_req, res) => {
  res.json({
    openings: loadOpenings(),
    lastUpdatedAt: loadPipelineMeta()?.lastSuccessfulRunAt ?? new Date().toISOString()
  });
});

apiRouter.get("/walk", (_req, res) => {
  res.json({
    routes: loadRoutes(),
    history: loadHistory(),
    checklist: loadChecklist(),
    publicAreaCenters: PUBLIC_AREA_CENTERS
  });
});

apiRouter.get("/weather", async (req, res) => {
  const force = req.query.force === "1";
  const data = await getWeatherData(force);
  res.json({ weather: data });
});

apiRouter.get("/sources", (_req, res) => {
  const places = loadPlaces();
  const events = loadEvents();
  const alerts = loadAlerts();
  const openings = loadOpenings();
  const history = loadHistory();
  const routes = loadRoutes();
  const checklist = loadChecklist();
  const deals = loadDeals();
  const crime = loadCrimeStats();
  const meta = loadPipelineMeta();

  const sourceMap = new Map<string, { name: string; urls: Set<string>; latestFetchedAt: string }>();
  const addRef = (name: string, url: string, fetchedAt: string) => {
    const entry = sourceMap.get(name) ?? { name, urls: new Set<string>(), latestFetchedAt: fetchedAt };
    entry.urls.add(url);
    if (fetchedAt > entry.latestFetchedAt) entry.latestFetchedAt = fetchedAt;
    sourceMap.set(name, entry);
  };

  for (const list of [places, events, alerts, openings, history, routes, checklist, deals]) {
    for (const item of list) {
      for (const s of item.sources ?? []) addRef(s.name, s.url, s.fetchedAt);
    }
  }
  for (const c of crime) addRef(c.source.name, c.source.url, c.source.fetchedAt);

  res.json({
    meta,
    sources: Array.from(sourceMap.values()).map((s) => ({
      name: s.name,
      urls: Array.from(s.urls).slice(0, 5),
      latestFetchedAt: s.latestFetchedAt
    }))
  });
});

apiRouter.get("/search", (req, res) => {
  const q = (typeof req.query.q === "string" ? req.query.q : "").trim().toLowerCase();
  const now = new Date();
  if (!q) {
    res.json({ places: [], events: [], openings: [], history: [], routes: [], checklist: [], deals: [] });
    return;
  }

  const places = loadPlaces().filter((p) =>
    `${p.name} ${p.nameEn ?? ""} ${p.category} ${p.description} ${p.addressNote ?? ""} ${p.cafeTip ?? ""}`
      .toLowerCase()
      .includes(q)
  );

  const activeEvents = loadEvents().map((e) => ({ ...localizeEvent(e), isEnded: isEventEnded(e.endsAt, now) }));
  const archivedEvents = loadArchivedEvents().map((e) => ({ ...localizeEvent(e), isEnded: true }));
  const seenEventIds = new Set<string>();
  const allEvents = [...activeEvents, ...archivedEvents].filter((e) => {
    if (seenEventIds.has(e.id)) return false;
    seenEventIds.add(e.id);
    return `${e.title} ${e.titleEn ?? ""} ${e.venue} ${e.category} ${e.description ?? ""}`.toLowerCase().includes(q);
  });

  const openings = loadOpenings().filter((o) =>
    `${o.placeName} ${o.placeNameEn ?? ""} ${o.category} ${o.addressNote ?? ""}`.toLowerCase().includes(q)
  );
  const history = loadHistory().filter((h) =>
    `${h.title} ${h.era} ${h.yearLabel} ${h.summary}`.toLowerCase().includes(q)
  );
  const routes = loadRoutes().filter((r) =>
    `${r.title} ${r.summary} ${r.stops.map((s) => s.name).join(" ")}`.toLowerCase().includes(q)
  );
  const checklist = loadChecklist().filter((c) =>
    `${c.name} ${c.nameEn} ${c.areaTag} ${c.summary} ${c.bestSeason} ${c.bestTimeOfDay}`.toLowerCase().includes(q)
  );
  const deals = loadDeals()
    .map(localizeDealItem)
    .filter((d) => `${d.title} ${d.titleEn ?? ""} ${d.badge} ${d.summary}`.toLowerCase().includes(q));

  res.json({ places, events: allEvents, openings, history, routes, checklist, deals });
});

// 夫婦共有状態 API
apiRouter.get("/state", (_req, res) => {
  res.json({ state: loadCoupleState() });
});

const savedBodySchema = z.object({
  targetId: z.string().min(1),
  targetType: z.enum(["place", "event"]),
  savedBy: z.enum(["husband", "wife"]),
  plannedDate: z.string().optional(),
  priority: z.enum(["high", "medium", "low"]).default("medium")
});

apiRouter.put("/state/saved", (req, res) => {
  const parsed = savedBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "入力値が不正です" });
    return;
  }
  const state = loadCoupleState();
  const item = parsed.data;
  const idx = state.saved.findIndex((s) => s.targetId === item.targetId && s.targetType === item.targetType);
  const nextEntry = {
    ...item,
    savedAt: idx >= 0 ? state.saved[idx].savedAt : new Date().toISOString()
  };
  if (idx >= 0) {
    state.saved[idx] = nextEntry;
  } else {
    state.saved.unshift(nextEntry);
  }
  res.json({ state: saveCoupleState(state) });
});

apiRouter.delete("/state/saved/:targetType/:targetId", (req, res) => {
  const { targetType, targetId } = req.params;
  const state = loadCoupleState();
  state.saved = state.saved.filter((s) => !(s.targetType === targetType && s.targetId === targetId));
  res.json({ state: saveCoupleState(state) });
});

const visitedSchema = z.object({
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  memo: z.string().max(400),
  updatedBy: z.enum(["husband", "wife"])
});

apiRouter.put("/state/visited/:placeId", (req, res) => {
  const parsed = visitedSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "入力値が不正です" });
    return;
  }
  const state = loadCoupleState();
  state.visited[req.params.placeId] = {
    placeId: req.params.placeId,
    rating: parsed.data.rating,
    memo: parsed.data.memo,
    updatedBy: parsed.data.updatedBy,
    updatedAt: new Date().toISOString()
  };
  res.json({ state: saveCoupleState(state) });
});

apiRouter.delete("/state/visited/:placeId", (req, res) => {
  const state = loadCoupleState();
  delete state.visited[req.params.placeId];
  res.json({ state: saveCoupleState(state) });
});

const checklistEntrySchema = z.object({
  status: z.enum(["conquered", "want"]),
  visitedDate: z.string().max(20).optional(),
  memo: z.string().max(400).optional(),
  updatedBy: z.enum(["husband", "wife"])
});

apiRouter.put("/state/checklist/:spotId", (req, res) => {
  const parsed = checklistEntrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "攻略情報の入力値が不正です" });
    return;
  }
  const state = loadCoupleState();
  state.checklist = { ...(state.checklist ?? {}) };
  state.checklist[req.params.spotId] = {
    spotId: req.params.spotId,
    status: parsed.data.status,
    visitedDate: parsed.data.visitedDate,
    memo: parsed.data.memo,
    updatedBy: parsed.data.updatedBy,
    updatedAt: new Date().toISOString()
  };
  res.json({ state: saveCoupleState(state) });
});

apiRouter.delete("/state/checklist/:spotId", (req, res) => {
  const state = loadCoupleState();
  if (state.checklist) {
    delete state.checklist[req.params.spotId];
  }
  res.json({ state: saveCoupleState(state) });
});

const settingsSchema = z.object({
  defaultAnchor: z.enum(["home", "office"]).optional(),
  notifications: z
    .object({
      safetyAndTransport: z.boolean().optional(),
      fridayHighlight: z.boolean().optional(),
      newOpenings: z.boolean().optional()
    })
    .optional()
});

apiRouter.patch("/state/settings", (req, res) => {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "設定値が不正です" });
    return;
  }
  const state = loadCoupleState();
  if (parsed.data.defaultAnchor) state.defaultAnchor = parsed.data.defaultAnchor;
  if (parsed.data.notifications) {
    state.notifications = {
      ...state.notifications,
      ...parsed.data.notifications
    };
  }
  res.json({ state: saveCoupleState(state) });
});

// バックアップ JSON エクスポート（第15章: 静的データと保存リストのエクスポート、秘密座標は非含有）
apiRouter.get("/export", (_req, res) => {
  const payload = {
    exportedAt: new Date().toISOString(),
    areaLabels: GENERAL_AREA_LABELS,
    coupleState: loadCoupleState(),
    places: loadPlaces(),
    routes: loadRoutes(),
    history: loadHistory(),
    checklist: loadChecklist(),
    deals: loadDeals()
  };
  res.setHeader("Content-Disposition", 'attachment; filename="gokinjo-portal-backup.json"');
  res.json(payload);
});

// Push API
apiRouter.get("/push/config", (_req, res) => {
  const { publicKey, enabled } = ensureVapidConfigured();
  res.json({ enabled, publicKey });
});

apiRouter.post("/push/subscribe", (req, res) => {
  const sub = req.body?.subscription;
  if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
    res.status(400).json({ error: "Push購読情報が不正です" });
    return;
  }
  saveSubscription(sub);
  res.json({ ok: true });
});

apiRouter.post("/push/unsubscribe", (req, res) => {
  const endpoint = req.body?.endpoint;
  if (typeof endpoint === "string") removeSubscription(endpoint);
  res.json({ ok: true });
});

apiRouter.post("/push/test", async (_req, res) => {
  const sent = await sendTestNotification(
    "ご近所ポータル — 通知テスト",
    "安全・交通や金曜の週末ハイライトはこのように届きます。",
    "/safety"
  );
  res.json({ ok: true, sent });
});

// 手動更新（第6章 モジュールK）
apiRouter.post("/admin/refresh", async (_req, res) => {
  try {
    const summary = await runDailyPipeline(new Date());
    await getWeatherData(true);
    res.json({ ok: true, summary });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});
