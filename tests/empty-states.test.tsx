// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { TodayPayload } from "../src/lib/api.ts";
import { EventsContent } from "../src/app/EventsPage.tsx";
import { TodayContent } from "../src/app/TodayPage.tsx";

describe("Empty data resilience (alerts=0, events=0, openings=0)", () => {
  const emptyTodayPayload: TodayPayload = {
    londonDateStr: "2026-12-06",
    londonDateHeader: "2026年12月6日(日)",
    isWeekendFocus: true,
    headlineOneLiner: "季節の一言: 冬晴れの散歩日和です。",
    areaLabels: {
      home: "Aldersgate St, EC1A 一帯",
      office: "Leadenhall Building 一帯",
      london: "ロンドン市内・近郊"
    },
    publicAreaCenters: {
      home: { lat: 51.5202, lng: -0.0972, radiusMeters: 350, label: "Aldersgate St, EC1A 一帯" },
      office: { lat: 51.5138, lng: -0.0825, radiusMeters: 300, label: "Leadenhall Building 一帯" }
    },
    alerts: [],
    highAlertCount: 0,
    weather: {
      fetchedAt: "2026-12-06T08:00:00Z",
      todaySummaryJa: "晴れ・薄曇り",
      todayCode: 1,
      tempMaxC: 9,
      tempMinC: 4,
      rainHoursSummary: "日中の大きな雨の心配は低めです",
      commuteHomeNote: "今夜の帰宅時間帯は傘なしで歩けそうです",
      tomorrowSummaryJa: "曇り",
      tomorrowTempMaxC: 8,
      tomorrowTempMinC: 4,
      tomorrowPrecipProbMax: 20,
      hourly: [],
      source: {
        name: "Open-Meteo (UK Met Office UKV)",
        url: "https://open-meteo.com/en/docs/ukmo-api",
        fetchedAt: "2026-12-06T08:00:00Z"
      }
    },
    commuteLines: [],
    todayEvents: [],
    weekendHighlights: [],
    recentOpenings: [],
    todayRoute: null,
    featuredDeals: [],
    featuredCafes: [],
    checklistTotal: 0,
    featuredChecklistSpot: null,
    lastUpdatedAt: "2026-12-06T08:00:00Z",
    pipelineMeta: null
  };

  it("collapses empty alert, today-event, weekend, and opening sections cleanly on Today screen", () => {
    render(
      <MemoryRouter>
        <TodayContent data={emptyTodayPayload} />
      </MemoryRouter>
    );

    expect(screen.getByText("季節の一言: 冬晴れの散歩日和です。")).toBeTruthy();
    expect(screen.getByText(/近く＆寄り道カフェ特集/)).toBeTruthy();
    expect(screen.queryByText(/交通・安全のお知らせ/)).toBeNull();
    expect(screen.queryByLabelText("安全・交通アラート")).toBeNull();
    expect(screen.queryByText(/問題なし/)).toBeNull();
    expect(screen.queryByLabelText("今日と今夜のイベント")).toBeNull();
    expect(screen.queryByLabelText("今週末の目玉")).toBeNull();
    expect(screen.queryByLabelText("新店ピックアップ")).toBeNull();
    expect(screen.queryByText(/ご近所クイズ/)).toBeNull();
    expect(screen.queryByText(/定番スポット/)).toBeNull();
  });

  it("shows calm empty state when an entire week has zero events", () => {
    render(
      <MemoryRouter>
        <EventsContent events={[]} />
      </MemoryRouter>
    );
    expect(screen.getByText("該当する今後のイベントはありません")).toBeTruthy();
  });
});
