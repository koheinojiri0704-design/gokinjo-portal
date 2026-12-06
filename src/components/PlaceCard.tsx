import { Bookmark, Check, Clock } from "lucide-react";
import { Link } from "react-router-dom";
import type { AnchorId, Place, SavedEntry, VisitedEntry } from "../../lib/types.ts";
import { isLikelyOpenNow } from "../../lib/time.ts";
import { WalkTimeChip } from "./WalkTimeChip.tsx";

interface Props {
  place: Place;
  preferredAnchor: AnchorId;
  savedEntry?: SavedEntry;
  visitedEntry?: VisitedEntry;
  showOfficeTip?: boolean;
  onToggleSave?: (placeId: string) => void;
}

export function PlaceCard({
  place,
  preferredAnchor,
  savedEntry,
  visitedEntry,
  showOfficeTip = false,
  onToggleSave
}: Props) {
  const openNow = isLikelyOpenNow(place.openingHours);

  return (
    <article className="card card-interactive">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="chip-row" style={{ marginBottom: "6px" }}>
            <span className="chip chip-accent">{place.category}</span>
            <WalkTimeChip walkTimes={place.walkTimes} preferredAnchor={preferredAnchor} compact />
            {openNow === true && <span className="chip chip-ok">今営業中</span>}
            {visitedEntry && (
              <span className="chip">
                <Check size={12} aria-hidden="true" />
                <span>行った ★{visitedEntry.rating}</span>
              </span>
            )}
            {savedEntry && (
              <span className="chip chip-accent">
                保存({savedEntry.savedBy === "wife" ? "妻" : "本人"})
              </span>
            )}
          </div>

          <h3 className="serif" style={{ fontSize: "1.12rem" }}>
            <Link to={`/place/${place.id}`} style={{ color: "var(--ink)" }}>
              {place.name}
            </Link>
          </h3>
          {place.nameEn && place.nameEn !== place.name && (
            <div style={{ fontSize: "12px", color: "var(--ink-muted)" }}>{place.nameEn}</div>
          )}
        </div>

        {onToggleSave && (
          <button
            type="button"
            className="icon-btn"
            aria-label={savedEntry ? `${place.name}を保存から外す` : `${place.name}を行きたいに保存`}
            onClick={() => onToggleSave(place.id)}
            style={{
              color: savedEntry ? "var(--accent)" : "var(--ink-muted)",
              borderColor: savedEntry ? "var(--accent)" : "var(--border)"
            }}
          >
            <Bookmark size={18} fill={savedEntry ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        )}
      </div>

      <p style={{ fontSize: "14px", marginTop: "8px", color: "var(--ink)" }}>{place.description}</p>

      {showOfficeTip && (place.crowdTip || place.takeaway || place.afterWorkNote) && (
        <div
          style={{
            marginTop: "8px",
            padding: "8px 10px",
            borderRadius: "var(--radius-sm)",
            background: "var(--surface-muted)",
            fontSize: "13px"
          }}
        >
          {place.crowdTip && <div>ランチ目安: {place.crowdTip}</div>}
          {place.takeaway && <div>テイクアウト: 可</div>}
          {place.afterWorkNote && <div>帰り道メモ: {place.afterWorkNote}</div>}
        </div>
      )}

      {place.openingHours && (
        <div style={{ marginTop: "8px", fontSize: "12px", color: "var(--ink-muted)", display: "flex", alignItems: "center", gap: "6px" }}>
          <Clock size={13} aria-hidden="true" />
          <span>{place.openingHours}</span>
        </div>
      )}
    </article>
  );
}
