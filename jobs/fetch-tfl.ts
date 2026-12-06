import type { AlertItem, AnchorId, CommuteLineStatus } from "../lib/types.ts";
import { localizeAlert, localizeTflReasonJa } from "../lib/localize.ts";
import { addDaysToDateString, getLondonDateString } from "../lib/time.ts";

export interface TflFetchResult {
  commuteLines: CommuteLineStatus[];
  alerts: AlertItem[];
  fetchedAt: string;
}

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
  if (lineId === "waterloo-city" && text.includes("monday to friday only")) {
    return "low";
  }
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

function truncateCleanly(text: string, maxLen = 360): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const sub = clean.slice(0, maxLen);
  const lastPeriod = sub.lastIndexOf(".");
  if (lastPeriod >= maxLen * 0.5) return sub.slice(0, lastPeriod + 1);
  const lastSpace = sub.lastIndexOf(" ");
  return (lastSpace > 40 ? sub.slice(0, lastSpace) : sub) + "…";
}

function buildTflHeaders(): Record<string, string> {
  return { "User-Agent": "GokinjoPortal/1.0" };
}

function withTflKey(url: string): string {
  const key = process.env.TFL_APP_KEY?.trim();
  if (!key) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}app_key=${encodeURIComponent(key)}`;
}

export async function fetchTflData(now: Date = new Date()): Promise<TflFetchResult> {
  const fetchedAt = now.toISOString();
  const todayStr = getLondonDateString(now);
  const endWindowStr = addDaysToDateString(todayStr, 14);
  const lineIds = TARGET_LINES.map((l) => l.id).join(",");

  // 1. Live line status
  const statusUrl = withTflKey(`https://api.tfl.gov.uk/Line/${lineIds}/Status?detail=true`);
  const res = await fetch(statusUrl, { headers: buildTflHeaders() });
  if (!res.ok) throw new Error(`TfL Line Status HTTP ${res.status}`);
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

  const lineMetaMap = new Map(TARGET_LINES.map((l) => [l.id, l]));
  const commuteLines: CommuteLineStatus[] = [];
  const alerts: AlertItem[] = [];

  for (const line of lineData) {
    const meta = lineMetaMap.get(line.id);
    if (!meta) continue;
    const primary = line.lineStatuses?.[0];
    const desc = primary?.statusSeverityDescription ?? "Good Service";
    const severityScore = primary?.statusSeverity ?? 10;
    const reason = primary?.reason?.trim() ?? "";
    const isDisrupted = severityScore !== 10;

    commuteLines.push({
      lineId: line.id,
      name: meta.label,
      anchorGroup: meta.anchorGroup,
      severityScore,
      statusLabel: desc,
      statusJa: translateStatusJa(desc),
      reason: reason || undefined,
      isDisrupted,
      officialUrl: "https://tfl.gov.uk/tube-dlr-overground/status",
      fetchedAt
    });

    if (isDisrupted) {
      const vp = primary?.validityPeriods?.[0];
      const validFrom = vp?.fromDate ?? fetchedAt;
      const validUntil = vp?.toDate ?? `${todayStr}T23:59:59Z`;
      const sev = scoreSeverity(line.id, desc, reason);
      alerts.push({
        id: `tfl-live-${line.id}-${todayStr}`,
        kind: "transport",
        severity: sev,
        title: `${meta.label}: ${translateStatusJa(desc)}`,
        body: truncateCleanly(reason || `${meta.label} で ${desc} が発生しています。`),
        validFrom,
        validUntil,
        affectedLines: [meta.label],
        sources: [
          {
            name: "TfL 公式運行状況 API",
            url: "https://tfl.gov.uk/tube-dlr-overground/status",
            fetchedAt
          }
        ],
        updatedAt: fetchedAt
      });
    }
  }

  // 2. Planned disruptions in next 14 days (for relevant home/office lines)
  try {
    const plannedUrl = withTflKey(
      `https://api.tfl.gov.uk/Line/${lineIds}/Status/${todayStr}/to/${endWindowStr}?detail=true`
    );
    const pRes = await fetch(plannedUrl, { headers: buildTflHeaders() });
    if (pRes.ok) {
      const pData = (await pRes.json()) as typeof lineData;
      const strikeGroupMap = new Map<string, { lines: string[]; reason: string; from: string; until: string }>();

      for (const line of pData) {
        const meta = lineMetaMap.get(line.id);
        if (!meta) continue;
        for (const st of line.lineStatuses ?? []) {
          if (st.statusSeverity === 10) continue;
          const desc = st.statusSeverityDescription ?? "";
          const reason = st.reason?.trim() ?? "";
          const lower = `${desc} ${reason}`.toLowerCase();
          if (!lower.includes("closure") && !lower.includes("strike") && !lower.includes("suspended")) {
            continue;
          }
          if (line.id === "waterloo-city" && lower.includes("monday to friday only")) continue;
          const vp = st.validityPeriods?.[0];
          const from = vp?.fromDate ?? `${todayStr}T00:00:00Z`;
          const until = vp?.toDate ?? `${endWindowStr}T23:59:59Z`;
          if (from.slice(0, 10) === todayStr && alerts.some((a) => a.affectedLines?.includes(meta.label))) {
            continue;
          }
          if (lower.includes("strike")) {
            const key = `${from.slice(0, 10)}::${reason.slice(0, 60)}`;
            const entry = strikeGroupMap.get(key) ?? { lines: [], reason, from, until };
            if (!entry.lines.includes(meta.label)) entry.lines.push(meta.label);
            strikeGroupMap.set(key, entry);
          } else {
            alerts.push({
              id: `tfl-planned-${line.id}-${from.slice(0, 10)}`,
              kind: "transport",
              severity: "low",
              title: `【予定】${meta.label}: ${translateStatusJa(desc)}`,
              body: truncateCleanly(reason),
              validFrom: from,
              validUntil: until,
              affectedLines: [meta.label],
              sources: [
                {
                  name: "TfL 計画運休・工事情報",
                  url: "https://tfl.gov.uk/status-updates/major-works-and-events",
                  fetchedAt
                }
              ],
              updatedAt: fetchedAt
            });
          }
          break;
        }
      }

      for (const [key, g] of strikeGroupMap.entries()) {
        const datePart = key.split("::")[0];
        alerts.push({
          id: `tfl-planned-strike-${datePart}`,
          kind: "transport",
          severity: "high",
          title: `【スト予告 ${datePart}】地下鉄ストライキ予定（${g.lines.join("・")}）`,
          body: truncateCleanly(g.reason),
          validFrom: g.from,
          validUntil: g.until,
          affectedLines: g.lines,
          sources: [
            {
              name: "TfL 公式ストライキ・運行予告",
              url: "https://tfl.gov.uk/tube-dlr-overground/status",
              fetchedAt
            }
          ],
          updatedAt: fetchedAt
        });
      }
    }
  } catch {
    // 計画取得失敗時はライブ情報のみで継続
  }

  // 3. TfL Road Disruptions (Blackwall Tunnel & City/EC1-3 areas)
  try {
    const roadUrl = withTflKey("https://api.tfl.gov.uk/Road/All/Disruption");
    const rRes = await fetch(roadUrl, { headers: buildTflHeaders() });
    if (rRes.ok) {
      const roads = (await rRes.json()) as Array<{
        id: string;
        category?: string;
        severity?: string;
        location?: string;
        comments?: string;
        startDateTime?: string;
        endDateTime?: string;
      }>;
      const keywords = ["BLACKWALL", "CITY OF LONDON", "EC1", "EC2", "EC3", "ALDERSGATE", "BISHOPSGATE", "FARRINGDON", "LONDON WALL", "BANK"];
      let addedRoads = 0;
      for (const rd of roads) {
        if (addedRoads >= 3) break;
        const text = `${rd.location ?? ""} ${rd.comments ?? ""}`.toUpperCase();
        if (!keywords.some((k) => text.includes(k))) continue;
        const sev = rd.severity?.toLowerCase().includes("severe") ? "high" : "medium";
        alerts.push({
          id: `tfl-road-${rd.id}`,
          kind: "road",
          severity: sev,
          title: `道路規制: ${(rd.location ?? "City周辺").slice(0, 60)}`,
          body: truncateCleanly(rd.comments ?? "道路工事・規制が実施されています。"),
          validFrom: rd.startDateTime ?? fetchedAt,
          validUntil: rd.endDateTime ?? `${endWindowStr}T23:59:59Z`,
          sources: [
            {
              name: "TfL Road Status",
              url: "https://tfl.gov.uk/traffic/status/",
              fetchedAt
            }
          ],
          updatedAt: fetchedAt
        });
        addedRoads++;
      }
    }
  } catch {
    // 道路規制失敗時は路線情報のみで継続
  }

  const localizedCommute = commuteLines.map((c) => ({
    ...c,
    reason: c.reason ? localizeTflReasonJa(c.name, c.statusJa, c.reason) : undefined
  }));
  const localizedAlerts = alerts.map((a) => localizeAlert(a));

  return { commuteLines: localizedCommute, alerts: localizedAlerts, fetchedAt };
}
