import { useEffect, useState } from "react";
import { CalendarDays, Compass, HelpCircle, Sparkles, Store } from "lucide-react";
import { Link } from "react-router-dom";
import type { CoupleState, UserRole } from "../../lib/types.ts";
import { api, type TodayPayload } from "../lib/api.ts";
import { formatLondonDateTime } from "../../lib/time.ts";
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
  const savedMap = new Map((coupleState?.saved ?? []).map((s) => [`${s.targetType}:${s.targetId}`, s]));
  const rainLikely = data.weather.hourly.some((h) => h.precipProb >= 50);

  return (
    <main className="app-shell" style={{ paddingBottom: "18px" }}>
      {/* 1. ヘッダー + ヒーロー写真 */}
      <section className="hero-editorial" aria-label="今日の要点">
        <div className="hero-header-copy">
          <div className="small-caps">
            {data.areaLabels.home} &amp; {data.areaLabels.office}
          </div>
          <div className="hero-date">{data.londonDateHeader}（ロンドン時間）</div>
          <h1 className="hero-headline">{data.headlineOneLiner}</h1>
        </div>
        <div className="hero-photo-wrap">
          <img
            src={`${import.meta.env.BASE_URL}images/barbican-lakeside.jpg`}
            alt="Barbican Centre 湖畔テラスの風景"
            className="hero-photo"
          />
        </div>
        <div className="hero-credit">
          <span>ご近所の風景: Barbican Lakeside</span>
          <a
            href="https://commons.wikimedia.org/wiki/File:Barbican_Lakeside_2023-08-23.jpg"
            target="_blank"
            rel="noopener noreferrer"
          >
            Photo by Matt Brown (CC BY 2.0) / Wikimedia Commons
          </a>
        </div>
      </section>

      {/* 2. 安全・交通アラート（最優先・0件なら非表示） */}
      <AlertBanner alerts={data.alerts} compact />

      {/* 3. 天気 */}
      <WeatherCard weather={data.weather} />

      {/* 4. 通勤路線の状態 */}
      <CommuteChips lines={data.commuteLines} />

      {/* 5. 今日と今夜のイベント（自宅編・職場編から最大3件、空なら非表示） */}
      {data.todayEvents.length > 0 && (
        <section className="section-block" aria-label="今日と今夜のイベント">
          <div className="section-head">
            <h2 className="section-title">
              <CalendarDays size={18} color="var(--accent)" aria-hidden="true" />
              <span>今日と今夜の近所イベント</span>
            </h2>
            <Link to="/events" className="section-link">すべて →</Link>
          </div>
          <div className="card-stack">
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

      {/* 6. 今週末の目玉（金曜〜週末は大きく、平日は小さく予告。最大3件） */}
      {data.weekendHighlights.length > 0 && (
        <section className="section-block" aria-label="今週末の目玉">
          <div className="section-head">
            <h2 className="section-title">
              <Sparkles size={18} color="var(--accent)" aria-hidden="true" />
              <span>{data.isWeekendFocus ? "今週末の目玉" : "今週末の予告"}</span>
            </h2>
            <Link to="/events?horizon=weekend" className="section-link">週末一覧 →</Link>
          </div>
          {data.isWeekendFocus ? (
            <div className="card-stack">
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
            <div className="card" style={{ padding: "10px 14px" }}>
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

      {/* 7. 新店ピックアップ（直近30日以内の開店から最大2件、空なら非表示） */}
      {data.recentOpenings.length > 0 && (
        <section className="section-block" aria-label="新店ピックアップ">
          <div className="section-head">
            <h2 className="section-title">
              <Store size={18} color="var(--accent)" aria-hidden="true" />
              <span>新店ピックアップ（直近30日）</span>
            </h2>
            <Link to="/places?view=openings" className="section-link">新店一覧 →</Link>
          </div>
          <div className="card-stack">
            {data.recentOpenings.slice(0, 2).map((op) => (
              <article key={op.id} className="card">
                <div className="chip-row" style={{ marginBottom: "6px" }}>
                  <span className="chip chip-accent">今月オープン</span>
                  <span className="chip">{op.category}</span>
                  <WalkTimeChip walkTimes={op.walkTimes} preferredAnchor={coupleState?.defaultAnchor ?? "home"} compact />
                </div>
                <h3 className="serif" style={{ fontSize: "1.08rem" }}>{op.placeName}</h3>
                {op.description && <p style={{ fontSize: "14px", marginTop: "4px" }}>{op.description}</p>}
                <div style={{ marginTop: "6px", fontSize: "12px", color: "var(--ink-muted)" }}>
                  開店日: {op.openedOn ? op.openedOn.slice(0, 10) : "開店日は未発表"}
                </div>
                <div style={{ marginTop: "6px" }}>
                  <SourceBadge sources={op.sources} />
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 8. 今日の散歩・クイズへの入口 */}
      {(data.todayRoute || data.todayQuiz) && (
        <section className="section-block" aria-label="今日の散歩とクイズ">
          <div className="section-head">
            <h2 className="section-title">
              <Compass size={18} color="var(--accent)" aria-hidden="true" />
              <span>今日の散歩とクイズ</span>
            </h2>
            <Link to="/walk" className="section-link">散歩タブ →</Link>
          </div>
          <div className="card-stack">
            {data.todayRoute && (
              <article className="card">
                <div className="chip-row" style={{ marginBottom: "6px" }}>
                  <span className="chip chip-accent">本日のコース</span>
                  <span className="chip">
                    {data.todayRoute.startAnchor === "home" ? "自宅発" : "職場発"}・約{data.todayRoute.durationMinutes}分 ({data.todayRoute.distanceKm}km)
                  </span>
                </div>
                <h3 className="serif" style={{ fontSize: "1.08rem" }}>
                  <Link to={`/route/${data.todayRoute.id}`} style={{ color: "var(--ink)" }}>
                    {data.todayRoute.title}
                  </Link>
                </h3>
                <p style={{ fontSize: "14px", marginTop: "6px" }}>{data.todayRoute.summary}</p>
              </article>
            )}

            {data.todayQuiz && (
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "6px", fontSize: "13px", color: "var(--ink-muted)" }}>
                  <HelpCircle size={14} aria-hidden="true" />
                  <span>1日1問 ご近所クイズ</span>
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

      {/* 9. 暮らしの定番への入口 */}
      {data.staples.length > 0 && (
        <section className="section-block" aria-label="暮らしの定番">
          <div className="section-head">
            <h2 className="section-title">暮らしの定番</h2>
            <Link to="/places" className="section-link">全スポット →</Link>
          </div>
          <div className="staple-grid">
            {data.staples.map((p) => (
              <Link
                key={p.id}
                to={`/place/${p.id}`}
                className="card card-interactive"
                style={{ textDecoration: "none", color: "var(--ink)", display: "block", padding: "12px 14px" }}
              >
                <div style={{ fontWeight: 700, fontSize: "14px" }}>{p.name}</div>
                <div style={{ fontSize: "12px", color: "var(--ink-muted)", marginTop: "2px" }}>
                  {p.category}
                </div>
                <div className="chip-row" style={{ marginTop: "6px" }}>
                  <WalkTimeChip walkTimes={p.walkTimes} preferredAnchor="home" compact />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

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
