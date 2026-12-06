import type { WeatherData, WeatherHour } from "../lib/types.ts";
import { PUBLIC_AREA_CENTERS } from "../lib/privacy.ts";
import { getLondonDateString, addDaysToDateString } from "../lib/time.ts";

let cachedWeather: { data: WeatherData; expiresAt: number } | null = null;

function wmoToJapanese(code: number): string {
  if (code === 0) return "快晴";
  if (code === 1 || code === 2) return "晴れ・薄曇り";
  if (code === 3) return "曇り";
  if (code === 45 || code === 48) return "霧";
  if (code >= 51 && code <= 57) return "霧雨";
  if (code >= 61 && code <= 67) return "雨";
  if (code >= 71 && code <= 77) return "雪";
  if (code >= 80 && code <= 82) return "にわか雨";
  if (code >= 85 && code <= 86) return "雪のにわか雨";
  if (code >= 95) return "雷雨";
  return "曇り・変わりやすい天気";
}

function summarizeRainHours(hours: WeatherHour[]): string {
  const rainy = hours.filter((h) => h.precipProb >= 40 || h.precipMm >= 0.3);
  if (rainy.length === 0) return "日中の大きな雨の心配は低めです";
  const labels = rainy.map((h) => h.time.slice(11, 16));
  if (labels.length === 1) return `${labels[0]} 頃に一時雨の見込み`;
  return `${labels[0]}〜${labels[labels.length - 1]} 頃に雨の可能性`;
}

function summarizeCommuteHome(hours: WeatherHour[]): string {
  const evening = hours.filter((h) => {
    const hr = Number(h.time.slice(11, 13));
    return hr >= 17 && hr <= 21;
  });
  if (evening.length === 0) return "今夜の帰宅時間帯はおおむね穏やかです";
  const maxProb = Math.max(...evening.map((h) => h.precipProb));
  const avgTemp = Math.round(evening.reduce((s, h) => s + h.tempC, 0) / evening.length);
  if (maxProb >= 50) {
    return `今夜の帰宅時間帯（17–21時）は傘があると安心（降水確率最大 ${maxProb}%・気温 ${avgTemp}°C前後）`;
  }
  if (maxProb >= 25) {
    return `今夜の帰宅時間帯（17–21時）はにわか雨に注意（降水確率 ${maxProb}%・${avgTemp}°C前後）`;
  }
  return `今夜の帰宅時間帯（17–21時）は傘なしで歩けそうです（${avgTemp}°C前後・降水確率 ${maxProb}%以下）`;
}

export async function getWeatherData(force = false): Promise<WeatherData> {
  const nowMs = Date.now();
  if (!force && cachedWeather && cachedWeather.expiresAt > nowMs) {
    return cachedWeather.data;
  }

  // 自宅座標は使わず、公開エリア中心座標で天気を取得（第3.3章準拠）
  const { lat, lng } = PUBLIC_AREA_CENTERS.home;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&hourly=temperature_2m,precipitation_probability,precipitation,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Europe%2FLondon&forecast_days=3&models=ukmo_seamless`;

  try {
    const res = await fetch(url, { headers: { "User-Agent": "GokinjoPortal/1.0" } });
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    const json = (await res.json()) as {
      hourly: {
        time: string[];
        temperature_2m: (number | null)[];
        precipitation_probability: (number | null)[];
        precipitation: (number | null)[];
        weather_code: (number | null)[];
      };
      daily: {
        time: string[];
        weather_code: (number | null)[];
        temperature_2m_max: (number | null)[];
        temperature_2m_min: (number | null)[];
        precipitation_probability_max: (number | null)[];
      };
    };

    const fetchedAt = new Date().toISOString();
    const todayStr = getLondonDateString();
    const tomorrowStr = addDaysToDateString(todayStr, 1);

    const todayIdx = Math.max(0, json.daily.time.indexOf(todayStr));
    const tomorrowIdx = Math.max(todayIdx + 1, json.daily.time.indexOf(tomorrowStr));

    const hourlyAll: WeatherHour[] = json.hourly.time.map((t, i) => {
      const code = json.hourly.weather_code[i] ?? 3;
      return {
        time: t,
        tempC: Math.round(json.hourly.temperature_2m[i] ?? 8),
        precipProb: Math.round(json.hourly.precipitation_probability[i] ?? 0),
        precipMm: Number((json.hourly.precipitation[i] ?? 0).toFixed(1)),
        weatherCode: code,
        labelJa: wmoToJapanese(code)
      };
    });

    const todayHours = hourlyAll.filter((h) => h.time.startsWith(todayStr));
    const todayCode = json.daily.weather_code[todayIdx] ?? 3;
    const tomorrowCode = json.daily.weather_code[tomorrowIdx] ?? 3;

    const data: WeatherData = {
      fetchedAt,
      todaySummaryJa: wmoToJapanese(todayCode),
      todayCode,
      tempMaxC: Math.round(json.daily.temperature_2m_max[todayIdx] ?? 10),
      tempMinC: Math.round(json.daily.temperature_2m_min[todayIdx] ?? 5),
      rainHoursSummary: summarizeRainHours(todayHours),
      commuteHomeNote: summarizeCommuteHome(todayHours),
      tomorrowSummaryJa: wmoToJapanese(tomorrowCode),
      tomorrowTempMaxC: Math.round(json.daily.temperature_2m_max[tomorrowIdx] ?? 10),
      tomorrowTempMinC: Math.round(json.daily.temperature_2m_min[tomorrowIdx] ?? 5),
      tomorrowPrecipProbMax: Math.round(json.daily.precipitation_probability_max[tomorrowIdx] ?? 0),
      hourly: hourlyAll.slice(0, 48),
      source: {
        name: "Open-Meteo (UK Met Office UKV モデル)",
        url: "https://open-meteo.com/en/docs/ukmo-api",
        fetchedAt
      }
    };

    cachedWeather = { data, expiresAt: nowMs + 15 * 60 * 1000 };
    return data;
  } catch (err) {
    if (cachedWeather) return cachedWeather.data;
    const fallbackAt = new Date().toISOString();
    return {
      fetchedAt: fallbackAt,
      todaySummaryJa: "取得保留中",
      todayCode: 3,
      tempMaxC: 9,
      tempMinC: 4,
      rainHoursSummary: "気象データの再取得をお待ちください",
      commuteHomeNote: "一時的に天気予報を取得できませんでした（" + (err as Error).message + "）",
      tomorrowSummaryJa: "未取得",
      tomorrowTempMaxC: 9,
      tomorrowTempMinC: 4,
      tomorrowPrecipProbMax: 0,
      hourly: [],
      source: {
        name: "Open-Meteo (UK Met Office UKV モデル)",
        url: "https://open-meteo.com/en/docs/ukmo-api",
        fetchedAt: fallbackAt
      }
    };
  }
}
