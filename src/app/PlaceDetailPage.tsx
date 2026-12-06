import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowLeft, Bookmark, Check, Clock, Coffee, ExternalLink, MapPin, Share2, Star, TrainFront } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import type { CoupleState, Place, UserRole } from "../../lib/types.ts";
import { api, type PublicAreaCenters } from "../lib/api.ts";
import { formatUserRole } from "../../lib/privacy.ts";
import { readCache } from "../lib/storage.ts";
import { isLikelyOpenNow } from "../../lib/time.ts";
import { ShareTextModal } from "../components/ShareTextModal.tsx";
import { SourceBadge } from "../components/SourceBadge.tsx";
import { WalkTimeChip } from "../components/WalkTimeChip.tsx";
import { getPlaceVisual } from "../lib/visuals.ts";

const LazyMap = lazy(() => import("../components/LazyMap.tsx"));

interface Props {
  coupleState: CoupleState | null;
  userRole: UserRole;
  onStateChange: (s: CoupleState) => void;
}

export function PlaceDetailPage({ coupleState, userRole, onStateChange }: Props) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const cachedList = readCache<{ places: Place[]; publicAreaCenters: PublicAreaCenters }>("places");
  const [place, setPlace] = useState<Place | null>(
    () => cachedList?.places?.find((p) => p.id === id) ?? null
  );
  const [centers, setCenters] = useState<PublicAreaCenters | null>(
    () => cachedList?.publicAreaCenters ?? null
  );
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [memo, setMemo] = useState("");
  const [savingVisited, setSavingVisited] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);
  const [showShare, setShowShare] = useState(false);

  useEffect(() => {
    if (!id) return;
    api.getPlace(id).then((res) => {
      setPlace(res.place);
      setCenters(res.publicAreaCenters);
    }).catch(() => {});
  }, [id]);

  useEffect(() => {
    if (!id || !coupleState) return;
    const v = coupleState.visited[id];
    if (v) {
      setRating(v.rating);
      setMemo(v.memo);
    }
  }, [id, coupleState]);

  if (!place) {
    return (
      <main className="app-shell" style={{ paddingTop: "20px" }}>
        <button type="button" className="btn" onClick={() => navigate(-1)}>
          <ArrowLeft size={16} /> 戻る
        </button>
        <div className="card" style={{ marginTop: "14px" }}>読み込み中...</div>
      </main>
    );
  }

  const savedEntry = coupleState?.saved.find((s) => s.targetType === "place" && s.targetId === place.id);
  const visitedEntry = coupleState?.visited[place.id];
  const openNow = isLikelyOpenNow(place.openingHours);
  const visual = getPlaceVisual(place);

  const handleToggleFavorite = async () => {
    const next = savedEntry
      ? await api.removeFavorite("place", place.id)
      : await api.saveFavorite({ targetId: place.id, targetType: "place", savedBy: userRole, priority: "medium" });
    onStateChange(next);
  };

  const handleSaveVisited = async () => {
    setSavingVisited(true);
    try {
      const next = await api.saveVisited(place.id, { rating, memo, updatedBy: userRole });
      onStateChange(next);
      setSavedFeedback("「行った」記録を保存しました");
      setTimeout(() => setSavedFeedback(null), 2500);
    } finally {
      setSavingVisited(false);
    }
  };

  const shareText = [
    `【ご近所ポータル スポット】${place.name}${place.nameEn ? ` (${place.nameEn})` : ""}`,
    `基準: Aldersgate St, EC1A 一帯 / Leadenhall Building 一帯`,
    place.transitNote
      ? `アクセス: ${place.transitNote}`
      : place.walkTimes.map((w) => `${w.anchor === "home" ? "自宅" : "職場"}徒歩${w.minutes}分`).join(" / "),
    place.addressNote ? `場所: ${place.addressNote}` : "",
    place.officialUrl ? `公式: ${place.officialUrl}` : ""
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <main className="app-shell" style={{ paddingTop: "14px", paddingBottom: "24px" }}>
      <button type="button" className="btn" onClick={() => navigate(-1)} style={{ marginBottom: "12px" }}>
        <ArrowLeft size={16} /> 戻る
      </button>

      <article className="card" style={{ overflow: "hidden" }}>
        {visual && (
          <div className="detail-hero-photo">
            <img src={visual.src} alt={visual.alt} />
          </div>
        )}
        <div className="chip-row" style={{ marginBottom: "8px" }}>
          <span className="chip chip-accent">{place.category}</span>
          {openNow === true && <span className="chip chip-ok">今営業中</span>}
          {openNow === false && <span className="chip">営業時間外</span>}
          {place.area !== "london" && <WalkTimeChip walkTimes={place.walkTimes} showBoth />}
        </div>

        <h1 className="serif" style={{ fontSize: "1.55rem" }}>{place.name}</h1>
        {place.nameEn && place.nameEn !== place.name && (
          <div style={{ fontSize: "14px", color: "var(--ink-muted)", marginTop: "2px" }}>{place.nameEn}</div>
        )}

        <p style={{ marginTop: "12px", fontSize: "15px" }}>{place.description}</p>

        {place.cafeTip && (
          <div className="crowd-tip-box" style={{ marginTop: "12px" }}>
            <div style={{ fontWeight: 700, fontSize: "12.5px", color: "var(--accent)", marginBottom: "2px", display: "flex", alignItems: "center", gap: "5px" }}>
              <Coffee size={14} aria-hidden="true" />
              <span>おすすめポイント</span>
            </div>
            <div>{place.cafeTip}</div>
          </div>
        )}

        <div style={{ marginTop: "14px", display: "flex", flexDirection: "column", gap: "8px", fontSize: "14px" }}>
          {place.transitNote && (
            <div style={{ display: "flex", alignItems: "flex-start", gap: "8px" }}>
              <TrainFront size={16} style={{ marginTop: "3px", flexShrink: 0 }} />
              <span>{place.transitNote}</span>
            </div>
          )}
          {place.openingHours && (
            <div style={{ display: "flex", alignItems: "flex-start", gap: "8px" }}>
              <Clock size={16} style={{ marginTop: "3px", flexShrink: 0 }} />
              <div>
                <div>{place.openingHours}</div>
                {place.closedDays && <div style={{ fontSize: "13px", color: "var(--ink-muted)" }}>{place.closedDays}</div>}
              </div>
            </div>
          )}
          {place.addressNote && (
            <div style={{ display: "flex", alignItems: "flex-start", gap: "8px" }}>
              <MapPin size={16} style={{ marginTop: "3px", flexShrink: 0 }} />
              <span>{place.addressNote}</span>
            </div>
          )}
        </div>

        <div style={{ marginTop: "16px", display: "flex", flexWrap: "wrap", gap: "8px" }}>
          <button
            type="button"
            className={`btn ${savedEntry ? "btn-primary" : ""}`}
            onClick={handleToggleFavorite}
          >
            <Bookmark size={16} fill={savedEntry ? "currentColor" : "none"} />
            <span>{savedEntry ? `保存済み (${formatUserRole(savedEntry.savedBy)})` : "「行きたい」に保存"}</span>
          </button>

          {place.officialUrl && (
            <a href={place.officialUrl} target="_blank" rel="noopener noreferrer" className="btn">
              <ExternalLink size={16} />
              <span>公式サイト</span>
            </a>
          )}

          <button type="button" className="btn" onClick={() => setShowShare(true)}>
            <Share2 size={16} />
            <span>テキスト共有</span>
          </button>
        </div>

        <div style={{ marginTop: "14px" }}>
          <SourceBadge sources={place.sources} />
        </div>
      </article>

      {centers && typeof place.lat === "number" && typeof place.lng === "number" && (
        <section className="section-block">
          <div className="section-head">
            <h2 className="section-title">位置と周辺エリア</h2>
          </div>
          <Suspense fallback={<div className="card">地図を読み込み中...</div>}>
            <LazyMap
              publicAreaCenters={centers}
              focusAnchor={place.area === "office" ? "office" : "home"}
              height={280}
              markers={[
                {
                  id: place.id,
                  title: place.name,
                  subtitle: place.addressNote,
                  lat: place.lat,
                  lng: place.lng,
                  kind: "place"
                }
              ]}
            />
          </Suspense>
        </section>
      )}

      {/* 「行った」チェックと5段階メモ（夫婦共有） */}
      <section className="section-block">
        <div className="section-head">
          <h2 className="section-title">
            <Check size={18} color="var(--accent)" />
            <span>行った記録・夫婦共有メモ</span>
          </h2>
          {visitedEntry && (
            <span className="chip">
              最終記録: {formatUserRole(visitedEntry.updatedBy)}
            </span>
          )}
        </div>
        <div className="card">
          <div style={{ marginBottom: "10px" }}>
            <div className="small-caps" style={{ marginBottom: "6px" }}>5段階メモ</div>
            <div className="chip-row">
              {([1, 2, 3, 4, 5] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className={`filter-btn ${rating === n ? "active" : ""}`}
                  aria-label={`評価 ${n}`}
                >
                  <Star size={14} fill={rating >= n ? "currentColor" : "none"} />
                  <span>{n}</span>
                </button>
              ))}
            </div>
          </div>

          <label style={{ display: "block", fontSize: "13px", color: "var(--ink-muted)", marginBottom: "6px" }}>
            ひとことメモ（注文したメニュー・混み具合など）
          </label>
          <textarea
            className="textarea-field"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="例: 日曜午前が空いていて買い物しやすかった"
          />

          <div style={{ marginTop: "10px", display: "flex", alignItems: "center", gap: "10px" }}>
            <button type="button" className="btn btn-primary" onClick={handleSaveVisited} disabled={savingVisited}>
              <Check size={16} />
              <span>{savingVisited ? "保存中..." : "「行った」を記録する"}</span>
            </button>
            {savedFeedback && <span style={{ fontSize: "13px", color: "var(--ok)" }}>{savedFeedback}</span>}
          </div>
        </div>
      </section>

      {showShare && <ShareTextModal title="スポット情報を共有" text={shareText} onClose={() => setShowShare(false)} />}
    </main>
  );
}
