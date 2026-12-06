import type { EventItem } from "../lib/types.ts";
import { computeWalkTimesForTarget, type AnchorCoords } from "./compute-walk-times.ts";

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#8217;/g, "'")
    .replace(/&#8211;/g, "-")
    .replace(/&rsquo;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function fetchLeadenhallEvents(
  anchors: AnchorCoords,
  now: Date = new Date()
): Promise<EventItem[]> {
  const fetchedAt = now.toISOString();
  const res = await fetch("https://leadenhallmarket.co.uk/wp-json/wp/v2/posts?per_page=12", {
    headers: { "User-Agent": "WagaNiwaLocalPortal/1.0" }
  });
  if (!res.ok) throw new Error(`Leadenhall Market WP HTTP ${res.status}`);

  const posts = (await res.json()) as Array<{
    id: number;
    slug: string;
    date: string;
    link: string;
    title: { rendered: string };
    excerpt: { rendered: string };
    content?: { rendered: string };
  }>;

  const walkTimes = await computeWalkTimesForTarget(51.5128, -0.0835, anchors, false);
  const events: EventItem[] = [];

  for (const post of posts) {
    const title = stripHtml(post.title.rendered);
    const bodyText = stripHtml(post.content?.rendered || post.excerpt.rendered);
    const lowerTitle = title.toLowerCase();
    if (lowerTitle.includes("halloween") || lowerTitle.includes("hatstand")) continue;
    const lower = `${title} ${bodyText}`.toLowerCase();

    // 過去月の終わっている単発企画（10月のみ等）を除外し、11月後半〜12月・年末年始の催しを拾う
    const isCurrentSeason =
      lower.includes("christmas") ||
      lower.includes("festive") ||
      lower.includes("wunderkammer") ||
      lower.includes("choir") ||
      lower.includes("december") ||
      lower.includes("january");
    if (!isCurrentSeason) continue;

    // 記事内から日付表記（例: 19 November 2026 – January 2027, 8 December 2026 等）を探索
    const explicitDates = Array.from(
      bodyText.matchAll(/\b(\d{1,2}\s+(?:Nov|Dec|Jan|Feb|November|December|January|February)\s+202[67])\b/gi)
    ).map((m) => new Date(`${m[1]} 10:00:00Z`)).filter((d) => !Number.isNaN(d.getTime()));

    let startsAt = new Date(post.date);
    if (explicitDates.length > 0) {
      startsAt = explicitDates[0];
    }

    let endsAt = new Date("2027-01-05T19:00:00Z");
    if (explicitDates.length > 1) {
      endsAt = new Date(explicitDates[explicitDates.length - 1].getTime() + 8 * 3600 * 1000);
    } else if (/december 2026/i.test(bodyText) && !/january 2027/i.test(bodyText)) {
      endsAt = new Date("2026-12-31T21:00:00Z");
    }

    if (endsAt.getTime() < now.getTime()) continue;

    events.push({
      id: `leadenhall-${post.slug}`,
      title,
      titleEn: title,
      venue: "Leadenhall Market",
      area: "office",
      category: lower.includes("christmas") || lower.includes("festive") ? "季節" : "マーケット",
      description: bodyText.slice(0, 140),
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      ticketNote: /free/i.test(bodyText) ? "無料・入場自由" : "詳細は公式サイトを確認",
      walkTimes,
      officialUrl: post.link,
      lat: 51.5128,
      lng: -0.0835,
      sources: [
        {
          name: "Leadenhall Market 公式サイト",
          url: post.link,
          fetchedAt
        }
      ],
      updatedAt: fetchedAt
    });
  }

  return events;
}
