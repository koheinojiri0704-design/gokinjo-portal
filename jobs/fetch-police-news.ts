import fs from "node:fs";
import path from "node:path";
import type { AlertItem } from "../lib/types.ts";

export interface PoliceNewsResult {
  alerts: AlertItem[];
  liveSourcesChecked: { name: string; ok: boolean; error?: string }[];
  fetchedAt: string;
}

const RELEVANT_AREA_KEYWORDS = [
  "city of london",
  "aldersgate",
  "barbican",
  "farringdon",
  "smithfield",
  "clerkenwell",
  "islington",
  "leadenhall",
  "liverpool street",
  "bank",
  "fraud",
  "phone snatch",
  "cycle"
];

export async function fetchPoliceNews(now: Date = new Date()): Promise<PoliceNewsResult> {
  const fetchedAt = now.toISOString();
  const alerts: AlertItem[] = [];
  const liveSourcesChecked: { name: string; ok: boolean; error?: string }[] = [];

  // 1. Load verified curated official City of London Police alerts
  const curatedPath = path.resolve(process.cwd(), "data/official-curated.json");
  if (fs.existsSync(curatedPath)) {
    const curated = JSON.parse(fs.readFileSync(curatedPath, "utf-8")) as {
      policeAlerts?: AlertItem[];
    };
    for (const item of curated.policeAlerts ?? []) {
      alerts.push(item);
    }
  }

  // 2. Attempt live check of City of London Police news page (may return 403 due to bot WAF)
  try {
    const res = await fetch("https://www.cityoflondon.police.uk/news/city-of-london/news/", {
      headers: { "User-Agent": "WagaNiwaLocalPortal/1.0" }
    });
    if (res.ok) {
      liveSourcesChecked.push({ name: "City of London Police (Live)", ok: true });
    } else {
      liveSourcesChecked.push({
        name: "City of London Police (Live)",
        ok: false,
        error: `HTTP ${res.status} (公式確認済みデータを保持)`
      });
    }
  } catch (e) {
    liveSourcesChecked.push({
      name: "City of London Police (Live)",
      ok: false,
      error: (e as Error).message
    });
  }

  // 3. Check Metropolitan Police latest news
  try {
    const res = await fetch("https://news.met.police.uk/latest_news", {
      headers: { "User-Agent": "WagaNiwaLocalPortal/1.0" }
    });
    if (res.ok) {
      const html = await res.text();
      liveSourcesChecked.push({ name: "Metropolitan Police News", ok: true });
      const matches = Array.from(
        html.matchAll(/<a[^>]+href="(\/news\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/g)
      );
      const seen = new Set<string>();
      for (const m of matches) {
        if (alerts.length >= 6) break;
        const href = m[1];
        const title = m[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        if (!title || title.length < 15 || seen.has(href)) continue;
        const lower = title.toLowerCase();
        if (!RELEVANT_AREA_KEYWORDS.some((kw) => lower.includes(kw))) continue;
        seen.add(href);
        const isOngoing = lower.includes("missing") || lower.includes("appeal");
        alerts.push({
          id: `met-news-${href.split("/").filter(Boolean).pop() ?? "item"}`,
          kind: "safety",
          severity: lower.includes("appeal") || lower.includes("warning") ? "medium" : "low",
          title: `Met Police: ${title.slice(0, 90)}`,
          body: "対象エリア周辺またはロンドン広域の安全関連発表です。詳細は公式発表ページで確認してください。",
          validFrom: fetchedAt,
          validUntil: new Date(now.getTime() + 7 * 86400000).toISOString(),
          isOngoing,
          resolved: false,
          sources: [
            {
              name: "Metropolitan Police 公式発表",
              url: `https://news.met.police.uk${href}`,
              fetchedAt
            }
          ],
          updatedAt: fetchedAt
        });
      }
    } else {
      liveSourcesChecked.push({
        name: "Metropolitan Police News",
        ok: false,
        error: `HTTP ${res.status}`
      });
    }
  } catch (e) {
    liveSourcesChecked.push({
      name: "Metropolitan Police News",
      ok: false,
      error: (e as Error).message
    });
  }

  return { alerts, liveSourcesChecked, fetchedAt };
}
