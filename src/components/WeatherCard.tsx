import { Cloud, CloudRain, Sun, Umbrella } from "lucide-react";
import type { WeatherData } from "../../lib/types.ts";
import { SourceBadge } from "./SourceBadge.tsx";

interface Props {
  weather: WeatherData;
}

function WeatherIcon({ code }: { code: number }) {
  if (code >= 51) return <CloudRain size={22} color="var(--accent)" aria-hidden="true" />;
  if (code <= 1) return <Sun size={22} color="var(--accent)" aria-hidden="true" />;
  return <Cloud size={22} color="var(--ink-muted)" aria-hidden="true" />;
}

export function WeatherCard({ weather }: Props) {
  return (
    <section className="section-block" aria-label="今日の天気">
      <div className="section-head">
        <h2 className="section-title">
          <WeatherIcon code={weather.todayCode} />
          <span>今日の天気と帰宅時間帯</span>
        </h2>
      </div>
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: "8px" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
            <span className="serif" style={{ fontSize: "1.3rem", fontWeight: 700 }}>
              {weather.todaySummaryJa}
            </span>
            <span style={{ fontSize: "15px", fontWeight: 600 }}>
              最高 {weather.tempMaxC}°C / 最低 {weather.tempMinC}°C
            </span>
          </div>
          <span style={{ fontSize: "13px", color: "var(--ink-muted)" }}>
            明日: {weather.tomorrowSummaryJa} ({weather.tomorrowTempMaxC}°/{weather.tomorrowTempMinC}°・降水 {weather.tomorrowPrecipProbMax}%)
          </span>
        </div>

        <div style={{ marginTop: "10px", display: "flex", flexDirection: "column", gap: "6px", fontSize: "14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
            <CloudRain size={15} color="var(--ink-muted)" aria-hidden="true" />
            <span>{weather.rainHoursSummary}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "7px", fontWeight: 500 }}>
            <Umbrella size={15} color="var(--accent)" aria-hidden="true" />
            <span>{weather.commuteHomeNote}</span>
          </div>
        </div>

        <div style={{ marginTop: "10px" }}>
          <SourceBadge sources={[weather.source]} />
        </div>
      </div>
    </section>
  );
}
