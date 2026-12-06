import type { EventItem, Place, SavedEntry, UserRole } from "./types.ts";
import { formatLondonDateTime } from "./time.ts";

export function formatUserRole(role: UserRole): string {
  return role === "wife" ? "香織" : "自分";
}

export const GENERAL_AREA_LABELS = {
  home: "Aldersgate St, EC1A 一帯",
  office: "Leadenhall Building 一帯",
  london: "ロンドン市内・近郊"
} as const;

// 地図表示用の一般エリア中心座標（正確な自宅座標ではない公開交差点/地区中心）
export const PUBLIC_AREA_CENTERS = {
  home: {
    lat: 51.5202,
    lng: -0.0972,
    radiusMeters: 350,
    label: GENERAL_AREA_LABELS.home
  },
  office: {
    lat: 51.5138,
    lng: -0.0825,
    radiusMeters: 300,
    label: GENERAL_AREA_LABELS.office
  }
} as const;

// 絶対に出力に含めてはならない秘密語句（自宅番地・建物名・部屋番号・職場の階数等）
export const FORBIDDEN_DISCLOSURE_PATTERNS: RegExp[] = [
  /\bFLAT\s*\d+/i,
  /\bAPARTMENT\s*\d+/i,
  /\bROOM\s*\d+/i,
  /\bSUITE\s*\d+/i,
  /\b\d+\s+ALDERSGATE\s+ST/i,
  /(?:LEADENHALL\s*BUILDING|122\s+LEADENHALL|職場)[^\n]{0,30}(?:\d{1,3}\s*階|\bFLOOR\s*\d+|\bLEVEL\s*\d+)/i,
  /(?:\d{1,3}\s*階|\bFLOOR\s*\d+|\bLEVEL\s*\d+)[^\n]{0,30}(?:LEADENHALL\s*BUILDING|122\s+LEADENHALL|職場)/i
];

export function containsForbiddenPersonalInfo(text: string): boolean {
  return FORBIDDEN_DISCLOSURE_PATTERNS.some((re) => re.test(text));
}

export function buildSafeShareText(
  saved: SavedEntry[],
  places: Place[],
  events: EventItem[]
): string {
  const placeMap = new Map(places.map((p) => [p.id, p]));
  const eventMap = new Map(events.map((e) => [e.id, e]));

  const lines: string[] = [
    "【ご近所ポータル 週末リスト】",
    `基準エリア: ${GENERAL_AREA_LABELS.home} / ${GENERAL_AREA_LABELS.office}`,
    ""
  ];

  for (const entry of saved) {
    const who = formatUserRole(entry.savedBy);
    const prio = entry.priority === "high" ? "★優先" : entry.priority === "medium" ? "候補" : "メモ";
    if (entry.targetType === "place") {
      const p = placeMap.get(entry.targetId);
      if (!p) continue;
      const homeWalk = p.walkTimes.find((w) => w.anchor === "home")?.minutes;
      const officeWalk = p.walkTimes.find((w) => w.anchor === "office")?.minutes;
      const walkStr = [
        homeWalk ? `自宅徒歩${homeWalk}分` : "",
        officeWalk ? `職場徒歩${officeWalk}分` : ""
      ]
        .filter(Boolean)
        .join(" / ");
      lines.push(`・[${prio}] ${p.name}${p.nameEn ? ` (${p.nameEn})` : ""} — ${walkStr} [保存: ${who}]`);
      if (entry.plannedDate) lines.push(`  予定日: ${entry.plannedDate}`);
      if (p.officialUrl) lines.push(`  公式: ${p.officialUrl}`);
    } else {
      const ev = eventMap.get(entry.targetId);
      if (!ev) continue;
      lines.push(`・[${prio}] ${ev.title} @ ${ev.venue} (${formatLondonDateTime(ev.startsAt)}) [保存: ${who}]`);
      if (ev.officialUrl) lines.push(`  公式: ${ev.officialUrl}`);
    }
  }

  return lines.join("\n");
}
