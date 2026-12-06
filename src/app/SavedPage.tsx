import { useEffect, useMemo, useState } from "react";
import { Bookmark, Check, Download, Link2, Share2, Trash2, Trophy, User } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import type { ChecklistSpot, CoupleState, EventItem, Place, PriorityLevel, UserRole } from "../../lib/types.ts";
import { api } from "../lib/api.ts";
import { buildAppShareUrl, buildPartnerSyncUrl } from "../lib/coupleSync.ts";
import { buildSafeShareText, formatUserRole } from "../../lib/privacy.ts";
import { formatLondonDateTime } from "../../lib/time.ts";
import { ShareTextModal } from "../components/ShareTextModal.tsx";
import { WalkTimeChip } from "../components/WalkTimeChip.tsx";

interface Props {
  coupleState: CoupleState | null;
  userRole: UserRole;
  onUserRoleChange: (r: UserRole) => void;
  onStateChange: (s: CoupleState) => void;
}

export function SavedPage({ coupleState, userRole, onUserRoleChange, onStateChange }: Props) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<"saved" | "visited">("saved");
  const [places, setPlaces] = useState<Place[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [checklistSpots, setChecklistSpots] = useState<ChecklistSpot[]>([]);
  const [showShare, setShowShare] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  useEffect(() => {
    api.getPlaces().then((r) => setPlaces(r.places)).catch(() => {});
    api.getEvents().then((r) => setEvents(r.events)).catch(() => {});
    api.getChecklist().then((r) => setChecklistSpots(r.spots)).catch(() => {});
  }, []);

  useEffect(() => {
    const syncToken = searchParams.get("sync");
    if (!syncToken) return;
    api
      .mergePartnerSync(syncToken)
      .then((res) => {
        if (res) {
          onStateChange(res.state);
          setSyncMessage(
            `パートナーの記録を統合しました（行きたい +${res.addedSaved}件 / 行った +${res.addedVisited}件 / 攻略リスト +${res.addedChecklist}件）`
          );
        } else {
          setSyncMessage("同期リンクの読み込みに失敗しました（リンク全体がコピーされているか確認してください）");
        }
        setSearchParams({}, { replace: true });
      })
      .catch(() => {});
  }, [searchParams, setSearchParams, onStateChange]);

  const placeMap = useMemo(() => new Map(places.map((p) => [p.id, p])), [places]);
  const eventMap = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);
  const spotMap = useMemo(() => new Map(checklistSpots.map((s) => [s.id, s])), [checklistSpots]);

  const savedList = coupleState?.saved ?? [];
  const visitedList = Object.values(coupleState?.visited ?? {}).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  const conqueredChecklist = Object.values(coupleState?.checklist ?? {})
    .filter((c) => c.status === "conquered")
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  const handleUpdatePlan = async (
    targetType: "place" | "event",
    targetId: string,
    savedBy: UserRole,
    priority: PriorityLevel,
    plannedDate?: string
  ) => {
    const next = await api.saveFavorite({ targetType, targetId, savedBy, priority, plannedDate });
    onStateChange(next);
  };

  const handleRemove = async (targetType: "place" | "event", targetId: string) => {
    const next = await api.removeFavorite(targetType, targetId);
    onStateChange(next);
  };

  const shareUrlWithFallback = async (url: string, title: string, text: string, label: string) => {
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        setSyncMessage(`${label}を共有しました`);
        return;
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
    }
    try {
      await navigator.clipboard?.writeText(url);
      setSyncMessage(`${label}をコピーしました（LINE等にそのまま貼り付けて送れます）`);
    } catch {
      setSyncMessage(url);
    }
  };

  const shareText = buildSafeShareText(savedList, places, events);
  const visitedTotalCount = visitedList.length + conqueredChecklist.length;

  return (
    <main className="app-shell" style={{ paddingTop: "14px", paddingBottom: "24px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "10px" }}>
        <h1 className="serif" style={{ fontSize: "1.45rem" }}>
          夫婦共有・保存リスト
        </h1>

        <div className="chip-row" aria-label="利用者の切替">
          <User size={15} color="var(--ink-muted)" />
          <button
            type="button"
            className={`filter-btn ${userRole === "husband" ? "active" : ""}`}
            style={{ minHeight: "34px", padding: "0 11px", fontSize: "12px" }}
            onClick={() => onUserRoleChange("husband")}
          >
            自分
          </button>
          <button
            type="button"
            className={`filter-btn ${userRole === "wife" ? "active" : ""}`}
            style={{ minHeight: "34px", padding: "0 11px", fontSize: "12px" }}
            onClick={() => onUserRoleChange("wife")}
          >
            香織
          </button>
        </div>
      </div>

      {syncMessage && (
        <div
          className="card"
          style={{
            marginBottom: "12px",
            borderColor: "var(--ok)",
            background: "var(--surface-muted)",
            fontSize: "13px"
          }}
        >
          {syncMessage}
        </div>
      )}

      <div className="seg-tabs" style={{ marginBottom: "12px" }}>
        <button type="button" className={`seg-tab ${tab === "saved" ? "active" : ""}`} onClick={() => setTab("saved")}>
          <Bookmark size={15} />
          <span>行きたい ({savedList.length})</span>
        </button>
        <button type="button" className={`seg-tab ${tab === "visited" ? "active" : ""}`} onClick={() => setTab("visited")}>
          <Check size={15} />
          <span>行った・攻略 ({visitedTotalCount})</span>
        </button>
      </div>

      {tab === "saved" && (
        <>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
            {coupleState && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() =>
                  shareUrlWithFallback(
                    buildPartnerSyncUrl(coupleState),
                    "ご近所ポータル 同期リンク",
                    "このリンクを開くと、保存リスト・行った記録・イギリス攻略進捗をあなたのスマホへ取り込めます。",
                    "香織との同期リンク"
                  )
                }
              >
                <Link2 size={16} />
                <span>香織と同期リンクを共有</span>
              </button>
            )}
            <button
              type="button"
              className="btn"
              onClick={() =>
                shareUrlWithFallback(
                  buildAppShareUrl(),
                  "ご近所ポータル",
                  "ロンドンおでかけ・イギリス攻略アプリ「ご近所ポータル」（ホーム画面に追加して使えます）",
                  "アプリURL"
                )
              }
            >
              <Share2 size={16} />
              <span>アプリURLを共有</span>
            </button>
            <button type="button" className="btn" onClick={() => setShowShare(true)} disabled={savedList.length === 0}>
              <Share2 size={16} />
              <span>週末リストを書き出す</span>
            </button>
            <button type="button" className="btn" onClick={() => void api.downloadBackup()}>
              <Download size={16} />
              <span>JSONバックアップ</span>
            </button>
          </div>

          {savedList.length === 0 ? (
            <div className="card">
              <p style={{ fontSize: "14px", color: "var(--ink-muted)" }}>
                まだ「行きたい」が登録されていません。「おでかけ」や「イベント」のブックマークボタンから追加すると、2人の端末間で同期できます。
              </p>
            </div>
          ) : (
            <div className="card-stack">
              {savedList.map((entry) => {
                const place = entry.targetType === "place" ? placeMap.get(entry.targetId) : undefined;
                const event = entry.targetType === "event" ? eventMap.get(entry.targetId) : undefined;
                const title = place?.name ?? event?.title ?? entry.targetId;
                const href = place ? `/place/${place.id}` : `/event/${entry.targetId}`;

                return (
                  <article key={`${entry.targetType}:${entry.targetId}`} className="card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                      <div>
                        <div className="chip-row" style={{ marginBottom: "6px" }}>
                          <span className="chip chip-accent">
                            保存: {formatUserRole(entry.savedBy)}
                          </span>
                          <span className="chip">{entry.targetType === "place" ? "スポット" : "イベント"}</span>
                          {place && place.area !== "london" && <WalkTimeChip walkTimes={place.walkTimes} compact />}
                          {event && event.area !== "london" && <WalkTimeChip walkTimes={event.walkTimes} compact />}
                        </div>
                        <h2 className="serif" style={{ fontSize: "1.12rem" }}>
                          <Link to={href} style={{ color: "var(--ink)" }}>{title}</Link>
                        </h2>
                        {event && (
                          <div style={{ fontSize: "12px", color: "var(--ink-muted)", marginTop: "2px" }}>
                            {formatLondonDateTime(event.startsAt)} @ {event.venue}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label="保存リストから削除"
                        onClick={() => handleRemove(entry.targetType, entry.targetId)}
                      >
                        <Trash2 size={16} color="var(--ink-muted)" />
                      </button>
                    </div>

                    {/* 週末計画用の日付メモ・優先度 */}
                    <div style={{ marginTop: "10px", display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                      <label style={{ fontSize: "12px", color: "var(--ink-muted)" }}>
                        予定日:
                        <input
                          type="date"
                          className="input-field"
                          style={{ width: "auto", minHeight: "36px", marginLeft: "6px", padding: "4px 8px", fontSize: "13px" }}
                          value={entry.plannedDate ?? ""}
                          onChange={(e) =>
                            handleUpdatePlan(entry.targetType, entry.targetId, entry.savedBy, entry.priority, e.target.value || undefined)
                          }
                        />
                      </label>

                      <label style={{ fontSize: "12px", color: "var(--ink-muted)" }}>
                        優先度:
                        <select
                          className="input-field"
                          style={{ width: "auto", minHeight: "36px", marginLeft: "6px", padding: "4px 8px", fontSize: "13px" }}
                          value={entry.priority}
                          onChange={(e) =>
                            handleUpdatePlan(
                              entry.targetType,
                              entry.targetId,
                              entry.savedBy,
                              e.target.value as PriorityLevel,
                              entry.plannedDate
                            )
                          }
                        >
                          <option value="high">高（ぜひ行きたい）</option>
                          <option value="medium">中（候補）</option>
                          <option value="low">低（メモ）</option>
                        </select>
                      </label>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === "visited" && (
        <div className="card-stack">
          {visitedTotalCount === 0 ? (
            <div className="card">
              <p style={{ fontSize: "14px", color: "var(--ink-muted)" }}>
                まだ「行った」記録や「攻略済」スポットがありません。「攻略」タブのチェックリストや各スポット詳細から記録できます。
              </p>
            </div>
          ) : (
            <>
              {conqueredChecklist.map((c) => {
                const spot = spotMap.get(c.spotId);
                return (
                  <article key={`chk-${c.spotId}`} className="card">
                    <div className="chip-row" style={{ marginBottom: "6px" }}>
                      <span className="chip chip-ok">
                        <Trophy size={12} aria-hidden="true" />
                        <span>攻略済 ✓</span>
                      </span>
                      <span className="chip">記録: {formatUserRole(c.updatedBy)}</span>
                      {c.visitedDate && <span className="chip">{c.visitedDate}</span>}
                    </div>
                    <h2 className="serif" style={{ fontSize: "1.1rem" }}>
                      <Link to="/walk?tab=checklist" style={{ color: "var(--ink)" }}>
                        {spot?.name ?? c.spotId}
                      </Link>
                    </h2>
                    {c.memo && <p style={{ fontSize: "14px", marginTop: "6px" }}>{c.memo}</p>}
                  </article>
                );
              })}
              {visitedList.map((v) => {
                const p = placeMap.get(v.placeId);
                return (
                  <article key={v.placeId} className="card">
                    <div className="chip-row" style={{ marginBottom: "6px" }}>
                      <span className="chip chip-ok">★{v.rating}</span>
                      <span className="chip">記録: {formatUserRole(v.updatedBy)}</span>
                    </div>
                    <h2 className="serif" style={{ fontSize: "1.1rem" }}>
                      <Link to={`/place/${v.placeId}`} style={{ color: "var(--ink)" }}>
                        {p?.name ?? v.placeId}
                      </Link>
                    </h2>
                    {v.memo && <p style={{ fontSize: "14px", marginTop: "6px" }}>{v.memo}</p>}
                    <div style={{ fontSize: "11px", color: "var(--ink-muted)", marginTop: "6px" }}>
                      更新: {formatLondonDateTime(v.updatedAt)}
                    </div>
                  </article>
                );
              })}
            </>
          )}
        </div>
      )}

      {showShare && <ShareTextModal title="夫婦共有・週末計画リスト" text={shareText} onClose={() => setShowShare(false)} />}
    </main>
  );
}
