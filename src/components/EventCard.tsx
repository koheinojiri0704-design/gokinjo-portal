import { Bookmark, Calendar, CloudRain, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import type { AnchorId, EventItem, SavedEntry } from "../../lib/types.ts";
import { formatUserRole } from "../../lib/privacy.ts";
import { formatLondonDateTime } from "../../lib/time.ts";
import { getEventVisual } from "../lib/visuals.ts";
import { WalkTimeChip } from "./WalkTimeChip.tsx";

interface Props {
  event: EventItem;
  preferredAnchor?: AnchorId;
  savedEntry?: SavedEntry;
  rainNote?: boolean;
  onToggleSave?: (eventId: string) => void;
}

export function EventCard({
  event,
  preferredAnchor = "home",
  savedEntry,
  rainNote = false,
  onToggleSave
}: Props) {
  const areaLabel =
    event.area === "home" ? "自宅周辺" : event.area === "office" ? "職場周辺" : "ロンドン・近郊";
  const visual = getEventVisual(event);
  const isFree = Boolean(event.ticketNote?.includes("無料"));

  return (
    <article className="card card-interactive visual-card">
      {visual ? (
        <Link to={`/event/${event.id}`} className="visual-thumb-wrap" aria-hidden="true" tabIndex={-1}>
          <img src={visual.src} alt={visual.alt} className="visual-thumb" loading="lazy" />
          <div className="visual-thumb-badges">
            <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
              <span className="thumb-pill thumb-pill-gold">{event.category}</span>
              <span className="thumb-pill">{areaLabel}</span>
            </div>
            {isFree && <span className="thumb-pill">無料あり</span>}
          </div>
        </Link>
      ) : (
        <div className="editorial-card-head">
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
            <span className="chip chip-gold">{event.category}</span>
            <span className="chip">{areaLabel}</span>
          </div>
          {isFree && <span className="chip chip-ok">無料あり</span>}
        </div>
      )}

      <div className="visual-card-body">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="chip-row" style={{ marginBottom: "6px" }}>
              {event.area !== "london" ? (
                <WalkTimeChip walkTimes={event.walkTimes} preferredAnchor={preferredAnchor} compact />
              ) : (
                event.stationNote && (
                  <span className="chip chip-walk">
                    <MapPin size={12} aria-hidden="true" />
                    <span>{event.stationNote.split("（")[0]}</span>
                  </span>
                )
              )}
              {savedEntry && (
                <span className="chip chip-gold">
                  保存({formatUserRole(savedEntry.savedBy)})
                </span>
              )}
            </div>

            <h3 className="serif" style={{ fontSize: "1.12rem", lineHeight: 1.3 }}>
              <Link to={`/event/${event.id}`} style={{ color: "var(--ink)" }}>
                {event.title}
              </Link>
            </h3>
            {event.titleEn && event.titleEn !== event.title && (
              <div style={{ fontSize: "12px", color: "var(--ink-muted)", marginTop: "2px" }}>{event.titleEn}</div>
            )}
          </div>

          {onToggleSave && (
            <button
              type="button"
              className="icon-btn"
              aria-label={savedEntry ? `${event.title}を保存から外す` : `${event.title}を行きたいに保存`}
              onClick={() => onToggleSave(event.id)}
              style={{
                color: savedEntry ? "var(--accent)" : "var(--ink-muted)",
                borderColor: savedEntry ? "var(--accent)" : "var(--border)"
              }}
            >
              <Bookmark size={18} fill={savedEntry ? "currentColor" : "none"} aria-hidden="true" />
            </button>
          )}
        </div>

        {event.description && (
          <p className="line-clamp-2" style={{ fontSize: "13.5px", color: "var(--ink-muted)", marginTop: "7px" }}>
            {event.description}
          </p>
        )}

        <div style={{ marginTop: "auto", paddingTop: "9px", fontSize: "12.5px", color: "var(--ink-muted)", display: "flex", flexWrap: "wrap", gap: "8px" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
            <Calendar size={13} aria-hidden="true" />
            <span>{formatLondonDateTime(event.startsAt)}〜</span>
          </span>
          <span>@ {event.venue}</span>
        </div>

        {rainNote && (
          <div style={{ marginTop: "6px", fontSize: "12px", color: "var(--warn)", display: "flex", alignItems: "center", gap: "5px" }}>
            <CloudRain size={13} aria-hidden="true" />
            <span>屋外移動あり・雨具があると安心です</span>
          </div>
        )}
      </div>
    </article>
  );
}
