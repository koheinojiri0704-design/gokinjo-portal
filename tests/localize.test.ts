import { describe, expect, it } from "vitest";
import { cleanRawText, localizeAlert, localizeDealItem, localizeEvent, localizeTflReasonJa } from "../lib/localize.ts";
import type { AlertItem, DealItem, EventItem } from "../lib/types.ts";

describe("Japanese localization and raw text sanitization", () => {
  it("strips WordPress Divi shortcodes and HTML entities completely", () => {
    const raw =
      '[et_pb_section fb_built=&#8221;1&#8243; admin_label=&#8221;section&#8221;] Enjoy Leadenhall&rsquo;s Festive Mulled Sangria &amp; Choirs [/et_pb_section]';
    const cleaned = cleanRawText(raw);
    expect(cleaned).not.toContain("[et_pb_");
    expect(cleaned).not.toContain("&#8221;");
    expect(cleaned).toBe("Enjoy Leadenhall’s Festive Mulled Sangria & Choirs");
  });

  it("localizes Barbican, Leadenhall, and London Museum events into appealing Japanese", () => {
    const sample: EventItem = {
      id: "leadenhall-la-vina-wunderkammer-takeover",
      title: "La Viña Mulled Sangria at Wunderkammer",
      venue: "Leadenhall Market",
      area: "office",
      category: "季節",
      description: "[et_pb_section fb_built=&#8221;1&#8243;] Warm mulled sangria takeover",
      startsAt: "2026-11-22T17:00:00Z",
      endsAt: "2026-12-31T21:00:00Z",
      walkTimes: [],
      sources: [],
      updatedAt: "2026-12-06T09:00:00Z"
    };
    const localized = localizeEvent(sample);
    expect(localized.title).toContain("ホットサングリア");
    expect(localized.description).not.toContain("[et_pb_");
    expect(localized.description).toMatch(/[\u3040-\u30ff\u4e00-\u9faf]/);
  });

  it("localizes TfL road closures and strike/delay reasons cleanly without truncated ALL-CAPS English", () => {
    const road: AlertItem = {
      id: "tfl-road-TIMS-236361",
      kind: "road",
      severity: "medium",
      title: "道路規制: [A102] BLACKWALL TUNNEL (E14 ,SE10 ) (Greenwich,Tower Hamlet",
      body: "[A102] Blackwall Tunnel (Southbound) road closed due to works.",
      validFrom: "2026-12-06T00:00:00Z",
      validUntil: "2026-12-07T00:00:00Z",
      sources: [],
      updatedAt: "2026-12-06T00:00:00Z"
    };
    const out = localizeAlert(road);
    expect(out.title).toContain("Blackwall Tunnel");
    expect(out.title).not.toContain("(Greenwich,Tower Hamlet");
    expect(out.body).toContain("通行止め・規制");

    const delayJa = localizeTflReasonJa("Circle", "一部遅延", "Circle Line: Minor delays due to train cancellations.");
    expect(delayJa).toContain("遅れが出ています");
  });

  it("localizes raw English RSS deal items into clean Japanese without HTML tags or raw paragraphs", () => {
    const rawDeal: DealItem = {
      id: "rss-ba-sale-test",
      category: "flight",
      title: "British Airways launches 20% Avios discount on European flights",
      badge: "航空セール",
      summary: "<p>Save up to 20% on British Airways &amp; Eurostar connections this winter. Book before Sunday.</p>",
      officialUrl: "https://www.headforpoints.com/sample/",
      isLiveFeed: true,
      publishedAt: "2026-12-06T07:00:00Z",
      sources: [
        {
          name: "Head for Points",
          url: "https://www.headforpoints.com/sample/",
          fetchedAt: "2026-12-06T08:00:00Z"
        }
      ]
    };
    const localized = localizeDealItem(rawDeal);
    expect(localized.title).toMatch(/[\u3040-\u30ff\u4e00-\u9faf]/);
    expect(localized.summary).toMatch(/[\u3040-\u30ff\u4e00-\u9faf]/);
    expect(localized.summary).not.toContain("<p>");
    expect(localized.summary).not.toContain("&amp;");
    expect(localized.summary).not.toContain("Save up to 20% on British Airways");
  });
});
