import { describe, expect, it } from "vitest";
import type { AlertItem, EventItem, NotificationSettings, OpeningItem } from "../lib/types.ts";
import { buildPendingNotifications } from "../lib/notifications.ts";

describe("Quiet notification rules", () => {
  const defaultSettings: NotificationSettings = {
    safetyAndTransport: true,
    fridayHighlight: true,
    newOpenings: false
  };

  const highAlert: AlertItem = {
    id: "strike-1",
    kind: "transport",
    severity: "high",
    title: "Circle line 運休",
    body: "ストライキのため本日は終日運休です。",
    validFrom: "2026-12-17T07:00:00Z",
    validUntil: "2026-12-18T23:59:00Z",
    sources: [{ name: "TfL", url: "https://tfl.gov.uk/", fetchedAt: "2026-12-17T07:00:00Z" }],
    updatedAt: "2026-12-17T07:00:00Z"
  };

  const medAlert: AlertItem = {
    ...highAlert,
    id: "minor-1",
    severity: "medium",
    title: "一部遅延"
  };

  const weekendEvents: EventItem[] = [1, 2, 3, 4].map((i) => ({
    id: `we-${i}`,
    title: `Weekend Event ${i}`,
    venue: "Barbican Centre",
    area: "home",
    category: "公演",
    startsAt: "2026-12-12T14:00:00Z",
    endsAt: "2026-12-12T17:00:00Z",
    walkTimes: [],
    sources: [{ name: "Barbican", url: "https://www.barbican.org.uk/", fetchedAt: "2026-12-11T08:00:00Z" }],
    updatedAt: "2026-12-11T08:00:00Z"
  }));

  const opening: OpeningItem = {
    id: "op-1",
    placeName: "New Café",
    category: "カフェ",
    area: "home",
    openedOn: "2026-12-01",
    isUpcoming: false,
    walkTimes: [],
    sources: [{ name: "Official", url: "https://example.org/", fetchedAt: "2026-12-11T08:00:00Z" }],
    updatedAt: "2026-12-11T08:00:00Z"
  };

  it("suppresses all notifications during London quiet hours (22:00-07:00)", () => {
    const nightResult = buildPendingNotifications({
      alerts: [highAlert],
      events: weekendEvents,
      openings: [opening],
      settings: { safetyAndTransport: true, fridayHighlight: true, newOpenings: true },
      sentKeys: new Set(),
      now: new Date("2026-12-11T22:15:00Z")
    });
    expect(nightResult).toHaveLength(0);
  });

  it("sends only high alerts, max 3 Friday highlights, respects default-off openings, and dedupes sent IDs", () => {
    const fridayMorning = new Date("2026-12-11T08:30:00Z"); // Friday GMT
    const sent = new Set<string>();

    const first = buildPendingNotifications({
      alerts: [highAlert, medAlert],
      events: weekendEvents,
      openings: [opening],
      settings: defaultSettings,
      sentKeys: sent,
      now: fridayMorning
    });

    expect(first).toHaveLength(2);
    expect(first.some((n) => n.kind === "safety_transport" && n.dedupeKey.includes("strike-1"))).toBe(true);
    expect(first.some((n) => n.kind === "new_opening")).toBe(false);

    const fri = first.find((n) => n.kind === "friday_highlight")!;
    expect(fri.title).toContain("3件");
    expect(fri.body).not.toContain("Weekend Event 4");

    // Mark sent and verify zero repeat notifications
    first.forEach((n) => sent.add(n.dedupeKey));
    const second = buildPendingNotifications({
      alerts: [highAlert, medAlert],
      events: weekendEvents,
      openings: [opening],
      settings: defaultSettings,
      sentKeys: sent,
      now: fridayMorning
    });
    expect(second).toHaveLength(0);
  });
});
