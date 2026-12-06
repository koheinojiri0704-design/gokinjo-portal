import type { EventItem } from "../lib/types.ts";
import { computeWalkTimesForTarget, type AnchorCoords } from "./compute-walk-times.ts";

function decodeEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&#039;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function parseMonthDayYear(str: string): Date | null {
  const d = new Date(`${str} 12:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function fetchLondonMuseumEvents(
  anchors: AnchorCoords,
  now: Date = new Date()
): Promise<EventItem[]> {
  const fetchedAt = now.toISOString();
  const res = await fetch("https://www.londonmuseum.org.uk/whats-on/", {
    headers: { "User-Agent": "WagaNiwaLocalPortal/1.0" }
  });
  if (!res.ok) throw new Error(`London Museum HTTP ${res.status}`);
  const html = await res.text();

  const slugs = Array.from(
    new Set(Array.from(html.matchAll(/href="(\/whats-on\/[a-z0-9-]+\/)"/g)).map((m) => m[1]))
  ).slice(0, 14);

  const smithfieldWalk = await computeWalkTimesForTarget(51.5186, -0.1021, anchors, false);
  const events: EventItem[] = [];

  for (const rel of slugs) {
    const url = `https://www.londonmuseum.org.uk${rel}`;
    try {
      const pRes = await fetch(url, { headers: { "User-Agent": "WagaNiwaLocalPortal/1.0" } });
      if (!pRes.ok) continue;
      const pageHtml = await pRes.text();
      const h1 = pageHtml.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
      const title = h1 ? decodeEntities(h1[1].replace(/<[^>]+>/g, "")) : "";
      if (!title) continue;

      const h1Idx = pageHtml.indexOf("<h1");
      const regionHtml = h1Idx >= 0 ? pageHtml.slice(h1Idx, h1Idx + 9000) : pageHtml;
      const text = regionHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
      const isDocklandsOnly = /London Museum Docklands/i.test(text) && !/Smithfield/i.test(text);
      if (isDocklandsOnly) continue; // 自宅徒歩圏のスミスフィールド/シティ周辺催事を優先

      const dateMatches = Array.from(
        text.matchAll(/\b(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+202[67])\b/gi)
      ).map((m) => m[1]);

      const parsed = dateMatches
        .map(parseMonthDayYear)
        .filter((d): d is Date => d !== null)
        .sort((a, b) => a.getTime() - b.getTime());

      if (parsed.length === 0) continue;

      const startDate = new Date(parsed[0]);
      startDate.setUTCHours(10, 0, 0, 0);
      const endDate = new Date(parsed[parsed.length - 1]);
      endDate.setUTCHours(17, 0, 0, 0);

      const isFree = /\bfree\b/i.test(text.slice(0, 12000));
      const slugId = rel.replace(/^\/whats-on\/|\/$/g, "");

      events.push({
        id: `lm-${slugId}`,
        title,
        titleEn: title,
        venue: slugId.includes("roman-fort") ? "London Wall / Smithfield" : "London Museum (Smithfield)",
        area: "home",
        category: slugId.includes("tour") || slugId.includes("walk") ? "その他" : "展示",
        description: "London Museum (Smithfield) 公式プログラム。歴史や地域の見どころを掘り下げる催しです。",
        startsAt: startDate.toISOString(),
        endsAt: endDate.toISOString(),
        ticketNote: isFree ? "無料（公式サイトから事前確認推奨）" : "要チケット（公式サイトで確認）",
        walkTimes: smithfieldWalk,
        officialUrl: url,
        lat: 51.5186,
        lng: -0.1021,
        sources: [
          {
            name: "London Museum 公式イベントページ",
            url,
            fetchedAt
          }
        ],
        updatedAt: fetchedAt
      });
    } catch {
      // 個別ページ失敗時はスキップ
    }
  }

  return events;
}
