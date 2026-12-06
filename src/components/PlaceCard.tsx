import { Bookmark, Check, Clock, Coffee, TrainFront } from "lucide-react";
import { Link } from "react-router-dom";
import type { AnchorId, Place, SavedEntry, VisitedEntry } from "../../lib/types.ts";
import { formatUserRole } from "../../lib/privacy.ts";
import { isLikelyOpenNow } from "../../lib/time.ts";
import { getPlaceVisual } from "../lib/visuals.ts";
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
  const visual = getPlaceVisual(place);
  const areaPill =
    place.area === "home" ? "自宅周辺" : place.area === "office" ? "職場周辺" : "足を伸ばして";

  return (
    <article className="card card-interactive visual-card">
      {visual ? (
        <Link to={`/place/${place.id}`} className="visual-thumb-wrap" aria-hidden="true" tabIndex={-1}>
          <img src={visual.src} alt={visual.alt} className="visual-thumb" loading="lazy" />
          <div className="visual-thumb-badges">
            <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
              <span className="thumb-pill thumb-pill-gold">{place.category}</span>
              <span className="thumb-pill">{areaPill}</span>
            </div>
            {openNow === true && <span className="thumb-pill">今営業中</span>}
          </div>
        </Link>
      ) : (
        <div className="editorial-card-head">
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
            <span className="chip chip-gold">{place.category}</span>
            <span className="chip">{areaPill}</span>
          </div>
          {openNow === true && <span className="chip chip-ok">今営業中</span>}
        </div>
      )}

      <div className="visual-card-body">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="chip-row" style={{ marginBottom: "6px" }}>
              {place.area === "london" && place.transitNote ? (
                <span className="chip chip-walk">
                  <TrainFront size={12} aria-hidden="true" />
                  <span>{place.transitNote}</span>
                </span>
              ) : (
                <WalkTimeChip walkTimes={place.walkTimes} preferredAnchor={preferredAnchor} compact />
              )}
              {visitedEntry && (
                <span className="chip">
                  <Check size={12} aria-hidden="true" />
                  <span>行った ★{visitedEntry.rating}</span>
                </span>
              )}
              {savedEntry && (
                <span className="chip chip-gold">
                  保存({formatUserRole(savedEntry.savedBy)})
                </span>
              )}
            </div>

            <h3 className="serif" style={{ fontSize: "1.12rem", lineHeight: 1.3 }}>
              <Link to={`/place/${place.id}`} style={{ color: "var(--ink)" }}>
                {place.name}
              </Link>
            </h3>
            {place.nameEn && place.nameEn !== place.name && (
              <div style={{ fontSize: "12px", color: "var(--ink-muted)", marginTop: "2px" }}>{place.nameEn}</div>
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

        <p className="line-clamp-2" style={{ fontSize: "13.5px", marginTop: "7px", color: "var(--ink-muted)" }}>
          {place.description}
        </p>

        {place.cafeTip && (
          <div className="crowd-tip-box" style={{ marginTop: "8px", fontSize: "12px" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontWeight: 600, color: "var(--accent)" }}>
              <Coffee size={13} aria-hidden="true" />
              <span>おすすめポイント:</span>
            </span>{" "}
            {place.cafeTip}
          </div>
        )}

        {showOfficeTip && (place.crowdTip || place.takeaway || place.afterWorkNote) && (
          <div
            style={{
              marginTop: "8px",
              padding: "8px 10px",
              borderRadius: "var(--radius-sm)",
              background: "var(--surface-muted)",
              fontSize: "12.5px"
            }}
          >
            {place.crowdTip && <div>ランチ目安: {place.crowdTip}</div>}
            {place.takeaway && <div>テイクアウト: 可</div>}
            {place.afterWorkNote && <div>帰り道メモ: {place.afterWorkNote}</div>}
          </div>
        )}

        {place.openingHours && (
          <div style={{ marginTop: "auto", paddingTop: "8px", fontSize: "12px", color: "var(--ink-muted)", display: "flex", alignItems: "center", gap: "6px" }}>
            <Clock size={13} aria-hidden="true" />
            <span>{place.openingHours}</span>
          </div>
        )}
      </div>
    </article>
  );
}
