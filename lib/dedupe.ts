import type { AlertItem, EventItem, OpeningItem } from "./types.ts";
import { diffDaysLondon, getLondonDateString, isEventEnded } from "./time.ts";

export function normalizeEventKeyPart(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[’'‘`"]/g, "")
    .replace(/[\s\-_:：・,，.。!！?？/()（）[\]【】]+/g, "")
    .trim();
}

export function getEventDedupeKey(ev: Pick<EventItem, "title" | "titleEn" | "venue" | "startsAt">): string {
  const day = getLondonDateString(ev.startsAt);
  const baseTitle = ev.titleEn || ev.title;
  return `${normalizeEventKeyPart(baseTitle)}::${normalizeEventKeyPart(ev.venue)}::${day}`;
}

export interface DedupeResult<T> {
  items: T[];
  addedCount: number;
  updatedCount: number;
  removedExpiredCount: number;
}

/**
 * ID一致 または タイトル正規化 + 会場 + 開始日で重複を排除し、変更検知（日時変更・中止・チケット更新・表記更新）を既存レコード更新として扱う。
 * 終了したイベントは自動で外す。
 */
export function mergeAndDedupeEvents(
  existing: EventItem[],
  incoming: EventItem[],
  now: Date | string = new Date()
): DedupeResult<EventItem> {
  const byKey = new Map<string, EventItem>();
  const keyById = new Map<string, string>();
  let removedExpiredCount = 0;
  let addedCount = 0;
  let updatedCount = 0;

  for (const item of existing) {
    if (isEventEnded(item.endsAt, now)) {
      removedExpiredCount++;
      continue;
    }
    const key = getEventDedupeKey(item);
    byKey.set(key, item);
    keyById.set(item.id, key);
  }

  for (const inc of incoming) {
    if (isEventEnded(inc.endsAt, now)) {
      removedExpiredCount++;
      continue;
    }
    const normalizedKey = getEventDedupeKey(inc);
    const existingKey = keyById.get(inc.id) ?? normalizedKey;
    const prev = byKey.get(existingKey);
    if (!prev) {
      byKey.set(normalizedKey, inc);
      keyById.set(inc.id, normalizedKey);
      addedCount++;
    } else {
      const changed =
        prev.title !== inc.title ||
        prev.venue !== inc.venue ||
        prev.endsAt !== inc.endsAt ||
        prev.startsAt !== inc.startsAt ||
        prev.ticketNote !== inc.ticketNote ||
        prev.description !== inc.description ||
        prev.officialUrl !== inc.officialUrl;
      if (changed) updatedCount++;
      // 既存IDを保ちつつ最新情報へ更新
      byKey.delete(existingKey);
      byKey.set(normalizedKey, {
        ...prev,
        ...inc,
        id: prev.id,
        walkTimes: inc.walkTimes.length > 0 ? inc.walkTimes : prev.walkTimes
      });
      keyById.set(prev.id, normalizedKey);
    }
  }

  const items = Array.from(byKey.values()).sort(
    (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
  );
  return { items, addedCount, updatedCount, removedExpiredCount };
}

/**
 * 期限切れのアラートを外す。ただし isOngoing: true の継続案件は resolved: true が確認されるまで保持する。
 */
export function mergeAndDedupeAlerts(
  existing: AlertItem[],
  incoming: AlertItem[],
  now: Date | string = new Date()
): AlertItem[] {
  const currentMs = (typeof now === "string" ? new Date(now) : now).getTime();
  const byKey = new Map<string, AlertItem>();

  const isExpiredAlert = (a: AlertItem): boolean => {
    if (a.isOngoing) {
      return a.resolved === true;
    }
    const until = new Date(a.validUntil).getTime();
    return !Number.isNaN(until) && until < currentMs;
  };

  for (const a of existing) {
    if (!isExpiredAlert(a)) {
      const key = `${a.kind}::${normalizeEventKeyPart(a.title)}`;
      byKey.set(key, a);
    }
  }

  for (const inc of incoming) {
    if (isExpiredAlert(inc)) {
      const key = `${inc.kind}::${normalizeEventKeyPart(inc.title)}`;
      byKey.delete(key);
      continue;
    }
    const key = `${inc.kind}::${normalizeEventKeyPart(inc.title)}`;
    const prev = byKey.get(key);
    byKey.set(key, prev ? { ...prev, ...inc, id: prev.id } : inc);
  }

  const severityOrder: Record<AlertItem["severity"], number> = { high: 0, medium: 1, low: 2 };
  return Array.from(byKey.values()).sort((a, b) => {
    const s = severityOrder[a.severity] - severityOrder[b.severity];
    if (s !== 0) return s;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

/**
 * 開店から90日を過ぎた新店は「新店」一覧から外し、通常スポットへ移す対象として返す
 */
export function partitionOpeningsBy90Days(
  openings: OpeningItem[],
  now: Date | string = new Date()
): { activeNewOpenings: OpeningItem[]; promotedToPlaces: OpeningItem[] } {
  const todayStr = getLondonDateString(now);
  const activeNewOpenings: OpeningItem[] = [];
  const promotedToPlaces: OpeningItem[] = [];

  for (const item of openings) {
    if (item.isClosed) continue;
    if (item.isUpcoming || !item.openedOn) {
      activeNewOpenings.push(item);
      continue;
    }
    const openedDateStr = item.openedOn.slice(0, 10);
    const daysSinceOpen = diffDaysLondon(openedDateStr, todayStr);
    if (daysSinceOpen > 90) {
      promotedToPlaces.push(item);
    } else {
      activeNewOpenings.push(item);
    }
  }

  activeNewOpenings.sort((a, b) => {
    if (a.isUpcoming !== b.isUpcoming) return a.isUpcoming ? 1 : -1;
    return (b.openedOn ?? "").localeCompare(a.openedOn ?? "");
  });

  return { activeNewOpenings, promotedToPlaces };
}
