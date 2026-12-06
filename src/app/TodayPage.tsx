import { useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  CalendarDays,
  Cloud,
  CloudRain,
  Coffee,
  Compass,
  Sparkles,
  Store,
  Sun,
  Tag,
  Trophy
} from "lucide-react";
import { Link } from "react-router-dom";
import type { AreaId, CoupleState, UserRole } from "../../lib/types.ts";
import { api, type TodayPayload } from "../lib/api.ts";
import { formatLondonDateTime } from "../../lib/time.ts";
import {
  getChecklistVisual,
  getEventVisual,
  getOpeningVisual,
  getRouteVisual
} from "../lib/visuals.ts";
import { AlertBanner } from "../components/AlertBanner.tsx";
import { CommuteChips } from "../components/CommuteChips.tsx";
import { EventCard } from "../components/EventCard.tsx";
import { PlaceCard } from "../components/PlaceCard.tsx";
import { SourceBadge } from "../components/SourceBadge.tsx";
import { WalkTimeChip } from "../components/WalkTimeChip.tsx";
import { WeatherCard } from "../components/WeatherCard.tsx";

interface ContentProps {
  data: TodayPayload;
  coupleState?: CoupleState | null;
  userRole?: UserRole;
  onToggleSaveEvent?: (eventId: string) => void;
  onToggleSavePlace?: (placeId: string) => void;
}

export function TodayContent({
  data,
  coupleState,
  onToggleSaveEvent,
  onToggleSavePlace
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

  const checklistProgressMap = coupleState?.checklist ?? {};
  const conqueredCount = Object.values(checklistProgressMap).filter((c) => c.status === "conquered").length;
  const checklistTotal = data.checklistTotal ?? 0;
  const checklistPct = checklistTotal > 0 ? Math.round((conqueredCount / checklistTotal) * 100) : 0;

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
              <div className="hero-date">
                {data.londonDateHeader} · {data.weather.todaySummaryJa} {data.weather.tempMaxC}°/{data.weather.tempMinC}°C
              </div>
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

      {/* 2. 今日のお楽しみクイック入口（お得・攻略・カフェ・天気） */}
      <section className="glance-strip" aria-label="今日のお楽しみクイック案内">
        {data.featuredDeals && data.featuredDeals.length > 0 ? (
          <Link to="/events?tab=deals" className="glance-pill">
            <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", minWidth: 0, flex: 1 }}>
              <Tag size={18} color="var(--accent)" aria-hidden="true" style={{ flexShrink: 0 }} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>
                <strong>{data.featuredDeals[0].badge}</strong> · {data.featuredDeals[0].title}
              </span>
            </span>
            <span style={{ fontSize: "12px", color: "var(--accent)", whiteSpace: "nowrap", flexShrink: 0 }}>お得へ →</span>
          </Link>
        ) : (
          <Link to="/places?view=cafes" className="glance-pill">
            <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", minWidth: 0, flex: 1 }}>
              <Coffee size={18} color="var(--accent)" aria-hidden="true" style={{ flexShrink: 0 }} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>
                <strong>近く＆寄り道カフェ特集</strong> · ホッと一息できる名店へ
              </span>
            </span>
            <span style={{ fontSize: "12px", color: "var(--accent)", whiteSpace: "nowrap", flexShrink: 0 }}>探す →</span>
          </Link>
        )}

        {checklistTotal > 0 ? (
          <Link to="/walk?tab=checklist" className="glance-pill">
            <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", minWidth: 0, flex: 1 }}>
              <Trophy size={18} color="var(--accent)" aria-hidden="true" style={{ flexShrink: 0 }} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>
                <strong>英国攻略リスト</strong> {conqueredCount}/{checklistTotal} 攻略済 · 次はどこへ？
              </span>
            </span>
            <span style={{ fontSize: "12px", color: "var(--accent)", whiteSpace: "nowrap", flexShrink: 0 }}>攻略へ →</span>
          </Link>
        ) : (
          <a href="#weather-commute-section" className="glance-pill">
            <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", minWidth: 0, flex: 1 }}>
              <WeatherSmallIcon size={18} color="var(--accent)" aria-hidden="true" style={{ flexShrink: 0 }} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>
                <strong>{data.weather.todaySummaryJa}</strong> {data.weather.tempMaxC}°/{data.weather.tempMinC}°C · {rainLikely ? "傘があると安心" : "おでかけ日和"}
              </span>
            </span>
            <span style={{ fontSize: "12px", color: "var(--accent)", whiteSpace: "nowrap", flexShrink: 0 }}>天気 ↓</span>
          </a>
        )}
      </section>

      {/* 3. 今行きたいピックアップ（ご近所〜ロンドン近郊・日帰り） */}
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
              { id: "london", label: "ロンドン・近郊" }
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
              const areaBadge = ev.area === "home" ? "自宅周辺" : ev.area === "office" ? "職場周辺" : "ロンドン・近郊";
              return (
                <article key={ev.id} className="card card-interactive visual-card carousel-card">
                  {vis ? (
                    <Link to={`/event/${ev.id}`} className="visual-thumb-wrap" aria-hidden="true" tabIndex={-1}>
                      <img src={vis.src} alt={vis.alt} className="visual-thumb" loading="lazy" />
                      <div className="visual-thumb-badges">
                        <span className="thumb-pill thumb-pill-gold">{areaBadge}</span>
                        {ev.ticketNote?.includes("無料") && <span className="thumb-pill">無料あり</span>}
                      </div>
                    </Link>
                  ) : (
                    <div className="editorial-card-head">
                      <span className="chip chip-gold">{areaBadge}</span>
                      {ev.ticketNote?.includes("無料") && <span className="chip chip-ok">無料あり</span>}
                    </div>
                  )}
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

      {/* 4. 電車・飛行機のお得＆耳よりセール */}
      {(data.featuredDeals?.length ?? 0) > 0 && (
        <section className="section-block" aria-label="お得・旅セール">
          <div className="section-head">
            <h2 className="section-title">
              <Tag size={18} color="var(--accent)" aria-hidden="true" />
              <span>電車・飛行機のお得＆耳より</span>
            </h2>
            <Link to="/events?tab=deals" className="section-link">すべて見る →</Link>
          </div>
          <div className="outing-grid">
            {data.featuredDeals!.map((deal) => (
              <article key={deal.id} className="card" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <div className="chip-row">
                  <span className="deal-badge">{deal.badge}</span>
                  {deal.isLiveFeed && <span className="chip chip-gold">最新速報</span>}
                </div>
                <h3 className="serif" style={{ fontSize: "1.05rem", lineHeight: 1.35 }}>{deal.title}</h3>
                <p className="line-clamp-2" style={{ fontSize: "13px", color: "var(--ink-muted)" }}>{deal.summary}</p>
                <div style={{ marginTop: "auto", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", paddingTop: "4px" }}>
                  <span style={{ fontSize: "11.5px", color: "var(--ink-muted)" }}>{deal.validUntilLabel ?? ""}</span>
                  <a href={deal.officialUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: "12.5px", fontWeight: 600 }}>
                    詳細を見る ↗
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 5. 今日と今夜の近所イベント（空なら非表示） */}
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

      {/* 6. 今週末の目玉（空なら非表示） */}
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

      {/* 7. 近く＆寄り道スペシャルティカフェ特集 */}
      {(data.featuredCafes?.length ?? 0) > 0 && (
        <section className="section-block" aria-label="おすすめカフェ">
          <div className="section-head">
            <h2 className="section-title">
              <Coffee size={18} color="var(--accent)" aria-hidden="true" />
              <span>近く＆寄り道カフェ特集</span>
            </h2>
            <Link to="/places?view=cafes" className="section-link">カフェ一覧 →</Link>
          </div>
          <div className="outing-grid">
            {data.featuredCafes!.map((cafe) => (
              <PlaceCard
                key={cafe.id}
                place={cafe}
                preferredAnchor={cafe.area === "office" ? "office" : (coupleState?.defaultAnchor ?? "home")}
                savedEntry={savedMap.get(`place:${cafe.id}`)}
                visitedEntry={coupleState?.visited[cafe.id]}
                onToggleSave={onToggleSavePlace}
              />
            ))}
          </div>
        </section>
      )}

      {/* 8. 最近オープンした話題の新店（空なら非表示） */}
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
                  {vis ? (
                    <div className="visual-thumb-wrap">
                      <img src={vis.src} alt={vis.alt} className="visual-thumb" loading="lazy" />
                      <div className="visual-thumb-badges">
                        <span className="thumb-pill thumb-pill-gold">話題の新店</span>
                        <span className="thumb-pill">{op.category}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="editorial-card-head">
                      <span className="chip chip-gold">話題の新店</span>
                      <span className="chip">{op.category}</span>
                    </div>
                  )}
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

      {/* 9. 香織とのイギリス・ロンドン攻略＆お散歩 */}
      {(checklistTotal > 0 || data.todayRoute) && (
        <section className="section-block" aria-label="イギリス・ロンドン攻略">
          <div className="section-head">
            <h2 className="section-title">
              <Trophy size={18} color="var(--accent)" aria-hidden="true" />
              <span>香織と埋める 英国攻略＆お散歩</span>
            </h2>
            <Link to="/walk" className="section-link">攻略リストへ →</Link>
          </div>
          <div className="card-stack">
            {checklistTotal > 0 && (
              <article className="card visual-card">
                {data.featuredChecklistSpot && (() => {
                  const spot = data.featuredChecklistSpot;
                  const vis = getChecklistVisual(spot);
                  return vis ? (
                    <Link to="/walk?tab=checklist" className="visual-thumb-wrap" aria-hidden="true" tabIndex={-1}>
                      <img src={vis.src} alt={vis.alt} className="visual-thumb" loading="lazy" />
                      <div className="visual-thumb-badges">
                        <span className="thumb-pill thumb-pill-gold">今日の攻略スポット</span>
                        <span className="thumb-pill">{spot.areaTag}</span>
                      </div>
                    </Link>
                  ) : (
                    <div className="editorial-card-head">
                      <span className="chip chip-gold">今日の攻略スポット</span>
                      <span className="chip">{spot.areaTag}</span>
                    </div>
                  );
                })()}
                <div className="visual-card-body">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
                    <span className="small-caps">2人の攻略進捗</span>
                    <span style={{ fontWeight: 700, fontSize: "14px", color: "var(--accent)" }}>
                      {conqueredCount} / {checklistTotal} 攻略済 ({checklistPct}%)
                    </span>
                  </div>
                  <div className="progress-bar-track" style={{ marginBottom: "10px" }}>
                    <div className="progress-bar-fill" style={{ width: `${checklistPct}%` }} />
                  </div>

                  {data.featuredChecklistSpot && (
                    <>
                      <h3 className="serif" style={{ fontSize: "1.12rem" }}>
                        {data.featuredChecklistSpot.name}
                        <span style={{ fontSize: "12.5px", color: "var(--ink-muted)", fontWeight: 400, marginLeft: "6px" }}>
                          ({data.featuredChecklistSpot.nameEn})
                        </span>
                      </h3>
                      <div className="crowd-tip-box" style={{ marginTop: "8px" }}>
                        <div><strong>おすすめ時期:</strong> {data.featuredChecklistSpot.bestSeason}</div>
                        <div><strong>穴場の時間帯:</strong> {data.featuredChecklistSpot.bestTimeOfDay}</div>
                      </div>
                    </>
                  )}
                  <div style={{ marginTop: "10px" }}>
                    <Link to="/walk?tab=checklist" className="btn btn-primary" style={{ width: "100%" }}>
                      <Trophy size={16} aria-hidden="true" />
                      <span>30スポットの攻略チェックリストを開く</span>
                    </Link>
                  </div>
                </div>
              </article>
            )}

            {data.todayRoute && (() => {
              const routeVis = getRouteVisual(data.todayRoute);
              return (
                <article className="card card-interactive visual-card">
                  {routeVis ? (
                    <Link to={`/route/${data.todayRoute.id}`} className="visual-thumb-wrap" aria-hidden="true" tabIndex={-1} style={{ maxHeight: "150px" }}>
                      <img src={routeVis.src} alt={routeVis.alt} className="visual-thumb" loading="lazy" />
                      <div className="visual-thumb-badges">
                        <span className="thumb-pill thumb-pill-gold">本日の歴史さんぽ</span>
                        <span className="thumb-pill">
                          {data.todayRoute.startAnchor === "home" ? "自宅発" : "職場発"} · 約{data.todayRoute.durationMinutes}分 ({data.todayRoute.distanceKm}km)
                        </span>
                      </div>
                    </Link>
                  ) : (
                    <div className="editorial-card-head">
                      <span className="chip chip-gold">本日の歴史さんぽ</span>
                      <span className="chip">
                        {data.todayRoute.startAnchor === "home" ? "自宅発" : "職場発"} · 約{data.todayRoute.durationMinutes}分 ({data.todayRoute.distanceKm}km)
                      </span>
                    </div>
                  )}
                  <div className="visual-card-body">
                    <h3 className="serif" style={{ fontSize: "1.08rem", display: "flex", alignItems: "center", gap: "6px" }}>
                      <Compass size={16} color="var(--accent)" aria-hidden="true" />
                      <Link to={`/route/${data.todayRoute.id}`} style={{ color: "var(--ink)" }}>
                        {data.todayRoute.title}
                      </Link>
                    </h3>
                    <p style={{ fontSize: "13px", color: "var(--ink-muted)", marginTop: "4px" }}>
                      {data.todayRoute.summary}
                    </p>
                  </div>
                </article>
              );
            })()}
          </div>
        </section>
      )}

      {/* 10. おでかけ前の天気・路線・お知らせまとめ */}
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

  const handleToggleSavePlace = async (placeId: string) => {
    const existing = coupleState?.saved.find((s) => s.targetType === "place" && s.targetId === placeId);
    const next = existing
      ? await api.removeFavorite("place", placeId)
      : await api.saveFavorite({ targetId: placeId, targetType: "place", savedBy: userRole, priority: "medium" });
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
      onToggleSavePlace={handleToggleSavePlace}
    />
  );
}
