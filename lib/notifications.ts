import type { AlertItem, EventItem, NotificationSettings, OpeningItem } from "./types.ts";
import { getEventHorizon, getLondonDateString, isFridayLondon, isQuietHoursLondon } from "./time.ts";

export interface PendingNotification {
  dedupeKey: string;
  kind: "safety_transport" | "friday_highlight" | "new_opening";
  title: string;
  body: string;
  url: string;
  badgeCount?: number;
}

export function buildPendingNotifications(params: {
  alerts: AlertItem[];
  events: EventItem[];
  openings: OpeningItem[];
  settings: NotificationSettings;
  sentKeys: Set<string>;
  now?: Date;
}): PendingNotification[] {
  const now = params.now ?? new Date();
  if (isQuietHoursLondon(now)) {
    return [];
  }

  const todayStr = getLondonDateString(now);
  const out: PendingNotification[] = [];

  // 1. 安全・交通アラート（緊急度「高」のみ、アラート id + validUntil で重複抑制）
  if (params.settings.safetyAndTransport) {
    const highAlerts = params.alerts.filter((a) => a.severity === "high" && !a.resolved);
    for (const alert of highAlerts) {
      const dedupeKey = `alert:${alert.id}:${alert.validUntil.slice(0, 10)}`;
      if (params.sentKeys.has(dedupeKey)) continue;
      out.push({
        dedupeKey,
        kind: "safety_transport",
        title: `【重要】${alert.title}`,
        body: alert.body.slice(0, 110),
        url: `/safety?alert=${encodeURIComponent(alert.id)}`,
        badgeCount: highAlerts.length
      });
    }
  }

  // 2. 金曜の朝の週末ハイライト（最大3件、金曜のみ、1日1回）
  if (params.settings.fridayHighlight && isFridayLondon(now)) {
    const fridayKey = `friday:${todayStr}`;
    if (!params.sentKeys.has(fridayKey)) {
      const weekendEvents = params.events
        .filter((e) => getEventHorizon(e.startsAt, e.endsAt, now) === "weekend")
        .slice(0, 3);
      if (weekendEvents.length > 0) {
        const titles = weekendEvents.map((e) => e.title).join(" / ");
        out.push({
          dedupeKey: fridayKey,
          kind: "friday_highlight",
          title: `今週末のおすすめ ${weekendEvents.length}件`,
          body: titles.slice(0, 120),
          url: "/events?tab=weekend"
        });
      }
    }
  }

  // 3. 新店（既定オフ、設定でオンにした場合のみ）
  if (params.settings.newOpenings) {
    for (const op of params.openings) {
      if (op.isClosed) continue;
      const dedupeKey = `opening:${op.id}`;
      if (params.sentKeys.has(dedupeKey)) continue;
      out.push({
        dedupeKey,
        kind: "new_opening",
        title: `新店情報: ${op.placeName}`,
        body: `${op.category}${op.openedOn ? ` (${op.openedOn.slice(0, 10)})` : ""}`,
        url: "/places?view=openings"
      });
    }
  }

  return out;
}
