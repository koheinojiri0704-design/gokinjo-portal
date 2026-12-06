import fs from "node:fs";
import path from "node:path";
import type { AnchorId, CrimeAreaStats } from "../lib/types.ts";
import { PUBLIC_AREA_CENTERS } from "../lib/privacy.ts";

const CATEGORY_LABELS_JA: Record<string, string> = {
  "theft-from-the-person": "すり・ひったくり",
  "other-theft": "その他窃盗",
  "anti-social-behaviour": "迷惑行為",
  "violent-crime": "粗暴・傷害",
  "shoplifting": "万引き",
  "bicycle-theft": "自転車盗",
  "public-order": "公序違反",
  "criminal-damage-arson": "器物損壊",
  "vehicle-crime": "車両関連犯罪",
  "robbery": "強盗",
  "burglary": "侵入盗",
  "drugs": "薬物関連",
  "possession-of-weapons": "武器所持",
  "other-crime": "その他"
};

function buildCalmSafetyNotes(area: AnchorId, topCategories: string[]): string[] {
  const notes: string[] = [];
  if (topCategories.includes("theft-from-the-person") || topCategories.includes("other-theft")) {
    notes.push("駅出入口や人通りの多い通りでは、スマートフォンの操作は立ち止まって建物の側で行い、バッグは身体の前に持つと安心です。");
  }
  if (topCategories.includes("bicycle-theft")) {
    notes.push("自転車を停める際は人目のある駐輪ラックを選び、フレームと車輪を頑丈なDロックで固定してください。");
  }
  if (area === "home") {
    notes.push("夜間の帰宅時は、街灯が明るい Goswell Rd や Aldersgate St などの大通りを基本ルートにするのがおすすめです。");
  } else {
    notes.push("Leadenhall 周辺のパブや飲食店では、荷物やコートを椅子の背に掛けたまま席を離れないようご注意ください。");
  }
  return notes;
}

async function fetchCrimesAt(lat: number, lng: number, dateMonth: string): Promise<{ category: string }[]> {
  const url = `https://data.police.uk/api/crimes-street/all-crime?lat=${lat}&lng=${lng}&date=${dateMonth}`;
  const res = await fetch(url, { headers: { "User-Agent": "WagaNiwaLocalPortal/1.0" } });
  if (!res.ok) throw new Error(`Police.uk HTTP ${res.status} for ${dateMonth}`);
  return (await res.json()) as { category: string }[];
}

export async function fetchAndSaveCrimeStats(now: Date = new Date()): Promise<CrimeAreaStats[]> {
  const fetchedAt = now.toISOString();
  const datesRes = await fetch("https://data.police.uk/api/crimes-street-dates", {
    headers: { "User-Agent": "WagaNiwaLocalPortal/1.0" }
  });
  if (!datesRes.ok) throw new Error(`Police.uk dates HTTP ${datesRes.status}`);
  const datesData = (await datesRes.json()) as { date: string }[];
  const recentMonths = datesData.slice(0, 6).map((d) => d.date).reverse(); // oldest -> newest
  const latestMonth = recentMonths[recentMonths.length - 1];

  const areas: { id: AnchorId; lat: number; lng: number; label: string }[] = [
    {
      id: "home",
      lat: PUBLIC_AREA_CENTERS.home.lat,
      lng: PUBLIC_AREA_CENTERS.home.lng,
      label: PUBLIC_AREA_CENTERS.home.label
    },
    {
      id: "office",
      lat: PUBLIC_AREA_CENTERS.office.lat,
      lng: PUBLIC_AREA_CENTERS.office.lng,
      label: PUBLIC_AREA_CENTERS.office.label
    }
  ];

  const results: CrimeAreaStats[] = [];

  for (const area of areas) {
    const monthlyCounts: { month: string; total: number }[] = [];
    let latestCrimes: { category: string }[] = [];

    for (const month of recentMonths) {
      const crimes = await fetchCrimesAt(area.lat, area.lng, month);
      monthlyCounts.push({ month, total: crimes.length });
      if (month === latestMonth) {
        latestCrimes = crimes;
      }
    }

    const catMap = new Map<string, number>();
    for (const c of latestCrimes) {
      catMap.set(c.category, (catMap.get(c.category) ?? 0) + 1);
    }
    const categories = Array.from(catMap.entries())
      .map(([category, count]) => ({
        category,
        labelJa: CATEGORY_LABELS_JA[category] ?? category,
        count
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    results.push({
      area: area.id,
      areaLabel: area.label,
      latestMonth,
      monthlyCounts,
      categories,
      safetyNotes: buildCalmSafetyNotes(
        area.id,
        categories.map((c) => c.category)
      ),
      source: {
        name: "Police.uk 公式治安統計 API",
        url: "https://data.police.uk/data/",
        fetchedAt
      }
    });
  }

  const outPath = path.resolve(process.cwd(), "data/generated/crime-stats.json");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(results, null, 2) + "\n", "utf-8");
  return results;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  fetchAndSaveCrimeStats()
    .then((res) => {
      console.log("Saved Police.uk crime stats for", res.map((r) => `${r.area}:${r.latestMonth}`).join(", "));
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
