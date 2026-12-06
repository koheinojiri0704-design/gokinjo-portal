import type { EventCategory, EventItem } from "../lib/types.ts";
import { computeWalkTimesForTarget, type AnchorCoords } from "./compute-walk-times.ts";

function decodeEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&#039;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function inferBarbicanCategory(title: string, html: string): EventCategory {
  const t = `${title} ${html.slice(0, 8000)}`.toLowerCase();
  if (t.includes("exhibition") || t.includes("art gallery") || t.includes("the curve")) return "展示";
  if (t.includes("conservatory") || t.includes("christmas") || t.includes("festive")) return "季節";
  return "公演";
}

export async function fetchBarbicanEvents(
  anchors: AnchorCoords,
  now: Date = new Date()
): Promise<EventItem[]> {
  const fetchedAt = now.toISOString();
  const listRes = await fetch("https://www.barbican.org.uk/whats-on", {
    headers: { "User-Agent": "WagaNiwaLocalPortal/1.0" }
  });
  if (!listRes.ok) throw new Error(`Barbican listing HTTP ${listRes.status}`);
  const listHtml = await listRes.text();

  const paths = Array.from(
    new Set(Array.from(listHtml.matchAll(/href="(\/whats-on\/202[67]\/event\/[^"]+)"/g)).map((m) => m[1]))
  ).slice(0, 12);

  const barbicanWalk = await computeWalkTimesForTarget(51.5200, -0.0938, anchors, false);
  const events: EventItem[] = [];

  for (const relPath of paths) {
    const url = `https://www.barbican.org.uk${relPath}`;
    try {
      const res = await fetch(url, { headers: { "User-Agent": "WagaNiwaLocalPortal/1.0" } });
      if (!res.ok) continue;
      const html = await res.text();

      const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
      const rawTitle = h1Match ? decodeEntities(h1Match[1].replace(/<[^>]+>/g, "")) : "";
      if (!rawTitle) continue;

      const timeMatches = Array.from(html.matchAll(/<time[^>]*datetime="([^"]+)"/g)).map((m) => m[1]);
      if (timeMatches.length === 0) continue;

      const parsedTimes = timeMatches
        .map((s) => new Date(s))
        .filter((d) => !Number.isNaN(d.getTime()))
        .sort((a, b) => a.getTime() - b.getTime());
      if (parsedTimes.length === 0) continue;

      const startsAt = parsedTimes[0].toISOString();
      let endsAt = parsedTimes[parsedTimes.length - 1].toISOString();
      if (endsAt === startsAt) {
        endsAt = new Date(parsedTimes[0].getTime() + 2 * 3600 * 1000).toISOString();
      }

      const metaDesc = html.match(/<meta\s+name="description"\s+content="([^"]+)"/i);
      const desc = metaDesc ? decodeEntities(metaDesc[1]).slice(0, 140) : "Barbican Centre 公式プログラム。";
      const isFree = /\bfree\b/i.test(html.slice(0, 18000));
      const slug = relPath.split("/").pop() ?? "event";

      events.push({
        id: `barbican-${slug}`,
        title: rawTitle,
        titleEn: rawTitle,
        venue: "Barbican Centre",
        area: "home",
        category: inferBarbicanCategory(rawTitle, html),
        description: desc,
        startsAt,
        endsAt,
        ticketNote: isFree ? "無料（予約が必要な場合あり）" : "要チケット（公式サイトで確認）",
        walkTimes: barbicanWalk,
        officialUrl: url,
        lat: 51.5200,
        lng: -0.0938,
        sources: [
          {
            name: "Barbican Centre 公式イベントページ",
            url,
            fetchedAt
          }
        ],
        updatedAt: fetchedAt
      });
    } catch {
      // 個別イベント取得失敗はスキップして続行
    }
  }

  return events;
}
