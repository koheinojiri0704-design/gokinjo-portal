import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { Link } from "react-router-dom";
import type { ChecklistSpot, DealItem, EventItem, HistoryItem, OpeningItem, Place, WalkRoute } from "../../lib/types.ts";
import { api } from "../lib/api.ts";
import { formatLondonDateTime } from "../../lib/time.ts";
import { WalkTimeChip } from "./WalkTimeChip.tsx";

interface Props {
  open: boolean;
  onClose: () => void;
}

export function SearchModal({ open, onClose }: Props) {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<{
    places: Place[];
    events: (EventItem & { isEnded?: boolean })[];
    openings: OpeningItem[];
    history: HistoryItem[];
    routes: WalkRoute[];
    checklist?: ChecklistSpot[];
    deals?: DealItem[];
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.search(trimmed);
        setResults(res);
      } catch {
        // ignore offline search error
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [query, open]);

  if (!open) return null;

  const activeEvents = results?.events.filter((e) => !e.isEnded) ?? [];
  const endedEvents = results?.events.filter((e) => e.isEnded) ?? [];
  const checklistHits = results?.checklist ?? [];
  const dealHits = results?.deals ?? [];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="横断検索">
      <div className="modal-panel">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
          <h2 className="serif" style={{ fontSize: "1.2rem" }}>横断検索</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="検索を閉じる">
            <X size={20} />
          </button>
        </div>

        <div style={{ position: "relative", marginBottom: "14px" }}>
          <Search
            size={18}
            style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--ink-muted)" }}
            aria-hidden="true"
          />
          <input
            type="search"
            className="input-field"
            style={{ paddingLeft: "38px" }}
            placeholder="スポット・カフェ・観光地・セール・イベント名で検索..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
        </div>

        {loading && <p style={{ fontSize: "13px", color: "var(--ink-muted)" }}>検索中...</p>}

        {!query.trim() && (
          <p style={{ fontSize: "13px", color: "var(--ink-muted)" }}>
            例: Prufrock、Eurostar、バース、大英博物館、Kew、Leadenhall、コッツウォルズ
          </p>
        )}

        {results && (
          <div className="card-stack" style={{ gap: "14px" }}>
            {dealHits.length > 0 && (
              <div>
                <div className="small-caps" style={{ marginBottom: "6px" }}>電車・飛行機セール＆耳より ({dealHits.length})</div>
                <div className="card-stack" style={{ gap: "6px" }}>
                  {dealHits.map((d) => (
                    <Link
                      key={d.id}
                      to="/events?tab=deals"
                      onClick={onClose}
                      className="card"
                      style={{ display: "block", textDecoration: "none", color: "var(--ink)", padding: "10px 12px" }}
                    >
                      <div className="chip-row" style={{ marginBottom: "4px" }}>
                        <span className="deal-badge">{d.badge}</span>
                      </div>
                      <div style={{ fontWeight: 600 }}>{d.title}</div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {checklistHits.length > 0 && (
              <div>
                <div className="small-caps" style={{ marginBottom: "6px" }}>イギリス攻略リスト ({checklistHits.length})</div>
                <div className="card-stack" style={{ gap: "6px" }}>
                  {checklistHits.map((c) => (
                    <Link
                      key={c.id}
                      to="/walk?tab=checklist"
                      onClick={onClose}
                      className="card"
                      style={{ display: "block", textDecoration: "none", color: "var(--ink)", padding: "10px 12px" }}
                    >
                      <div style={{ fontWeight: 600 }}>{c.name} ({c.nameEn})</div>
                      <div style={{ fontSize: "12px", color: "var(--ink-muted)", marginTop: "2px" }}>
                        ねらい目: {c.bestTimeOfDay}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {results.places.length > 0 && (
              <div>
                <div className="small-caps" style={{ marginBottom: "6px" }}>カフェ・スポット ({results.places.length})</div>
                <div className="card-stack" style={{ gap: "6px" }}>
                  {results.places.map((p) => (
                    <Link
                      key={p.id}
                      to={`/place/${p.id}`}
                      onClick={onClose}
                      className="card"
                      style={{ display: "block", textDecoration: "none", color: "var(--ink)", padding: "10px 12px" }}
                    >
                      <div style={{ fontWeight: 600 }}>{p.name}</div>
                      <div className="chip-row" style={{ marginTop: "4px" }}>
                        <span className="chip">{p.category}</span>
                        {p.area === "london" && p.transitNote ? (
                          <span className="chip">{p.transitNote}</span>
                        ) : (
                          <WalkTimeChip walkTimes={p.walkTimes} compact />
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {activeEvents.length > 0 && (
              <div>
                <div className="small-caps" style={{ marginBottom: "6px" }}>開催中・予定イベント ({activeEvents.length})</div>
                <div className="card-stack" style={{ gap: "6px" }}>
                  {activeEvents.map((ev) => (
                    <Link
                      key={ev.id}
                      to={`/event/${ev.id}`}
                      onClick={onClose}
                      className="card"
                      style={{ display: "block", textDecoration: "none", color: "var(--ink)", padding: "10px 12px" }}
                    >
                      <div style={{ fontWeight: 600 }}>{ev.title}</div>
                      <div style={{ fontSize: "12px", color: "var(--ink-muted)", marginTop: "3px" }}>
                        {formatLondonDateTime(ev.startsAt)} @ {ev.venue}
                      </div>
                      <div className="chip-row" style={{ marginTop: "4px" }}>
                        <span className="chip">{ev.category}</span>
                        {ev.area !== "london" && <WalkTimeChip walkTimes={ev.walkTimes} compact />}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {results.openings.length > 0 && (
              <div>
                <div className="small-caps" style={{ marginBottom: "6px" }}>新店情報 ({results.openings.length})</div>
                <div className="card-stack" style={{ gap: "6px" }}>
                  {results.openings.map((op) => (
                    <Link
                      key={op.id}
                      to="/places?view=openings"
                      onClick={onClose}
                      className="card"
                      style={{ display: "block", textDecoration: "none", color: "var(--ink)", padding: "10px 12px" }}
                    >
                      <div style={{ fontWeight: 600 }}>{op.placeName}</div>
                      <div style={{ fontSize: "12px", color: "var(--ink-muted)" }}>
                        {op.openedOn ? `開店日: ${op.openedOn}` : "開店日は未発表"}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {results.routes.length > 0 && (
              <div>
                <div className="small-caps" style={{ marginBottom: "6px" }}>散歩コース ({results.routes.length})</div>
                <div className="card-stack" style={{ gap: "6px" }}>
                  {results.routes.map((r) => (
                    <Link
                      key={r.id}
                      to={`/route/${r.id}`}
                      onClick={onClose}
                      className="card"
                      style={{ display: "block", textDecoration: "none", color: "var(--ink)", padding: "10px 12px" }}
                    >
                      <div style={{ fontWeight: 600 }}>{r.title}</div>
                      <div style={{ fontSize: "12px", color: "var(--ink-muted)" }}>
                        約{r.durationMinutes}分 / {r.distanceKm}km
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {results.history.length > 0 && (
              <div>
                <div className="small-caps" style={{ marginBottom: "6px" }}>歴史年表 ({results.history.length})</div>
                <div className="card-stack" style={{ gap: "6px" }}>
                  {results.history.map((h) => (
                    <Link
                      key={h.id}
                      to="/walk?tab=history"
                      onClick={onClose}
                      className="card"
                      style={{ display: "block", textDecoration: "none", color: "var(--ink)", padding: "10px 12px" }}
                    >
                      <div style={{ fontWeight: 600 }}>
                        [{h.yearLabel}] {h.title}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {endedEvents.length > 0 && (
              <div>
                <div className="small-caps" style={{ marginBottom: "6px" }}>過去のイベント（終了） ({endedEvents.length})</div>
                <div className="card-stack" style={{ gap: "6px" }}>
                  {endedEvents.map((ev) => (
                    <Link
                      key={ev.id}
                      to={`/event/${ev.id}`}
                      onClick={onClose}
                      className="card"
                      style={{ display: "block", textDecoration: "none", color: "var(--ink-muted)", padding: "10px 12px" }}
                    >
                      <div className="chip-row" style={{ marginBottom: "4px" }}>
                        <span className="chip">終了</span>
                      </div>
                      <div style={{ fontWeight: 600 }}>{ev.title}</div>
                      <div style={{ fontSize: "12px" }}>
                        {formatLondonDateTime(ev.startsAt)} @ {ev.venue}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {results.places.length === 0 &&
              results.events.length === 0 &&
              results.openings.length === 0 &&
              results.routes.length === 0 &&
              results.history.length === 0 &&
              checklistHits.length === 0 &&
              dealHits.length === 0 && (
                <p style={{ fontSize: "14px", color: "var(--ink-muted)" }}>該当する情報が見つかりませんでした。</p>
              )}
          </div>
        )}
      </div>
    </div>
  );
}
