import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Clock,
  Compass,
  ExternalLink,
  Heart,
  Landmark,
  Link2,
  NotebookPen,
  Tag,
  TrainFront,
  Trophy
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import type {
  ChecklistRegion,
  ChecklistSpot,
  CoupleState,
  HistoryItem,
  UserRole,
  WalkRoute
} from "../../lib/types.ts";
import { api, type PublicAreaCenters } from "../lib/api.ts";
import { buildPartnerSyncUrl } from "../lib/coupleSync.ts";
import { formatUserRole } from "../../lib/privacy.ts";
import { getLondonDateString } from "../../lib/time.ts";
import { readCache } from "../lib/storage.ts";
import { getChecklistVisual, getRouteVisual } from "../lib/visuals.ts";
import { SourceBadge } from "../components/SourceBadge.tsx";

interface CachedWalkPayload {
  routes: WalkRoute[];
  history: HistoryItem[];
  checklist: ChecklistSpot[];
  publicAreaCenters: PublicAreaCenters;
}

const REGION_META: Array<{ id: "all" | ChecklistRegion; label: string }> = [
  { id: "all", label: "すべて" },
  { id: "london-classic", label: "ロンドン定番" },
  { id: "london-around", label: "ロンドン周辺" },
  { id: "uk-daytrip", label: "イギリス日帰り" },
  { id: "uk-weekend", label: "週末・宿泊旅" }
];

type StatusFilter = "all" | "todo" | "conquered" | "want";

interface Props {
  coupleState: CoupleState | null;
  userRole: UserRole;
  onStateChange: (s: CoupleState) => void;
}

export function WalkPage({ coupleState, userRole, onStateChange }: Props) {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab");
  const initialTab: "checklist" | "routes" | "history" =
    rawTab === "routes" || rawTab === "history" || rawTab === "checklist" ? rawTab : "checklist";

  const [tab, setTab] = useState<"checklist" | "routes" | "history">(initialTab);
  const [regionFilter, setRegionFilter] = useState<"all" | ChecklistRegion>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [anchorFilter, setAnchorFilter] = useState<"all" | "home" | "office">("all");
  const [editingMemoSpotId, setEditingMemoSpotId] = useState<string | null>(null);
  const [memoDraft, setMemoDraft] = useState("");
  const [dateDraft, setDateDraft] = useState("");
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const cachedWalk = readCache<CachedWalkPayload>("walk");
  const [routes, setRoutes] = useState<WalkRoute[]>(cachedWalk?.routes ?? []);
  const [history, setHistory] = useState<HistoryItem[]>(cachedWalk?.history ?? []);
  const [checklist, setChecklist] = useState<ChecklistSpot[]>(cachedWalk?.checklist ?? []);
  const [loaded, setLoaded] = useState<boolean>(Boolean(cachedWalk));

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "routes" || t === "history" || t === "checklist") {
      setTab(t);
    }
  }, [searchParams]);

  useEffect(() => {
    api
      .getWalk()
      .then((r) => {
        setRoutes(r.routes);
        setHistory(r.history);
        setChecklist(r.checklist);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  const switchTab = (next: "checklist" | "routes" | "history") => {
    setTab(next);
    setSearchParams(next === "checklist" ? {} : { tab: next });
  };

  const progressMap = coupleState?.checklist ?? {};
  const conqueredCount = useMemo(
    () => checklist.filter((s) => progressMap[s.id]?.status === "conquered").length,
    [checklist, progressMap]
  );
  const wantCount = useMemo(
    () => checklist.filter((s) => progressMap[s.id]?.status === "want").length,
    [checklist, progressMap]
  );
  const pct = checklist.length > 0 ? Math.round((conqueredCount / checklist.length) * 100) : 0;

  const filteredSpots = useMemo(() => {
    return checklist.filter((spot) => {
      if (regionFilter !== "all" && spot.region !== regionFilter) return false;
      const st = progressMap[spot.id]?.status;
      if (statusFilter === "todo" && st === "conquered") return false;
      if (statusFilter === "conquered" && st !== "conquered") return false;
      if (statusFilter === "want" && st !== "want") return false;
      return true;
    });
  }, [checklist, regionFilter, statusFilter, progressMap]);

  const handleToggleConquered = async (spotId: string) => {
    const existing = progressMap[spotId];
    if (existing?.status === "conquered") {
      const next = await api.removeChecklist(spotId);
      onStateChange(next);
    } else {
      const next = await api.updateChecklist(spotId, {
        status: "conquered",
        visitedDate: existing?.visitedDate || getLondonDateString(),
        memo: existing?.memo,
        updatedBy: userRole
      });
      onStateChange(next);
    }
  };

  const handleToggleWant = async (spotId: string) => {
    const existing = progressMap[spotId];
    if (existing?.status === "want") {
      const next = await api.removeChecklist(spotId);
      onStateChange(next);
    } else {
      const next = await api.updateChecklist(spotId, {
        status: "want",
        visitedDate: existing?.visitedDate,
        memo: existing?.memo,
        updatedBy: userRole
      });
      onStateChange(next);
    }
  };

  const openMemoEditor = (spotId: string) => {
    const existing = progressMap[spotId];
    if (editingMemoSpotId === spotId) {
      setEditingMemoSpotId(null);
      return;
    }
    setEditingMemoSpotId(spotId);
    setMemoDraft(existing?.memo ?? "");
    setDateDraft(existing?.visitedDate ?? getLondonDateString());
  };

  const handleSaveMemo = async (spotId: string) => {
    const existing = progressMap[spotId];
    const next = await api.updateChecklist(spotId, {
      status: existing?.status ?? "conquered",
      visitedDate: dateDraft || undefined,
      memo: memoDraft.trim() || undefined,
      updatedBy: userRole
    });
    onStateChange(next);
    setEditingMemoSpotId(null);
  };

  const handleShareChecklist = async () => {
    if (!coupleState) return;
    const url = buildPartnerSyncUrl(coupleState);
    try {
      if (navigator.share) {
        await navigator.share({
          title: "ご近所ポータル 攻略リスト同期",
          text: `イギリス・ロンドン攻略進捗（${conqueredCount}/${checklist.length} 攻略済）を共有します。`,
          url
        });
        setSyncNotice("香織へ同期リンクを共有しました");
        return;
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
    }
    try {
      await navigator.clipboard?.writeText(url);
      setSyncNotice("同期リンクをコピーしました（LINE等に貼り付けて共有できます）");
    } catch {
      setSyncNotice(url);
    }
  };

  const filteredRoutes = routes.filter((r) => anchorFilter === "all" || r.startAnchor === anchorFilter);

  return (
    <main className="app-shell" style={{ paddingTop: "14px", paddingBottom: "24px" }}>
      <h1 className="serif" style={{ fontSize: "1.45rem", marginBottom: "10px" }}>
        イギリス攻略・散歩・歴史
      </h1>

      <div className="seg-tabs" role="tablist" aria-label="コンテンツ切替">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "checklist"}
          className={`seg-tab ${tab === "checklist" ? "active" : ""}`}
          onClick={() => switchTab("checklist")}
        >
          <Trophy size={15} />
          <span>攻略リスト</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "routes"}
          className={`seg-tab ${tab === "routes" ? "active" : ""}`}
          onClick={() => switchTab("routes")}
        >
          <Compass size={15} />
          <span>散歩コース</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "history"}
          className={`seg-tab ${tab === "history" ? "active" : ""}`}
          onClick={() => switchTab("history")}
        >
          <Landmark size={15} />
          <span>歴史年表</span>
        </button>
      </div>

      {tab === "checklist" && (
        <section style={{ marginTop: "14px" }} aria-label="イギリス・ロンドン攻略チェックリスト">
          <div className="card" style={{ marginBottom: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "8px" }}>
              <div>
                <div className="small-caps">香織と埋める イギリス・ロンドン攻略リスト</div>
                <div style={{ fontSize: "1.2rem", fontWeight: 700, marginTop: "2px" }}>
                  攻略済 <span style={{ color: "var(--accent)" }}>{conqueredCount}</span> / {checklist.length} スポット ({pct}%)
                </div>
                <div style={{ fontSize: "12.5px", color: "var(--ink-muted)", marginTop: "2px" }}>
                  行きたいマーク: {wantCount}件 ・ 各スポットに混雑回避のベスト時期＆時間帯つき
                </div>
              </div>
              {coupleState && (
                <button type="button" className="btn" onClick={handleShareChecklist} style={{ minHeight: "38px", padding: "0 12px", fontSize: "12.5px" }}>
                  <Link2 size={14} aria-hidden="true" />
                  <span>2人の攻略状況を共有</span>
                </button>
              )}
            </div>

            <div className="progress-bar-track" style={{ marginTop: "10px" }}>
              <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
            </div>

            <div className="chip-row" style={{ marginTop: "10px" }}>
              {REGION_META.filter((r) => r.id !== "all").map((reg) => {
                const inReg = checklist.filter((s) => s.region === reg.id);
                const doneInReg = inReg.filter((s) => progressMap[s.id]?.status === "conquered").length;
                return (
                  <span key={reg.id} className="chip">
                    {reg.label}: <strong>{doneInReg}/{inReg.length}</strong>
                  </span>
                );
              })}
            </div>

            {syncNotice && (
              <p style={{ marginTop: "8px", fontSize: "12.5px", color: "var(--ok)" }}>{syncNotice}</p>
            )}
          </div>

          <div className="filter-scroll" aria-label="地域フィルター">
            {REGION_META.map((reg) => (
              <button
                key={reg.id}
                type="button"
                className={`filter-btn ${regionFilter === reg.id ? "active" : ""}`}
                onClick={() => setRegionFilter(reg.id)}
              >
                {reg.label}
              </button>
            ))}
          </div>

          <div className="filter-scroll" aria-label="攻略状態フィルター" style={{ marginBottom: "8px" }}>
            {[
              { id: "all", label: "すべて" },
              { id: "todo", label: "未攻略" },
              { id: "conquered", label: `攻略済 (${conqueredCount})` },
              { id: "want", label: `行きたい (${wantCount})` }
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                className={`filter-btn ${statusFilter === st.id ? "active" : ""}`}
                onClick={() => setStatusFilter(st.id as StatusFilter)}
              >
                {st.label}
              </button>
            ))}
          </div>

          {!loaded && checklist.length === 0 ? (
            <div className="card">攻略スポットを読み込み中...</div>
          ) : filteredSpots.length === 0 ? (
            <div className="card">
              <p style={{ fontSize: "14px", color: "var(--ink-muted)" }}>
                この条件に一致するスポットがありません。フィルターを切り替えてご覧ください。
              </p>
            </div>
          ) : (
            <div className="outing-grid">
              {filteredSpots.map((spot) => {
                const vis = getChecklistVisual(spot);
                const progress = progressMap[spot.id];
                const isConquered = progress?.status === "conquered";
                const isWant = progress?.status === "want";
                const regLabel = REGION_META.find((r) => r.id === spot.region)?.label ?? "";
                const isEditing = editingMemoSpotId === spot.id;

                return (
                  <article
                    key={spot.id}
                    className="card visual-card"
                    style={isConquered ? { borderColor: "color-mix(in srgb, var(--ok) 45%, var(--border))" } : undefined}
                  >
                    {vis ? (
                      <div className="visual-thumb-wrap">
                        <img src={vis.src} alt={vis.alt} className="visual-thumb" loading="lazy" />
                        <div className="visual-thumb-badges">
                          <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                            <span className="thumb-pill thumb-pill-gold">{regLabel}</span>
                            <span className="thumb-pill">{spot.areaTag}</span>
                          </div>
                          {isConquered && (
                            <span className="thumb-pill" style={{ background: "rgba(38, 92, 66, 0.92)" }}>
                              攻略済 ✓
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="editorial-card-head">
                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                          <span className="chip chip-gold">{regLabel}</span>
                          <span className="chip">{spot.areaTag}</span>
                        </div>
                        {isConquered && <span className="chip chip-ok">攻略済 ✓</span>}
                      </div>
                    )}

                    <div className="visual-card-body">
                      <h2 className="serif" style={{ fontSize: "1.15rem", lineHeight: 1.3 }}>
                        {spot.name}
                      </h2>
                      <div style={{ fontSize: "12px", color: "var(--ink-muted)", marginTop: "2px" }}>
                        {spot.nameEn}
                      </div>

                      <div className="chip-row" style={{ marginTop: "7px" }}>
                        <span className="chip chip-walk">
                          <TrainFront size={12} aria-hidden="true" />
                          <span>{spot.accessNote}</span>
                        </span>
                      </div>

                      <p style={{ fontSize: "13.5px", color: "var(--ink-muted)", marginTop: "8px" }}>
                        {spot.summary}
                      </p>

                      {/* ゆっくり回るベストシーズン＆時間帯 */}
                      <div className="crowd-tip-box" style={{ marginTop: "9px" }}>
                        <div style={{ fontWeight: 700, fontSize: "12px", color: "var(--accent)", marginBottom: "3px", display: "flex", alignItems: "center", gap: "5px" }}>
                          <Clock size={13} aria-hidden="true" />
                          <span>ゆっくり回るコツ</span>
                        </div>
                        <div><strong>ベスト時期:</strong> {spot.bestSeason}</div>
                        <div><strong>おすすめ時間:</strong> {spot.bestTimeOfDay}</div>
                        <div><strong>所要目安:</strong> {spot.durationHint}</div>
                      </div>

                      {spot.savingTip && (
                        <div style={{ marginTop: "7px", fontSize: "12px", color: "var(--ok)", display: "flex", alignItems: "flex-start", gap: "5px" }}>
                          <Tag size={13} style={{ marginTop: "2px", flexShrink: 0 }} aria-hidden="true" />
                          <span>{spot.savingTip}</span>
                        </div>
                      )}

                      {progress && (progress.visitedDate || progress.memo) && (
                        <div
                          style={{
                            marginTop: "8px",
                            padding: "7px 9px",
                            borderRadius: "var(--radius-sm)",
                            background: "var(--surface-muted)",
                            fontSize: "12px"
                          }}
                        >
                          <div style={{ fontWeight: 600 }}>
                            {formatUserRole(progress.updatedBy)}の記録
                            {progress.visitedDate ? ` (${progress.visitedDate})` : ""}
                          </div>
                          {progress.memo && <div style={{ marginTop: "2px" }}>{progress.memo}</div>}
                        </div>
                      )}

                      {/* 攻略ボタン行 */}
                      <div style={{ marginTop: "auto", paddingTop: "10px", display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" }}>
                        <button
                          type="button"
                          className={`stamp-btn ${isConquered ? "conquered" : ""}`}
                          onClick={() => handleToggleConquered(spot.id)}
                          aria-pressed={isConquered}
                        >
                          <Check size={14} aria-hidden="true" />
                          <span>{isConquered ? "攻略済 ✓" : "攻略チェック"}</span>
                        </button>

                        <button
                          type="button"
                          className={`stamp-btn ${isWant ? "want" : ""}`}
                          onClick={() => handleToggleWant(spot.id)}
                          aria-pressed={isWant}
                        >
                          <Heart size={14} fill={isWant ? "currentColor" : "none"} aria-hidden="true" />
                          <span>行きたい</span>
                        </button>

                        <button
                          type="button"
                          className="stamp-btn"
                          onClick={() => openMemoEditor(spot.id)}
                          aria-expanded={isEditing}
                        >
                          <NotebookPen size={14} aria-hidden="true" />
                          <span>メモ</span>
                        </button>

                        <a
                          href={spot.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ marginLeft: "auto", fontSize: "12.5px", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "3px" }}
                        >
                          <span>公式</span>
                          <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      </div>

                      {isEditing && (
                        <div style={{ marginTop: "10px", paddingTop: "10px", borderTop: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: "8px" }}>
                          <label style={{ fontSize: "12px", color: "var(--ink-muted)" }}>
                            行った日:
                            <input
                              type="date"
                              className="input-field"
                              style={{ minHeight: "36px", marginTop: "4px", padding: "4px 8px", fontSize: "13px" }}
                              value={dateDraft}
                              onChange={(e) => setDateDraft(e.target.value)}
                            />
                          </label>
                          <textarea
                            className="textarea-field"
                            style={{ minHeight: "64px", fontSize: "13px" }}
                            value={memoDraft}
                            onChange={(e) => setMemoDraft(e.target.value)}
                            placeholder="例: 平日の9時前到着で待ちゼロ！近くのカフェも良かった"
                          />
                          <div style={{ display: "flex", gap: "8px" }}>
                            <button type="button" className="btn btn-primary" style={{ minHeight: "36px", fontSize: "13px" }} onClick={() => handleSaveMemo(spot.id)}>
                              記録を保存
                            </button>
                            <button type="button" className="btn" style={{ minHeight: "36px", fontSize: "13px" }} onClick={() => setEditingMemoSpotId(null)}>
                              閉じる
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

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
                  {vis ? (
                    <Link to={`/route/${r.id}`} className="visual-thumb-wrap" aria-hidden="true" tabIndex={-1}>
                      <img src={vis.src} alt={vis.alt} className="visual-thumb" loading="lazy" />
                      <div className="visual-thumb-badges">
                        <span className="thumb-pill thumb-pill-gold">{r.startAnchor === "home" ? "自宅発" : "職場発"}</span>
                        <span className="thumb-pill">約{r.durationMinutes}分 / {r.distanceKm}km</span>
                      </div>
                    </Link>
                  ) : (
                    <div className="editorial-card-head">
                      <span className="chip chip-gold">{r.startAnchor === "home" ? "自宅発" : "職場発"}</span>
                      <span className="chip">約{r.durationMinutes}分 / {r.distanceKm}km</span>
                    </div>
                  )}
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
    </main>
  );
}
