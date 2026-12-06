import fs from "node:fs";
import path from "node:path";
import { cleanRawText, localizeDealItem } from "../lib/localize.ts";
import type { DealCategory, DealItem } from "../lib/types.ts";

interface RssSource {
  id: string;
  name: string;
  url: string;
  defaultCategory: DealCategory;
}

const RSS_SOURCES: RssSource[] = [
  {
    id: "hfp",
    name: "Head for Points (英国マイル＆トラベル)",
    url: "https://www.headforpoints.com/feed/",
    defaultCategory: "flight"
  },
  {
    id: "ianvisits",
    name: "ianVisits (ロンドン耳より＆鉄道ニュース)",
    url: "https://www.ianvisits.co.uk/articles/feed/",
    defaultCategory: "insider"
  },
  {
    id: "tlfl",
    name: "Turning Left for Less (英国航空セール速報)",
    url: "https://turningleftforless.com/feed/",
    defaultCategory: "flight"
  }
];

const HIGH_SIGNAL_KEYWORDS = [
  "sale",
  "half-price",
  "half price",
  "50%",
  "2for1",
  "promo",
  "offer",
  "discount",
  "tickets alert",
  "eurostar",
  "rail",
  "train",
  "railway",
  "gatwick",
  "heathrow",
  "stansted",
  "avios",
  "todaytix",
  "british airways",
  "ba ",
  "easyjet",
  "ryanair",
  "virgin",
  "hampton court",
  "museum",
  "exhibition",
  "library",
  "postal museum",
  "greenwich",
  "free"
];

function decodeCdataAndXml(raw: string): string {
  return raw
    .replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, "$1")
    .trim();
}

function extractTag(block: string, tag: string): string {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i");
  const match = block.match(re);
  return match ? decodeCdataAndXml(match[1]) : "";
}

function inferCategory(title: string, fallback: DealCategory): DealCategory {
  const lower = title.toLowerCase();
  if (lower.includes("eurostar")) return "eurostar";
  if (lower.includes("rail") || lower.includes("train") || lower.includes("gatwick express")) return "rail";
  if (
    lower.includes("half-price") ||
    lower.includes("tickets alert") ||
    lower.includes("todaytix") ||
    lower.includes("west end")
  ) {
    return "ticket";
  }
  if (
    lower.includes("avios") ||
    lower.includes("flight") ||
    lower.includes("ba ") ||
    lower.includes("british airways") ||
    lower.includes("virgin") ||
    lower.includes("easyjet") ||
    lower.includes("ryanair")
  ) {
    return "flight";
  }
  return fallback;
}

function makeStableId(prefix: string, link: string): string {
  let hash = 0;
  for (let i = 0; i < link.length; i++) {
    hash = (hash * 31 + link.charCodeAt(i)) >>> 0;
  }
  return `live-${prefix}-${hash.toString(36)}`;
}

async function fetchRssXml(url: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; GokinjoPortal/1.0)",
        Accept: "application/rss+xml, application/xml, text/xml"
      },
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchDeals(now: Date = new Date()): Promise<{
  deals: DealItem[];
  liveCount: number;
  feedErrors: string[];
}> {
  const fetchedAt = now.toISOString();
  const curatedPath = path.resolve(process.cwd(), "data/deals-curated.json");
  const curatedRaw: DealItem[] = fs.existsSync(curatedPath)
    ? (JSON.parse(fs.readFileSync(curatedPath, "utf-8")) as DealItem[])
    : [];

  const perSourceBuckets: DealItem[][] = [];
  const feedErrors: string[] = [];
  const seenUrls = new Set<string>();
  const cutoffMs = now.getTime() - 21 * 24 * 60 * 60 * 1000;

  for (const src of RSS_SOURCES) {
    const bucket: DealItem[] = [];
    try {
      const xml = await fetchRssXml(src.url);
      const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];

      for (const block of itemMatches) {
        const rawTitle = cleanRawText(extractTag(block, "title"));
        const link = cleanRawText(extractTag(block, "link"));
        const pubRaw = cleanRawText(extractTag(block, "pubDate"));
        const rawDesc = cleanRawText(extractTag(block, "description"));

        if (!rawTitle || !link || !link.startsWith("https://")) continue;
        if (seenUrls.has(link)) continue;

        const pubDate = pubRaw ? new Date(pubRaw) : now;
        if (!Number.isNaN(pubDate.getTime()) && pubDate.getTime() < cutoffMs) continue;

        const lower = rawTitle.toLowerCase();
        // Skip forum chat, Q&A opinion pieces, and giveaway/survey noise
        if (
          lower.includes("click here for the forum") ||
          lower.includes("survey:") ||
          lower.includes("win 100,000") ||
          lower.includes("what you missed on") ||
          lower.includes("ba q&a:") ||
          lower.includes("useless and worthless")
        ) {
          continue;
        }
        const isHighSignal = HIGH_SIGNAL_KEYWORDS.some((kw) => lower.includes(kw));
        if (!isHighSignal) continue;

        seenUrls.add(link);
        const category = inferCategory(rawTitle, src.defaultCategory);
        const publishedAt = !Number.isNaN(pubDate.getTime()) ? pubDate.toISOString() : fetchedAt;

        const deal = localizeDealItem({
          id: makeStableId(src.id, link),
          category,
          title: rawTitle,
          titleEn: rawTitle,
          badge: "",
          summary: rawDesc,
          validUntilLabel: `新着情報（${publishedAt.slice(0, 10)}）`,
          officialUrl: link,
          isLiveFeed: true,
          publishedAt,
          sources: [
            {
              name: src.name,
              url: link,
              fetchedAt
            }
          ]
        });

        bucket.push(deal);
      }
    } catch (err) {
      feedErrors.push(`${src.name}: ${(err as Error).message}`);
    }
    bucket.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
    perSourceBuckets.push(bucket);
  }

  // Interleave items across feeds (ianVisits London outings, HFP deals, TLFL airlines) so one feed never crowds out the others
  const topLive: DealItem[] = [];
  const maxLive = 8;
  for (let round = 0; topLive.length < maxLive; round++) {
    let addedInRound = false;
    for (const bucket of perSourceBuckets) {
      if (round < bucket.length && topLive.length < maxLive) {
        topLive.push(bucket[round]);
        addedInRound = true;
      }
    }
    if (!addedInRound) break;
  }
  topLive.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  const localizedCurated = curatedRaw.map((d) => localizeDealItem(d));

  return {
    deals: [...topLive, ...localizedCurated],
    liveCount: topLive.length,
    feedErrors
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  fetchDeals()
    .then((res) => {
      console.log(`Fetched ${res.deals.length} deals (live RSS: ${res.liveCount}, curated: ${res.deals.length - res.liveCount})`);
      if (res.feedErrors.length > 0) console.log("Feed errors:", res.feedErrors);
    })
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
