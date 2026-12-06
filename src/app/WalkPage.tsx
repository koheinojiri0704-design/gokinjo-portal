import { useEffect, useState } from "react";
import { BookOpen, Compass, HelpCircle, Landmark } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import type { CoupleState, HistoryItem, QuizItem, WalkRoute } from "../../lib/types.ts";
import { api, type PublicAreaCenters } from "../lib/api.ts";
import { readCache } from "../lib/storage.ts";
import { getRouteVisual } from "../lib/visuals.ts";
import { QuizCard } from "../components/QuizCard.tsx";
import { SourceBadge } from "../components/SourceBadge.tsx";

interface CachedWalkPayload {
  routes: WalkRoute[];
  history: HistoryItem[];
  quiz: QuizItem[];
  todayQuiz: QuizItem | null;
  publicAreaCenters: PublicAreaCenters;
}

interface Props {
  coupleState: CoupleState | null;
  onStateChange: (s: CoupleState) => void;
}

export function WalkPage({ coupleState, onStateChange }: Props) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get("tab") as "routes" | "history" | "quiz") || "routes";
  const [tab, setTab] = useState<"routes" | "history" | "quiz">(initialTab);
  const [anchorFilter, setAnchorFilter] = useState<"all" | "home" | "office">("all");
  const [showArchiveQuiz, setShowArchiveQuiz] = useState(false);

  const cachedWalk = readCache<CachedWalkPayload>("walk");
  const [routes, setRoutes] = useState<WalkRoute[]>(cachedWalk?.routes ?? []);
  const [history, setHistory] = useState<HistoryItem[]>(cachedWalk?.history ?? []);
  const [quiz, setQuiz] = useState<QuizItem[]>(cachedWalk?.quiz ?? []);
  const [todayQuiz, setTodayQuiz] = useState<QuizItem | null>(cachedWalk?.todayQuiz ?? null);
  const [loaded, setLoaded] = useState<boolean>(Boolean(cachedWalk));

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "routes" || t === "history" || t === "quiz") setTab(t);
  }, [searchParams]);

  useEffect(() => {
    api.getWalk().then((r) => {
      setRoutes(r.routes);
      setHistory(r.history);
      setQuiz(r.quiz);
      setTodayQuiz(r.todayQuiz);
      setLoaded(true);
    }).catch(() => {});
  }, []);

  const switchTab = (next: "routes" | "history" | "quiz") => {
    setTab(next);
    setSearchParams(next === "routes" ? {} : { tab: next });
  };

  const handleAnswered = async (quizId: string, correct: boolean) => {
    if (coupleState) {
      const answeredIds = coupleState.quiz.answeredIds.includes(quizId)
        ? coupleState.quiz.answeredIds
        : [...coupleState.quiz.answeredIds, quizId];
      const correctIds =
        correct && !coupleState.quiz.correctIds.includes(quizId)
          ? [...coupleState.quiz.correctIds, quizId]
          : coupleState.quiz.correctIds;
      onStateChange({
        ...coupleState,
        quiz: { ...coupleState.quiz, answeredIds, correctIds }
      });
    }
    const next = await api.recordQuizAnswer(quizId, correct);
    onStateChange(next);
  };

  const filteredRoutes = routes.filter((r) => anchorFilter === "all" || r.startAnchor === anchorFilter);
  const answeredCount = coupleState?.quiz.answeredIds.length ?? 0;
  const correctCount = coupleState?.quiz.correctIds.length ?? 0;

  return (
    <main className="app-shell" style={{ paddingTop: "14px", paddingBottom: "24px" }}>
      <h1 className="serif" style={{ fontSize: "1.45rem", marginBottom: "10px" }}>
        散歩・歴史年表・クイズ
      </h1>

      <div className="seg-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "routes"} className={`seg-tab ${tab === "routes" ? "active" : ""}`} onClick={() => switchTab("routes")}>
          <Compass size={15} />
          <span>散歩コース</span>
        </button>
        <button type="button" role="tab" aria-selected={tab === "history"} className={`seg-tab ${tab === "history" ? "active" : ""}`} onClick={() => switchTab("history")}>
          <Landmark size={15} />
          <span>歴史年表</span>
        </button>
        <button type="button" role="tab" aria-selected={tab === "quiz"} className={`seg-tab ${tab === "quiz" ? "active" : ""}`} onClick={() => switchTab("quiz")}>
          <HelpCircle size={15} />
          <span>クイズ</span>
        </button>
      </div>

      {tab === "routes" && (
        <section style={{ marginTop: "12px" }}>
          <div className="filter-scroll" style={{ marginBottom: "8px" }}>
            {[
              { id: "all", label: "すべて" },
              { id: "home", label: "自宅発" },
              { id: "office", label: "職場発" }
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                className={`filter-btn ${anchorFilter === f.id ? "active" : ""}`}
                onClick={() => setAnchorFilter(f.id as "all" | "home" | "office")}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="outing-grid">
            {filteredRoutes.map((r) => {
              const vis = getRouteVisual(r);
              return (
                <article key={r.id} className="card card-interactive visual-card">
                  <Link to={`/route/${r.id}`} className="visual-thumb-wrap" aria-hidden="true" tabIndex={-1}>
                    <img src={vis.src} alt={vis.alt} className="visual-thumb" loading="lazy" />
                    <div className="visual-thumb-badges">
                      <span className="thumb-pill thumb-pill-gold">{r.startAnchor === "home" ? "自宅発" : "職場発"}</span>
                      <span className="thumb-pill">約{r.durationMinutes}分 / {r.distanceKm}km</span>
                    </div>
                  </Link>
                  <div className="visual-card-body">
                    {r.season && (
                      <div className="chip-row" style={{ marginBottom: "6px" }}>
                        <span className="chip chip-ok">{r.season}</span>
                      </div>
                    )}
                    <h2 className="serif" style={{ fontSize: "1.12rem", lineHeight: 1.3 }}>
                      <Link to={`/route/${r.id}`} style={{ color: "var(--ink)" }}>
                        {r.title}
                      </Link>
                    </h2>
                    <p className="line-clamp-2" style={{ fontSize: "13.5px", color: "var(--ink-muted)", marginTop: "6px" }}>{r.summary}</p>
                    <div style={{ marginTop: "auto", paddingTop: "9px", fontSize: "12.5px", color: "var(--ink-muted)" }}>
                      立ち寄り {r.stops.length} ヶ所 ・{" "}
                      <Link to={`/route/${r.id}`} style={{ fontWeight: 600 }}>歩きながらガイドを開く →</Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {tab === "history" && (
        <section style={{ marginTop: "14px" }}>
          <p style={{ fontSize: "13px", color: "var(--ink-muted)", marginBottom: "12px" }}>
            ローマ時代のロンディニウムから 2026 年の London Museum Smithfield 開館まで、自宅と職場の徒歩圏に刻まれた歴史です。
          </p>
          <div className="card-stack">
            {history.map((h) => (
              <article key={h.id} className="card">
                <div className="chip-row" style={{ marginBottom: "6px" }}>
                  <span className="chip chip-accent">{h.era}</span>
                  <span className="chip">{h.yearLabel}</span>
                </div>
                <h2 className="serif" style={{ fontSize: "1.1rem" }}>{h.title}</h2>
                <p style={{ fontSize: "14px", marginTop: "6px" }}>{h.summary}</p>
                {h.relatedPlaceId && (
                  <div style={{ marginTop: "8px", fontSize: "13px" }}>
                    <Link to={`/place/${h.relatedPlaceId}`} style={{ fontWeight: 600 }}>
                      今行ける場所: {h.relatedPlaceName || "詳細を見る"} →
                    </Link>
                  </div>
                )}
                <div style={{ marginTop: "8px" }}>
                  <SourceBadge sources={h.sources} />
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === "quiz" && (
        <section style={{ marginTop: "14px" }}>
          <div className="card" style={{ marginBottom: "14px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
            <div>
              <div className="small-caps">ご近所クイズ成績</div>
              <div style={{ fontSize: "16px", fontWeight: 700, marginTop: "2px" }}>
                正解数: {correctCount} / {answeredCount} 問（{loaded ? `全 ${quiz.length} 問収録` : "読込中..."}）
              </div>
            </div>
            <button type="button" className="btn" onClick={() => setShowArchiveQuiz((v) => !v)}>
              <BookOpen size={16} />
              <span>{showArchiveQuiz ? "今日の1問だけ表示" : "全問アーカイブを見る"}</span>
            </button>
          </div>

          {!showArchiveQuiz && todayQuiz && (
            <div style={{ marginBottom: "16px" }}>
              <div className="small-caps" style={{ marginBottom: "6px" }}>本日の1問</div>
              <QuizCard
                quiz={todayQuiz}
                alreadyCorrect={coupleState?.quiz.correctIds.includes(todayQuiz.id)}
                onAnswered={handleAnswered}
              />
            </div>
          )}

          {showArchiveQuiz && (
            <div className="card-stack">
              {quiz.map((q) => (
                <QuizCard
                  key={q.id}
                  quiz={q}
                  alreadyCorrect={coupleState?.quiz.correctIds.includes(q.id)}
                  onAnswered={handleAnswered}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
