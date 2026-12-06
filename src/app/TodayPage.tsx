import { useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  CalendarDays,
  Cloud,
  CloudRain,
  Compass,
  HelpCircle,
  ShieldAlert,
  Sparkles,
  Store,
  Sun,
  TrainFront
} from "lucide-react";
import { Link } from "react-router-dom";
import type { AreaId, CoupleState, UserRole } from "../../lib/types.ts";
import { api, type TodayPayload } from "../lib/api.ts";
import { formatLondonDateTime } from "../../lib/time.ts";
import { getOpeningVisual, getPlaceVisual, getRouteVisual, getEventVisual } from "../lib/visuals.ts";
import { AlertBanner } from "../components/AlertBanner.tsx";
import { CommuteChips } from "../components/CommuteChips.tsx";
import { EventCard } from "../components/EventCard.tsx";
import { QuizCard } from "../components/QuizCard.tsx";
import { SourceBadge } from "../components/SourceBadge.tsx";
import { WalkTimeChip } from "../components/WalkTimeChip.tsx";
import { WeatherCard } from "../components/WeatherCard.tsx";

interface ContentProps {
  data: TodayPayload;
  coupleState?: CoupleState | null;
  userRole?: UserRole;
  onToggleSaveEvent?: (eventId: string) => void;
  onAnswerQuiz?: (quizId: string, correct: boolean) => void;
}

export function TodayContent({
  data,
  coupleState,
  onToggleSaveEvent,
  onAnswerQuiz
}: ContentProps) {
  const [pickupArea, setPickupArea] = useState<"all" | AreaId>("all");

  const savedMap = useMemo(
    () => new Map((coupleState?.saved ?? []).map((s) => [`${s.targetType}:${s.targetId}`, s])),
    [coupleState]
  );
  const rainLikely = data.weather.hourly.some((h) => h.precipProb >= 50);

  const featuredList = useMemo(() => {
    const raw = data.featuredOutings ?? [];
    if (pickupArea === "all") return raw;
    return raw.filter((ev) => ev.area === pickupArea);
  }, [data.featuredOutings, pickupArea]);

  const disruptedHomeLines = data.commuteLines.filter((l) => l.anchorGroup === "home" && l.isDisrupted).length;
  const WeatherSmallIcon = data.weather.todayCode >= 51 ? CloudRain : data.weather.todayCode <= 1 ? Sun : Cloud;

  return (
    <main className="app-shell" style={{ paddingBottom: "22px" }}>
      {/* 1. マガジンカバー風ヒーロー */}
      <section className="hero-editorial" aria-label="今日の要点">
        <div className="hero-cover-wrap">
          <img
            src={`${import.meta.env.BASE_URL}images/barbican-lakeside.jpg`}
            alt="Barbican Centre 湖畔テラスの風景"
            className="hero-photo"
          />
          <div className="hero-scrim">
            <div className="hero-kicker">
              <span style={{ whiteSpace: "nowrap" }}>{data.areaLabels.home} ＆</span>
              <span style={{ whiteSpace: "nowrap" }}>{data.areaLabels.office}</span>
            </div>
            <div>
              <div className="hero-date">{data.londonDateHeader}（ロンドン時間）</div>
              <h1 className="hero-headline">{data.headlineOneLiner}</h1>
            </div>
          </div>
        </div>
        <div className="hero-credit">
          <span>ご近所の風景: Barbican Lakeside</span>
          <a
            href="https://commons.wikimedia.org/wiki/File:Barbican_Lakeside_2023-08-23.jpg"
            target="_blank"
            rel="noopener noreferrer"
          >
            Photo by Matt Brown (CC BY 2.0)
          </a>
        </div>
      </section>

      {/* 2. 天気・交通 クイックサマリー */}
      <section className="glance-strip" aria-label="おでかけ前の天気・交通ひとめ">
        <a href="#weather-commute-section" className="glance-pill">
          <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
            <WeatherSmallIcon size={18} color="var(--accent)" aria-hidden="true" />
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              <strong>{data.weather.todaySummaryJa}</strong> {data.weather.tempMaxC}°/{data.weather.tempMinC}°C · {rainLikely ? "傘が安心" : "歩きやすい天気"}
            </span>
          </span>
          <span style={{ fontSize: "12px", color: "var(--accent)", whiteSpace: "nowrap" }}>詳細 ↓</span>
        </a>

        <Link to="/safety" className="glance-pill">
          <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
            {data.highAlertCount > 0 ? (
              <ShieldAlert size={18} color="var(--danger)" aria-hidden="true" />
            ) : (
              <TrainFront size={18} color="var(--ok)" aria-hidden="true" />
            )}
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {data.alerts.length > 0
                ? `交通・安全のお知らせ ${data.alerts.length}件`
                : disruptedHomeLines > 0
                  ? `自宅側路線で一部乱れあり`
                  : `最寄り路線・交通確認`}
            </span>
          </span>
          <span style={{ fontSize: "12px", color: "var(--accent)", whiteSpace: "nowrap" }}>確認 →</span>
        </Link>
      </section>

      {/* 3. 今すぐ行きたい！おでかけピックアップ（カルーセル） */}
      {(data.featuredOutings?.length ?? 0) > 0 && (
        <section className="section-block" aria-label="おでかけピックアップ">
          <div className="section-head">
            <h2 className="section-title">
              <Sparkles size={18} color="var(--accent)" aria-hidden="true" />
              <span>今行きたいピックアップ</span>
            </h2>
            <Link to="/events" className="section-link">すべて見る →</Link>
          </div>

          <div className="filter-scroll" role="tablist" aria-label="エリアで絞り込み" style={{ marginBottom: "8px" }}>
            {[
              { id: "all", label: "すべて" },
              { id: "home", label: "自宅周辺" },
              { id: "office", label: "職場周辺" },
              { id: "london", label: "ロンドン注目" }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={pickupArea === tab.id}
                className={`filter-btn ${pickupArea === tab.id ? "active" : ""}`}
                onClick={() => setPickupArea(tab.id as "all" | AreaId)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="carousel-row">
            {featuredList.map((ev) => {
              const vis = getEventVisual(ev);
              const saved = savedMap.get(`event:${ev.id}`);
              const areaBadge = ev.area === "home" ? "自宅周辺" : ev.area === "office" ? "職場周辺" : "ロンドン注目";
              return (
                <article key={ev.id} className="card card-interactive visual-card carousel-card">
                  <Link to={`/event/${ev.id}`} className="visual-thumb-wrap" aria-hidden="true" tabIndex={-1}>
                    <img src={vis.src} alt={vis.alt} className="visual-thumb" loading="lazy" />
                    <div className="visual-thumb-badges">
                      <span className="thumb-pill thumb-pill-gold">{areaBadge}</span>
                      {ev.ticketNote?.includes("無料") && <span className="thumb-pill">無料あり</span>}
                    </div>
                  </Link>
                  <div className="visual-card-body">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="chip-row" style={{ marginBottom: "5px" }}>
                          <span className="chip chip-accent">{ev.category}</span>
                          {ev.area !== "london" && (
                            <WalkTimeChip walkTimes={ev.walkTimes} preferredAnchor={ev.area === "office" ? "office" : "home"} compact />
                          )}
                        </div>
                        <h3 className="serif line-clamp-2" style={{ fontSize: "1.04rem", lineHeight: 1.3 }}>
                          <Link to={`/event/${ev.id}`} style={{ color: "var(--ink)" }}>
                            {ev.title}
                          </Link>
                        </h3>
                      </div>
                      {onToggleSaveEvent && (
                        <button
                          type="button"
                          className="icon-btn"
                          style={{
                            minWidth: "38px",
                            minHeight: "38px",
                            color: saved ? "var(--accent)" : "var(--ink-muted)",
                            borderColor: saved ? "var(--accent)" : "var(--border)"
                          }}
                          aria-label={saved ? `${ev.title}を保存から外す` : `${ev.title}を行きたいに保存`}
                          onClick={() => onToggleSaveEvent(ev.id)}
                        >
                          <Bookmark size={16} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    {ev.description && (
                      <p className="line-clamp-2" style={{ fontSize: "12.5px", color: "var(--ink-muted)", marginTop: "6px" }}>
                        {ev.description}
                      </p>
                    )}
                    <div style={{ marginTop: "auto", paddingTop: "8px", fontSize: "12px", color: "var(--ink-muted)" }}>
                      @ {ev.venue}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. 今日と今夜の近所イベント（空なら非表示） */}
      {data.todayEvents.length > 0 && (
        <section className="section-block" aria-label="今日と今夜のイベント">
          <div className="section-head">
            <h2 className="section-title">
              <CalendarDays size={18} color="var(--accent)" aria-hidden="true" />
              <span>今日・今夜の近所イベント</span>
            </h2>
            <Link to="/events" className="section-link">すべて →</Link>
          </div>
          <div className="outing-grid">
            {data.todayEvents.slice(0, 3).map((ev) => (
              <EventCard
                key={ev.id}
                event={ev}
                preferredAnchor={coupleState?.defaultAnchor ?? "home"}
                savedEntry={savedMap.get(`event:${ev.id}`)}
                rainNote={rainLikely}
                onToggleSave={onToggleSaveEvent}
              />
            ))}
          </div>
        </section>
      )}

      {/* 5. 今週末の目玉（空なら非表示） */}
      {data.weekendHighlights.length > 0 && (
        <section className="section-block" aria-label="今週末の目玉">
          <div className="section-head">
            <h2 className="section-title">
              <Sparkles size={18} color="var(--accent)" aria-hidden="true" />
              <span>{data.isWeekendFocus ? "今週・今週末の注目イベント" : "今週末の予告"}</span>
            </h2>
            <Link to="/events" className="section-link">イベント一覧 →</Link>
          </div>
          {data.isWeekendFocus ? (
            <div className="outing-grid">
              {data.weekendHighlights.slice(0, 3).map((ev) => (
                <EventCard
                  key={ev.id}
                  event={ev}
                  preferredAnchor={coupleState?.defaultAnchor ?? "home"}
                  savedEntry={savedMap.get(`event:${ev.id}`)}
                  onToggleSave={onToggleSaveEvent}
                />
              ))}
            </div>
          ) : (
            <div className="card" style={{ padding: "12px 14px" }}>
              <div className="card-stack" style={{ gap: "8px" }}>
                {data.weekendHighlights.slice(0, 3).map((ev) => (
                  <Link
                    key={ev.id}
                    to={`/event/${ev.id}`}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "baseline",
                      gap: "8px",
                      color: "var(--ink)",
                      fontSize: "14px"
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>{ev.title}</span>
                    <span style={{ fontSize: "12px", color: "var(--ink-muted)", whiteSpace: "nowrap" }}>
                      {ev.venue}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 6. 最近オープンした話題の新店（空なら非表示） */}
      {data.recentOpenings.length > 0 && (
        <section className="section-block" aria-label="新店ピックアップ">
          <div className="section-head">
            <h2 className="section-title">
              <Store size={18} color="var(--accent)" aria-hidden="true" />
              <span>話題の新店ピックアップ（直近30日）</span>
            </h2>
            <Link to="/places?view=openings" className="section-link">新店一覧 →</Link>
          </div>
          <div className="outing-grid">
            {data.recentOpenings.slice(0, 2).map((op) => {
              const vis = getOpeningVisual(op);
              return (
                <article key={op.id} className="card visual-card">
                  <div className="visual-thumb-wrap">
                    <img src={vis.src} alt={vis.alt} className="visual-thumb" loading="lazy" />
                    <div className="visual-thumb-badges">
                      <span className="thumb-pill thumb-pill-gold">話題の新店</span>
                      <span className="thumb-pill">{op.category}</span>
                    </div>
                  </div>
                  <div className="visual-card-body">
                    <div className="chip-row" style={{ marginBottom: "6px" }}>
                      <WalkTimeChip walkTimes={op.walkTimes} preferredAnchor={coupleState?.defaultAnchor ?? "home"} compact />
                    </div>
                    <h3 className="serif" style={{ fontSize: "1.08rem" }}>{op.placeName}</h3>
                    {op.description && <p className="line-clamp-2" style={{ fontSize: "13.5px", color: "var(--ink-muted)", marginTop: "5px" }}>{op.description}</p>}
                    <div style={{ marginTop: "auto", paddingTop: "8px", fontSize: "12px", color: "var(--ink-muted)" }}>
                      開店日: {op.openedOn ? op.openedOn.slice(0, 10) : "開店日は未発表"}
                    </div>
                    <div style={{ marginTop: "6px" }}>
                      <SourceBadge sources={op.sources} />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 7. 今日の散歩とクイズ */}
      {(data.todayRoute || data.todayQuiz) && (
        <section className="section-block" aria-label="今日の散歩とクイズ">
          <div className="section-head">
            <h2 className="section-title">
              <Compass size={18} color="var(--accent)" aria-hidden="true" />
              <span>歴史・文化さんぽ ＆ ご近所クイズ</span>
            </h2>
            <Link to="/walk" className="section-link">散歩・歴史へ →</Link>
          </div>
          <div className="card-stack">
            {data.todayRoute && (() => {
              const routeVis = getRouteVisual(data.todayRoute);
              return (
                <article className="card card-interactive visual-card">
                  <Link to={`/route/${data.todayRoute.id}`} className="visual-thumb-wrap" aria-hidden="true" tabIndex={-1}>
                    <img src={routeVis.src} alt={routeVis.alt} className="visual-thumb" loading="lazy" />
                    <div className="visual-thumb-badges">
                      <span className="thumb-pill thumb-pill-gold">本日の散歩コース</span>
                      <span className="thumb-pill">
                        {data.todayRoute.startAnchor === "home" ? "自宅発" : "職場発"} · 約{data.todayRoute.durationMinutes}分 ({data.todayRoute.distanceKm}km)
                      </span>
                    </div>
                  </Link>
                  <div className="visual-card-body">
                    <h3 className="serif" style={{ fontSize: "1.12rem" }}>
                      <Link to={`/route/${data.todayRoute.id}`} style={{ color: "var(--ink)" }}>
                        {data.todayRoute.title}
                      </Link>
                    </h3>
                    <p style={{ fontSize: "13.5px", color: "var(--ink-muted)", marginTop: "6px" }}>
                      {data.todayRoute.summary}
                    </p>
                  </div>
                </article>
              );
            })()}

            {data.todayQuiz && (
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "6px", fontSize: "13px", color: "var(--ink-muted)" }}>
                  <HelpCircle size={14} aria-hidden="true" />
                  <span>1日1問 ご近所トリビアクイズ</span>
                </div>
                <QuizCard
                  quiz={data.todayQuiz}
                  alreadyCorrect={coupleState?.quiz.correctIds.includes(data.todayQuiz.id)}
                  onAnswered={onAnswerQuiz}
                />
              </div>
            )}
          </div>
        </section>
      )}

      {/* 8. 暮らしの定番スポット */}
      {data.staples.length > 0 && (
        <section className="section-block" aria-label="暮らしの定番">
          <div className="section-head">
            <h2 className="section-title">いつものお気に入り・定番スポット</h2>
            <Link to="/places" className="section-link">地図・全スポット →</Link>
          </div>
          <div className="outing-grid">
            {data.staples.map((p) => {
              const vis = getPlaceVisual(p);
              return (
                <Link
                  key={p.id}
                  to={`/place/${p.id}`}
                  className="card card-interactive visual-card"
                  style={{ textDecoration: "none", color: "var(--ink)" }}
                >
                  <div className="visual-thumb-wrap" style={{ maxHeight: "130px" }}>
                    <img src={vis.src} alt={vis.alt} className="visual-thumb" loading="lazy" />
                    <div className="visual-thumb-badges">
                      <span className="thumb-pill">{p.category}</span>
                    </div>
                  </div>
                  <div className="visual-card-body" style={{ padding: "11px 14px" }}>
                    <div style={{ fontWeight: 700, fontSize: "14px" }}>{p.name}</div>
                    <div className="chip-row" style={{ marginTop: "6px" }}>
                      <WalkTimeChip walkTimes={p.walkTimes} preferredAnchor="home" compact />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* 9. おでかけ前の天気・路線・お知らせまとめ */}
      <div id="weather-commute-section">
        <WeatherCard weather={data.weather} />
      </div>
      <CommuteChips lines={data.commuteLines} />
      <AlertBanner alerts={data.alerts} compact />

      {/* 最下部: 最終更新日時と出典リンク */}
      <footer className="footer-meta">
        <span>最終更新: {formatLondonDateTime(data.lastUpdatedAt)} (Europe/London)</span>
        <Link to="/sources">出典一覧・更新状況を見る →</Link>
      </footer>
    </main>
  );
}

interface PageProps {
  coupleState: CoupleState | null;
  userRole: UserRole;
  onStateChange: (s: CoupleState) => void;
  onBadgeCount?: (count: number) => void;
}

export function TodayPage({ coupleState, userRole, onStateChange, onBadgeCount }: PageProps) {
  const [data, setData] = useState<TodayPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getToday()
      .then((res) => {
        if (!active) return;
        setData(res);
        onBadgeCount?.(res.highAlertCount);
      })
      .catch((err) => {
        if (!active) return;
        setError((err as Error).message);
      });
    return () => {
      active = false;
    };
  }, [onBadgeCount]);

  const handleToggleSaveEvent = async (eventId: string) => {
    const existing = coupleState?.saved.find((s) => s.targetType === "event" && s.targetId === eventId);
    const next = existing
      ? await api.removeFavorite("event", eventId)
      : await api.saveFavorite({ targetId: eventId, targetType: "event", savedBy: userRole, priority: "medium" });
    onStateChange(next);
  };

  const handleAnswerQuiz = async (quizId: string, correct: boolean) => {
    const next = await api.recordQuizAnswer(quizId, correct);
    onStateChange(next);
  };

  if (error && !data) {
    return (
      <main className="app-shell" style={{ paddingTop: "24px" }}>
        <div className="card">
          <h1 className="serif" style={{ fontSize: "1.2rem" }}>データを読み込めませんでした</h1>
          <p style={{ fontSize: "14px", color: "var(--ink-muted)", marginTop: "6px" }}>
            接続状況を確認のうえ再読み込みしてください（{error}）。
          </p>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="app-shell" style={{ paddingTop: "24px" }}>
        <div className="card">
          <p style={{ color: "var(--ink-muted)" }}>今日の情報を読み込み中...</p>
        </div>
      </main>
    );
  }

  return (
    <TodayContent
      data={data}
      coupleState={coupleState}
      userRole={userRole}
      onToggleSaveEvent={handleToggleSaveEvent}
      onAnswerQuiz={handleAnswerQuiz}
    />
  );
}
