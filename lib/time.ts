export const LONDON_TZ = "Europe/London";

const londonDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: LONDON_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

const londonDateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: LONDON_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false
});

const londonWeekdayFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: LONDON_TZ,
  weekday: "short"
});

const jpDateHeaderFormatter = new Intl.DateTimeFormat("ja-JP", {
  timeZone: LONDON_TZ,
  year: "numeric",
  month: "long",
  day: "numeric",
  weekday: "short"
});

const jpDateTimeFormatter = new Intl.DateTimeFormat("ja-JP", {
  timeZone: LONDON_TZ,
  month: "numeric",
  day: "numeric",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
});

const jpTimeFormatter = new Intl.DateTimeFormat("ja-JP", {
  timeZone: LONDON_TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
});

export interface LondonParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  dateStr: string; // YYYY-MM-DD
  weekdayEn: string; // Sun, Mon, ...
}

export function getLondonParts(dateInput: Date | string = new Date()): LondonParts {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const parts = londonDateTimeFormatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = p.value;
  }
  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const hour = Number(map.hour === "24" ? "0" : map.hour);
  const minute = Number(map.minute);
  const second = Number(map.second);
  const dateStr = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const weekdayEn = londonWeekdayFormatter.format(date);
  return { year, month, day, hour, minute, second, dateStr, weekdayEn };
}

export function getLondonDateString(dateInput: Date | string = new Date()): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return londonDateFormatter.format(date);
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const utc = Date.UTC(y, m - 1, d + days, 12, 0, 0);
  return new Date(utc).toISOString().slice(0, 10);
}

export function diffDaysLondon(fromDateStr: string, toDateStr: string): number {
  const [fy, fm, fd] = fromDateStr.split("-").map(Number);
  const [ty, tm, td] = toDateStr.split("-").map(Number);
  const a = Date.UTC(fy, fm - 1, fd);
  const b = Date.UTC(ty, tm - 1, td);
  return Math.round((b - a) / 86400000);
}

export function formatLondonDateHeader(dateInput: Date | string = new Date()): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return jpDateHeaderFormatter.format(date);
}

export function formatLondonDateTime(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return String(dateInput);
  return jpDateTimeFormatter.format(date);
}

export function formatLondonTime(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "";
  return jpTimeFormatter.format(date);
}

export function isQuietHoursLondon(dateInput: Date | string = new Date()): boolean {
  const { hour } = getLondonParts(dateInput);
  // 22:00〜06:59（22:00〜07:00 は送信しない）
  return hour >= 22 || hour < 7;
}

export function isFridayLondon(dateInput: Date | string = new Date()): boolean {
  return getLondonParts(dateInput).weekdayEn === "Fri";
}

export function isWeekendFocusDayLondon(dateInput: Date | string = new Date()): boolean {
  const wd = getLondonParts(dateInput).weekdayEn;
  return wd === "Fri" || wd === "Sat" || wd === "Sun";
}

/**
 * 今週末（対象日の週の土曜・日曜。金曜夕方〜日曜は当該週末、月〜木は次の週末）を [satDateStr, sunDateStr] で返す
 */
export function getUpcomingWeekendRange(now: Date | string = new Date()): { sat: string; sun: string } {
  const { dateStr, weekdayEn } = getLondonParts(now);
  const offsets: Record<string, number> = {
    Mon: 5,
    Tue: 4,
    Wed: 3,
    Thu: 2,
    Fri: 1,
    Sat: 0,
    Sun: -1
  };
  const satOffset = offsets[weekdayEn] ?? 0;
  const sat = addDaysToDateString(dateStr, satOffset);
  const sun = addDaysToDateString(sat, 1);
  return { sat, sun };
}

export function isEventEnded(endsAt: string, now: Date | string = new Date()): boolean {
  const end = new Date(endsAt);
  const current = typeof now === "string" ? new Date(now) : now;
  if (Number.isNaN(end.getTime())) return false;
  return end.getTime() < current.getTime();
}

export function isEventOnLondonDate(startsAt: string, endsAt: string, targetDateStr: string): boolean {
  const startStr = getLondonDateString(startsAt);
  const endStr = getLondonDateString(endsAt);
  return startStr <= targetDateStr && endStr >= targetDateStr;
}

export function getEventHorizon(
  startsAt: string,
  endsAt: string,
  now: Date | string = new Date()
): "ended" | "today" | "weekend" | "two_weeks" | "upcoming_later" {
  const current = typeof now === "string" ? new Date(now) : now;
  if (isEventEnded(endsAt, current)) return "ended";
  const todayStr = getLondonDateString(current);
  if (isEventOnLondonDate(startsAt, endsAt, todayStr)) return "today";

  const { sat, sun } = getUpcomingWeekendRange(current);
  const startStr = getLondonDateString(startsAt);
  const endStr = getLondonDateString(endsAt);
  // 開始日が今週末に重なる、あるいは今週末に開催中
  if (startStr <= sun && endStr >= sat) {
    return "weekend";
  }

  const twoWeeksEnd = addDaysToDateString(todayStr, 14);
  if (startStr <= twoWeeksEnd) {
    return "two_weeks";
  }
  return "upcoming_later";
}

/**
 * 簡易営業時間判定: "月〜金 7:00-22:00 / 土 8:00-21:00 / 日 11:00-17:00" 等の日本語フォーマットまたは "24時間" を解析
 */
export function isLikelyOpenNow(openingHours: string | undefined, now: Date | string = new Date()): boolean | null {
  if (!openingHours) return null;
  if (openingHours.includes("24時間")) return true;

  const { weekdayEn, hour, minute } = getLondonParts(now);
  const nowMinutes = hour * 60 + minute;
  const dayMap: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
  const jpDayMap: Record<string, number> = { 月: 0, 火: 1, 水: 2, 木: 3, 金: 4, 土: 5, 日: 6 };
  const todayIdx = dayMap[weekdayEn];

  const segments = openingHours.split(/[\/・\n]/).map((s) => s.trim()).filter(Boolean);
  for (const seg of segments) {
    if (seg.includes("毎日")) {
      const m = seg.match(/(\d{1,2}):(\d{2})\s*[–\-〜~]\s*(\d{1,2}):(\d{2})/);
      if (m) {
        const s = Number(m[1]) * 60 + Number(m[2]);
        const e = Number(m[3]) * 60 + Number(m[4]);
        return nowMinutes >= s && nowMinutes <= e;
      }
    }

    const dayTokens = seg.match(/([月火水木金土日])(?:[〜\-]([月火水木金土日]))?/g);
    let matchesDay = false;
    if (!dayTokens) {
      matchesDay = true;
    } else {
      for (const tok of dayTokens) {
        const range = tok.match(/^([月火水木金土日])[〜\-]([月火水木金土日])$/);
        if (range) {
          const startD = jpDayMap[range[1]];
          const endD = jpDayMap[range[2]];
          if (startD <= endD ? todayIdx >= startD && todayIdx <= endD : todayIdx >= startD || todayIdx <= endD) {
            matchesDay = true;
          }
        } else if (tok.length === 1 && jpDayMap[tok] === todayIdx) {
          matchesDay = true;
        }
      }
    }
    if (!matchesDay) continue;
    if (seg.includes("休")) return false;
    const m = seg.match(/(\d{1,2}):(\d{2})\s*[–\-〜~]\s*(\d{1,2}):(\d{2})/);
    if (m) {
      const startMin = Number(m[1]) * 60 + Number(m[2]);
      let endMin = Number(m[3]) * 60 + Number(m[4]);
      if (endMin < startMin) endMin += 24 * 60;
      const cmp = nowMinutes < startMin && endMin > 24 * 60 ? nowMinutes + 24 * 60 : nowMinutes;
      return cmp >= startMin && cmp <= endMin;
    }
  }
  return null;
}

export function getLondonSeasonalGreeting(now: Date | string = new Date()): string {
  const { month, hour } = getLondonParts(now);
  if (month === 12) {
    return hour < 12
      ? "クリスマス装飾が輝く冬のロンドン。朝のカフェや街歩きが楽しい季節です。"
      : "イルミネーションが灯る冬のロンドン。気になる展覧会やマーケットへ。";
  }
  if (month <= 2) return "澄んだ冬の空気の日、あたたかいカフェ巡りや美術館散歩がおすすめです。";
  if (month <= 5) return "日が長くなり、散歩や小旅行が気持ちいい季節になりました。";
  if (month <= 8) return "サマータイムの明るい夕方、水辺や公園・日帰り旅が最高の季節です。";
  return "秋めいて落ち着きのあるロンドンの街並みと文化散歩を楽しめる季節です。";
}
