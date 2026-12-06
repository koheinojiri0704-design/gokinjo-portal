import { describe, expect, it } from "vitest";
import type { AlertItem, EventItem, OpeningItem } from "../lib/types.ts";
import { mergeAndDedupeAlerts, mergeAndDedupeEvents, partitionOpeningsBy90Days } from "../lib/dedupe.ts";

describe("Deduplication, update detection, expired removal, and 90-day opening rule", () => {
  const sampleEvent = (overrides: Partial<EventItem> = {}): EventItem => ({
    id: "ev-1",
    title: "Conservatory Sunday Open",
    venue: "Barbican Centre",
    area: "home",
    category: "季節",
    startsAt: "2026-12-13T12:00:00Z",
    endsAt: "2026-12-13T17:00:00Z",
    ticketNote: "無料",
    walkTimes: [{ anchor: "home", minutes: 4, distanceBand: "under500m" }],
    sources: [{ name: "Barbican", url: "https://www.barbican.org.uk/", fetchedAt: "2026-12-06T09:00:00Z" }],
    updatedAt: "2026-12-06T09:00:00Z",
    ...overrides
  });

  it("does not duplicate identical events ingested twice even with punctuation differences", () => {
    const first = [sampleEvent()];
    const second = [
      sampleEvent({
        id: "ev-duplicate-id",
        title: "  conservatory sunday open! "
      })
    ];
    const res = mergeAndDedupeEvents(first, second, new Date("2026-12-06T10:00:00Z"));
    expect(res.items).toHaveLength(1);
    expect(res.addedCount).toBe(0);
    expect(res.items[0].id).toBe("ev-1");
  });

  it("updates existing event when schedule or ticket note changes", () => {
    const first = [sampleEvent()];
    const updated = [sampleEvent({ id: "ev-new-id", ticketNote: "完売" })];
    const res = mergeAndDedupeEvents(first, updated, new Date("2026-12-06T10:00:00Z"));
    expect(res.items).toHaveLength(1);
    expect(res.updatedCount).toBe(1);
    expect(res.items[0].id).toBe("ev-1");
    expect(res.items[0].ticketNote).toBe("完売");
  });

  it("automatically excludes expired events", () => {
    const past = sampleEvent({
      id: "ev-past",
      startsAt: "2026-12-05T10:00:00Z",
      endsAt: "2026-12-05T17:00:00Z"
    });
    const res = mergeAndDedupeEvents([past], [], new Date("2026-12-06T09:00:00Z"));
    expect(res.items).toHaveLength(0);
    expect(res.removedExpiredCount).toBe(1);
  });

  it("retains ongoing safety alerts until explicitly resolved", () => {
    const ongoing: AlertItem = {
      id: "missing-1",
      kind: "safety",
      severity: "medium",
      title: "行方不明者に関する情報提供のお願い",
      body: "警察の確認中案件です。",
      validFrom: "2026-11-20T09:00:00Z",
      validUntil: "2026-11-25T09:00:00Z", // 期限日を過ぎても ongoing なら残す
      isOngoing: true,
      resolved: false,
      sources: [{ name: "Met Police", url: "https://news.met.police.uk/", fetchedAt: "2026-12-06T09:00:00Z" }],
      updatedAt: "2026-12-06T09:00:00Z"
    };

    const kept = mergeAndDedupeAlerts([ongoing], [], new Date("2026-12-06T09:00:00Z"));
    expect(kept).toHaveLength(1);

    const resolvedIncoming: AlertItem = { ...ongoing, resolved: true };
    const cleared = mergeAndDedupeAlerts(kept, [resolvedIncoming], new Date("2026-12-06T09:00:00Z"));
    expect(cleared).toHaveLength(0);
  });

  it("moves openings older than 90 days out of new openings list", () => {
    const recent: OpeningItem = {
      id: "op-new",
      placeName: "Recent Bistro",
      category: "レストラン",
      area: "home",
      openedOn: "2026-11-15",
      isUpcoming: false,
      walkTimes: [],
      sources: [{ name: "Official", url: "https://example.org", fetchedAt: "2026-12-06T09:00:00Z" }],
      updatedAt: "2026-12-06T09:00:00Z"
    };
    const old: OpeningItem = {
      ...recent,
      id: "op-old",
      placeName: "Older Cafe",
      openedOn: "2026-08-01"
    };
    const { activeNewOpenings, promotedToPlaces } = partitionOpeningsBy90Days(
      [recent, old],
      new Date("2026-12-06T09:00:00Z")
    );
    expect(activeNewOpenings.map((o) => o.id)).toEqual(["op-new"]);
    expect(promotedToPlaces.map((o) => o.id)).toEqual(["op-old"]);
  });
});
