import fs from "node:fs";
import path from "node:path";
import type {
  AlertItem,
  ChecklistSpot,
  DealItem,
  EventItem,
  HistoryItem,
  OpeningItem,
  Place,
  SourceRef,
  WalkRoute
} from "../lib/types.ts";
import { containsForbiddenPersonalInfo } from "../lib/privacy.ts";

interface AuditIssue {
  file: string;
  id: string;
  message: string;
}

async function checkUrlReachable(url: string): Promise<{ ok: boolean; status: number | string }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    let res = await fetch(url, {
      method: "HEAD",
      headers: { "User-Agent": "WagaNiwaLocalPortal/1.0" },
      signal: controller.signal
    });
    if (res.status === 405 || res.status === 403) {
      res = await fetch(url, {
        method: "GET",
        headers: { "User-Agent": "WagaNiwaLocalPortal/1.0" },
        signal: controller.signal
      });
    }
    clearTimeout(timer);
    // 403/429 on WAF-protected official sites (e.g. City Police, Boots) still confirms domain exists
    return { ok: res.status >= 200 && res.status < 404, status: res.status };
  } catch (e) {
    return { ok: false, status: (e as Error).message };
  }
}

async function main() {
  const issues: AuditIssue[] = [];
  const root = process.cwd();
  const checkLive = process.argv.includes("--live");

  const checkSources = (file: string, id: string, sources: SourceRef[] | undefined, extraText: string) => {
    if (!sources || sources.length === 0) {
      issues.push({ file, id, message: "Missing sources" });
    } else {
      for (const s of sources) {
        if (!s.name || !s.url || !s.url.startsWith("https://") || !s.fetchedAt) {
          issues.push({ file, id, message: `Invalid source ref: ${JSON.stringify(s)}` });
        }
      }
    }
    if (containsForbiddenPersonalInfo(extraText)) {
      issues.push({ file, id, message: "Contains forbidden personal info pattern" });
    }
  };

  const places = JSON.parse(fs.readFileSync(path.join(root, "data/places.json"), "utf-8")) as Place[];
  for (const p of places) {
    checkSources("places.json", p.id, p.sources, JSON.stringify(p));
    if (p.walkTimes.length === 0) {
      issues.push({ file: "places.json", id: p.id, message: "Missing walkTimes" });
    }
  }

  let checklistCount = 0;
  for (const [fname, loader] of [
    ["data/history.json", (d: HistoryItem[]) => d.forEach((x) => checkSources("history.json", x.id, x.sources, JSON.stringify(x)))],
    ["data/routes.json", (d: WalkRoute[]) => d.forEach((x) => checkSources("routes.json", x.id, x.sources, JSON.stringify(x)))],
    [
      "data/checklist.json",
      (d: ChecklistSpot[]) => {
        checklistCount = d.length;
        d.forEach((x) => checkSources("checklist.json", x.id, x.sources, JSON.stringify(x)));
      }
    ],
    ["data/deals-curated.json", (d: DealItem[]) => d.forEach((x) => checkSources("deals-curated.json", x.id, x.sources, JSON.stringify(x)))],
    ["data/generated/events.json", (d: EventItem[]) => d.forEach((x) => checkSources("events.json", x.id, x.sources, JSON.stringify(x)))],
    ["data/generated/alerts.json", (d: AlertItem[]) => d.forEach((x) => checkSources("alerts.json", x.id, x.sources, JSON.stringify(x)))],
    ["data/generated/openings.json", (d: OpeningItem[]) => d.forEach((x) => checkSources("openings.json", x.id, x.sources, JSON.stringify(x)))],
    ["data/generated/deals.json", (d: DealItem[]) => d.forEach((x) => checkSources("deals.json", x.id, x.sources, JSON.stringify(x)))]
  ] as const) {
    const full = path.join(root, fname);
    if (fs.existsSync(full)) {
      const parsed = JSON.parse(fs.readFileSync(full, "utf-8"));
      (loader as (x: unknown) => void)(parsed);
    }
  }

  if (checkLive) {
    const urls = new Set<string>();
    for (const p of places) p.sources.forEach((s) => urls.add(s.url));
    console.log(`Checking reachability of ${urls.size} unique official URLs...`);
    let okCount = 0;
    for (const u of urls) {
      const r = await checkUrlReachable(u);
      if (r.ok || r.status === 403) okCount++;
      else issues.push({ file: "live-url", id: u, message: `Unreachable: ${r.status}` });
    }
    console.log(`URL reachability: ${okCount}/${urls.size} valid`);
  }

  if (issues.length > 0) {
    console.error("Verification issues found:", issues);
    process.exit(1);
  }
  console.log(`Source & privacy verification passed (places: ${places.length}, checklist: ${checklistCount}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
