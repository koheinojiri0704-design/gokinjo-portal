import fs from "node:fs";
import path from "node:path";
import type {
  AlertItem,
  CommuteLineStatus,
  DealItem,
  EventItem,
  OpeningItem,
  PipelineMeta,
  SourceRunStatus
} from "../lib/types.ts";
import { mergeAndDedupeAlerts, mergeAndDedupeEvents } from "../lib/dedupe.ts";
import { loadServerAnchorCoords } from "./compute-walk-times.ts";
import { fetchTflData } from "./fetch-tfl.ts";
import { fetchPoliceNews } from "./fetch-police-news.ts";
import { fetchBarbicanEvents } from "./fetch-barbican.ts";
import { fetchLondonMuseumEvents } from "./fetch-london-museum.ts";
import { fetchLeadenhallEvents } from "./fetch-leadenhall.ts";
import { fetchAreaCEvents } from "./fetch-area-c.ts";
import { fetchOpenings } from "./fetch-openings.ts";
import { fetchDeals } from "./fetch-deals.ts";

const GEN_DIR = path.resolve(process.cwd(), "data/generated");

function readJsonSafe<T>(fileName: string, fallback: T): T {
  const filePath = path.join(GEN_DIR, fileName);
  if (!fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(fileName: string, data: unknown): void {
  fs.mkdirSync(GEN_DIR, { recursive: true });
  const target = path.join(GEN_DIR, fileName);
  const tmp = `${target}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n", "utf-8");
  fs.renameSync(tmp, target);
}

export interface DailyJobSummary {
  meta: PipelineMeta;
  alertsCount: number;
  eventsCount: number;
  openingsCount: number;
  dealsCount: number;
}

export async function runDailyPipeline(now: Date = new Date()): Promise<DailyJobSummary> {
  const attemptAt = now.toISOString();
  const anchors = loadServerAnchorCoords();

  const prevAlerts = readJsonSafe<AlertItem[]>("alerts.json", []);
  const prevCommute = readJsonSafe<CommuteLineStatus[]>("commute.json", []);
  const prevEvents = readJsonSafe<EventItem[]>("events.json", []);
  const prevOpenings = readJsonSafe<OpeningItem[]>("openings.json", []);
  const prevDeals = readJsonSafe<DealItem[]>("deals.json", []);
  const prevMeta = readJsonSafe<PipelineMeta | null>("pipeline-meta.json", null);
  const prevSourceMap = new Map((prevMeta?.sources ?? []).map((s) => [s.id, s]));

  const sourceStatuses: SourceRunStatus[] = [];
  const incomingAlerts: AlertItem[] = [];
  const incomingEvents: EventItem[] = [];
  let commuteLines = prevCommute;
  let nextOpenings = prevOpenings;
  let nextDeals = prevDeals;

  // 1. TfL
  try {
    const tfl = await fetchTflData(now);
    commuteLines = tfl.commuteLines;
    incomingAlerts.push(...tfl.alerts);
    sourceStatuses.push({
      id: "tfl",
      name: "TfL 運行状況・道路規制",
      ok: true,
      itemCount: tfl.alerts.length + tfl.commuteLines.length,
      lastSuccessAt: attemptAt,
      lastAttemptAt: attemptAt
    });
  } catch (e) {
    sourceStatuses.push({
      id: "tfl",
      name: "TfL 運行状況・道路規制",
      ok: false,
      itemCount: 0,
      lastSuccessAt: prevSourceMap.get("tfl")?.lastSuccessAt,
      lastAttemptAt: attemptAt,
      error: (e as Error).message
    });
  }

  // 2. Police News
  try {
    const pol = await fetchPoliceNews(now);
    incomingAlerts.push(...pol.alerts);
    const liveNote = pol.liveSourcesChecked.filter((c) => !c.ok).map((c) => `${c.name}: ${c.error}`).join("; ");
    sourceStatuses.push({
      id: "police-news",
      name: "City of London / Met Police",
      ok: pol.alerts.length > 0,
      itemCount: pol.alerts.length,
      lastSuccessAt: attemptAt,
      lastAttemptAt: attemptAt,
      error: liveNote || undefined
    });
  } catch (e) {
    sourceStatuses.push({
      id: "police-news",
      name: "City of London / Met Police",
      ok: false,
      itemCount: 0,
      lastSuccessAt: prevSourceMap.get("police-news")?.lastSuccessAt,
      lastAttemptAt: attemptAt,
      error: (e as Error).message
    });
  }

  // 3. Barbican Centre
  try {
    const barbican = await fetchBarbicanEvents(anchors, now);
    incomingEvents.push(...barbican);
    sourceStatuses.push({
      id: "barbican",
      name: "Barbican Centre",
      ok: barbican.length > 0,
      itemCount: barbican.length,
      lastSuccessAt: barbican.length > 0 ? attemptAt : prevSourceMap.get("barbican")?.lastSuccessAt,
      lastAttemptAt: attemptAt
    });
  } catch (e) {
    sourceStatuses.push({
      id: "barbican",
      name: "Barbican Centre",
      ok: false,
      itemCount: 0,
      lastSuccessAt: prevSourceMap.get("barbican")?.lastSuccessAt,
      lastAttemptAt: attemptAt,
      error: (e as Error).message
    });
  }

  // 4. London Museum
  try {
    const lm = await fetchLondonMuseumEvents(anchors, now);
    incomingEvents.push(...lm);
    sourceStatuses.push({
      id: "london-museum",
      name: "London Museum (Smithfield)",
      ok: lm.length > 0,
      itemCount: lm.length,
      lastSuccessAt: lm.length > 0 ? attemptAt : prevSourceMap.get("london-museum")?.lastSuccessAt,
      lastAttemptAt: attemptAt
    });
  } catch (e) {
    sourceStatuses.push({
      id: "london-museum",
      name: "London Museum (Smithfield)",
      ok: false,
      itemCount: 0,
      lastSuccessAt: prevSourceMap.get("london-museum")?.lastSuccessAt,
      lastAttemptAt: attemptAt,
      error: (e as Error).message
    });
  }

  // 5. Leadenhall Market
  try {
    const lead = await fetchLeadenhallEvents(anchors, now);
    incomingEvents.push(...lead);
    sourceStatuses.push({
      id: "leadenhall",
      name: "Leadenhall Market",
      ok: lead.length > 0,
      itemCount: lead.length,
      lastSuccessAt: lead.length > 0 ? attemptAt : prevSourceMap.get("leadenhall")?.lastSuccessAt,
      lastAttemptAt: attemptAt
    });
  } catch (e) {
    sourceStatuses.push({
      id: "leadenhall",
      name: "Leadenhall Market",
      ok: false,
      itemCount: 0,
      lastSuccessAt: prevSourceMap.get("leadenhall")?.lastSuccessAt,
      lastAttemptAt: attemptAt,
      error: (e as Error).message
    });
  }

  // 6. Area C Must-See Events
  try {
    const areaC = await fetchAreaCEvents(anchors);
    incomingEvents.push(...areaC);
    sourceStatuses.push({
      id: "area-c",
      name: "ロンドン必見イベント（公式確認済み）",
      ok: true,
      itemCount: areaC.length,
      lastSuccessAt: attemptAt,
      lastAttemptAt: attemptAt
    });
  } catch (e) {
    sourceStatuses.push({
      id: "area-c",
      name: "ロンドン必見イベント（公式確認済み）",
      ok: false,
      itemCount: 0,
      lastSuccessAt: prevSourceMap.get("area-c")?.lastSuccessAt,
      lastAttemptAt: attemptAt,
      error: (e as Error).message
    });
  }

  // 7. Openings
  try {
    const openRes = await fetchOpenings(anchors, now);
    nextOpenings = openRes.activeNewOpenings;
    sourceStatuses.push({
      id: "openings",
      name: "新店・閉店情報",
      ok: true,
      itemCount: nextOpenings.length,
      lastSuccessAt: attemptAt,
      lastAttemptAt: attemptAt
    });
  } catch (e) {
    sourceStatuses.push({
      id: "openings",
      name: "新店・閉店情報",
      ok: false,
      itemCount: 0,
      lastSuccessAt: prevSourceMap.get("openings")?.lastSuccessAt,
      lastAttemptAt: attemptAt,
      error: (e as Error).message
    });
  }

  // 8. UK Travel Deals & London Insider Feeds
  try {
    const dealsRes = await fetchDeals(now);
    nextDeals = dealsRes.deals;
    sourceStatuses.push({
      id: "deals",
      name: "電車・飛行機セール＆ロンドン耳より速報",
      ok: dealsRes.deals.length > 0,
      itemCount: dealsRes.deals.length,
      lastSuccessAt: attemptAt,
      lastAttemptAt: attemptAt,
      error: dealsRes.feedErrors.length > 0 ? dealsRes.feedErrors.join("; ") : undefined
    });
  } catch (e) {
    sourceStatuses.push({
      id: "deals",
      name: "電車・飛行機セール＆ロンドン耳より速報",
      ok: false,
      itemCount: 0,
      lastSuccessAt: prevSourceMap.get("deals")?.lastSuccessAt,
      lastAttemptAt: attemptAt,
      error: (e as Error).message
    });
  }

  const mergedAlerts = mergeAndDedupeAlerts(prevAlerts, incomingAlerts, now);
  const eventMerge = mergeAndDedupeEvents(prevEvents, incomingEvents, now);

  const prevArchive = readJsonSafe<EventItem[]>("events-archive.json", []);
  const expiredFromPrev = prevEvents.filter((e) => !eventMerge.items.some((a) => a.id === e.id));
  const archiveMap = new Map<string, EventItem>();
  for (const item of [...prevArchive, ...expiredFromPrev]) {
    archiveMap.set(item.id, item);
  }
  const nextArchive = Array.from(archiveMap.values()).slice(-120);

  const anySuccess = sourceStatuses.some((s) => s.ok);
  const meta: PipelineMeta = {
    lastRunAt: attemptAt,
    lastSuccessfulRunAt: anySuccess ? attemptAt : prevMeta?.lastSuccessfulRunAt,
    sources: sourceStatuses,
    newEventsCount: eventMerge.addedCount,
    updatedEventsCount: eventMerge.updatedCount,
    removedExpiredCount: eventMerge.removedExpiredCount
  };

  writeJsonAtomic("alerts.json", mergedAlerts);
  writeJsonAtomic("commute.json", commuteLines);
  writeJsonAtomic("events.json", eventMerge.items);
  writeJsonAtomic("events-archive.json", nextArchive);
  writeJsonAtomic("openings.json", nextOpenings);
  writeJsonAtomic("deals.json", nextDeals);
  writeJsonAtomic("pipeline-meta.json", meta);

  return {
    meta,
    alertsCount: mergedAlerts.length,
    eventsCount: eventMerge.items.length,
    openingsCount: nextOpenings.length,
    dealsCount: nextDeals.length
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runDailyPipeline()
    .then((summary) => {
      console.log("Daily pipeline completed:");
      console.log(
        `  Alerts: ${summary.alertsCount}, Events: ${summary.eventsCount}, Openings: ${summary.openingsCount}, Deals: ${summary.dealsCount}`
      );
      console.log(`  Added: ${summary.meta.newEventsCount}, Updated: ${summary.meta.updatedEventsCount}, Expired removed: ${summary.meta.removedExpiredCount}`);
      for (const s of summary.meta.sources) {
        console.log(`  - [${s.ok ? "OK" : "FAIL"}] ${s.name}: ${s.itemCount} items${s.error ? ` (${s.error})` : ""}`);
      }
    })
    .catch((err) => {
      console.error("Pipeline fatal error:", err);
      process.exit(1);
    });
}
