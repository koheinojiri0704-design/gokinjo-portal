import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowLeft, Bookmark, Calendar, ExternalLink, MapPin, Share2, Ticket } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import type { CoupleState, EventItem, UserRole } from "../../lib/types.ts";
import { api, type PublicAreaCenters } from "../lib/api.ts";
import { formatUserRole } from "../../lib/privacy.ts";
import { formatLondonDateTime } from "../../lib/time.ts";
import { ShareTextModal } from "../components/ShareTextModal.tsx";
import { SourceBadge } from "../components/SourceBadge.tsx";
import { WalkTimeChip } from "../components/WalkTimeChip.tsx";
import { getEventVisual } from "../lib/visuals.ts";

const LazyMap = lazy(() => import("../components/LazyMap.tsx"));

interface Props {
  coupleState: CoupleState | null;
  userRole: UserRole;
  onStateChange: (s: CoupleState) => void;
}

export function EventDetailPage({ coupleState, userRole, onStateChange }: Props) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [isEnded, setIsEnded] = useState(false);
  const [centers, setCenters] = useState<PublicAreaCenters | null>(null);
  const [showShare, setShowShare] = useState(false);

  useEffect(() => {
    if (!id) return;
    api.getEvent(id).then((res) => {
      setEvent(res.event);
      setIsEnded(res.isEnded);
      setCenters(res.publicAreaCenters);
    }).catch(() => {});
  }, [id]);

  if (!event) {
    return (
      <main className="app-shell" style={{ paddingTop: "20px" }}>
        <button type="button" className="btn" onClick={() => navigate(-1)}>
          <ArrowLeft size={16} /> 戻る
        </button>
        <div className="card" style={{ marginTop: "14px" }}>読み込み中...</div>
      </main>
    );
  }

  const savedEntry = coupleState?.saved.find((s) => s.targetType === "event" && s.targetId === event.id);
  const visual = getEventVisual(event);

  const handleToggleFavorite = async () => {
    const next = savedEntry
      ? await api.removeFavorite("event", event.id)
      : await api.saveFavorite({ targetId: event.id, targetType: "event", savedBy: userRole, priority: "medium" });
    onStateChange(next);
  };

  const shareText = [
    `【ご近所ポータル イベント】${event.title}`,
    `会場: ${event.venue}`,
    `日時: ${formatLondonDateTime(event.startsAt)} 〜 ${formatLondonDateTime(event.endsAt)} (London)`,
    event.stationNote ? `最寄: ${event.stationNote}` : "",
    event.officialUrl ? `公式: ${event.officialUrl}` : ""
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
          <span className="chip chip-accent">{event.category}</span>
          {isEnded && <span className="chip chip-warn">このイベントは終了しました</span>}
          {event.area !== "london" && <WalkTimeChip walkTimes={event.walkTimes} showBoth />}
        </div>

        <h1 className="serif" style={{ fontSize: "1.5rem" }}>{event.title}</h1>
        {event.titleEn && event.titleEn !== event.title && (
          <div style={{ fontSize: "14px", color: "var(--ink-muted)", marginTop: "2px" }}>{event.titleEn}</div>
        )}

        {event.description && <p style={{ marginTop: "12px", fontSize: "15px" }}>{event.description}</p>}

        <div style={{ marginTop: "14px", display: "flex", flexDirection: "column", gap: "8px", fontSize: "14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Calendar size={16} />
            <span>
              {formatLondonDateTime(event.startsAt)} 〜 {formatLondonDateTime(event.endsAt)}（ロンドン時間）
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <MapPin size={16} />
            <span>
              {event.venue}
              {event.stationNote ? `（${event.stationNote}）` : ""}
            </span>
          </div>
          {event.ticketNote && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Ticket size={16} />
              <span>{event.ticketNote}</span>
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

          {event.officialUrl && (
            <a href={event.officialUrl} target="_blank" rel="noopener noreferrer" className="btn">
              <ExternalLink size={16} />
              <span>公式・チケット確認</span>
            </a>
          )}

          <button type="button" className="btn" onClick={() => setShowShare(true)}>
            <Share2 size={16} />
            <span>テキスト共有</span>
          </button>
        </div>

        <div style={{ marginTop: "14px" }}>
          <SourceBadge sources={event.sources} />
        </div>
      </article>

      {centers && typeof event.lat === "number" && typeof event.lng === "number" && (
        <section className="section-block">
          <div className="section-head">
            <h2 className="section-title">会場マップ</h2>
          </div>
          <Suspense fallback={<div className="card">地図を読み込み中...</div>}>
            <LazyMap
              publicAreaCenters={centers}
              focusAnchor={event.area === "office" ? "office" : "home"}
              height={280}
              markers={[
                {
                  id: event.id,
                  title: event.title,
                  subtitle: event.venue,
                  lat: event.lat,
                  lng: event.lng,
                  kind: "event"
                }
              ]}
            />
          </Suspense>
        </section>
      )}

      {showShare && <ShareTextModal title="イベント情報を共有" text={shareText} onClose={() => setShowShare(false)} />}
    </main>
  );
}
