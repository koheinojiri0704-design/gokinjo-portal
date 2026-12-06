import { Bookmark, Calendar, CloudRain, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import type { AnchorId, EventItem, SavedEntry } from "../../lib/types.ts";
import { formatLondonDateTime } from "../../lib/time.ts";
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
    event.area === "home" ? "自宅編" : event.area === "office" ? "職場編" : "ロンドン必見";

  return (
    <article className="card card-interactive">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="chip-row" style={{ marginBottom: "6px" }}>
            <span className="chip chip-accent">{event.category}</span>
            <span className="chip">{areaLabel}</span>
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
              <span className="chip chip-accent">
                保存({savedEntry.savedBy === "wife" ? "妻" : "本人"})
              </span>
            )}
          </div>

          <h3 className="serif" style={{ fontSize: "1.1rem" }}>
            <Link to={`/event/${event.id}`} style={{ color: "var(--ink)" }}>
              {event.title}
            </Link>
          </h3>
          {event.titleEn && event.titleEn !== event.title && (
            <div style={{ fontSize: "12px", color: "var(--ink-muted)" }}>{event.titleEn}</div>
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

      <div style={{ marginTop: "7px", fontSize: "13px", color: "var(--ink-muted)", display: "flex", flexWrap: "wrap", gap: "10px" }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
          <Calendar size={13} aria-hidden="true" />
          <span>{formatLondonDateTime(event.startsAt)}〜</span>
        </span>
        <span>@ {event.venue}</span>
      </div>

      {event.ticketNote && (
        <div style={{ marginTop: "5px", fontSize: "12px", color: "var(--ink-muted)" }}>
          チケット: {event.ticketNote}
        </div>
      )}

      {rainNote && (
        <div style={{ marginTop: "6px", fontSize: "12px", color: "var(--warn)", display: "flex", alignItems: "center", gap: "5px" }}>
          <CloudRain size={13} aria-hidden="true" />
          <span>屋外移動あり・雨具があると安心です</span>
        </div>
      )}
    </article>
  );
}
