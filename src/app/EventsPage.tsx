import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Music } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import type { AreaId, CoupleState, EventCategory, EventItem, UserRole } from "../../lib/types.ts";
import { api } from "../lib/api.ts";
import { getEventHorizon } from "../../lib/time.ts";
import { EventCard } from "../components/EventCard.tsx";

const EVENT_CATS: Array<"すべて" | EventCategory> = [
  "すべて",
  "ミュージカル",
  "公演",
  "展示",
  "マーケット",
  "スポーツ",
  "季節",
  "その他"
];

interface ContentProps {
  events: EventItem[];
  coupleState?: CoupleState | null;
  onToggleSave?: (eventId: string) => void;
  now?: Date;
}

export function EventsContent({ events, coupleState, onToggleSave, now }: ContentProps) {
  const [searchParams] = useSearchParams();
  const initialArea = (searchParams.get("area") as "all" | AreaId) || "all";
  const [areaFilter, setAreaFilter] = useState<"all" | AreaId>(initialArea);
  const [catFilter, setCatFilter] = useState<"すべて" | EventCategory>("すべて");

  const savedMap = useMemo(
    () => new Map((coupleState?.saved ?? []).map((s) => [`${s.targetType}:${s.targetId}`, s])),
    [coupleState]
  );

  const filtered = useMemo(() => {
    return events.filter((e) => {
      if (areaFilter !== "all" && e.area !== areaFilter) return false;
      if (catFilter !== "すべて" && e.category !== catFilter) return false;
      return true;
    });
  }, [events, areaFilter, catFilter]);

  const sections = useMemo(() => {
    const refNow = now ?? new Date();
    const today: EventItem[] = [];
    const weekend: EventItem[] = [];
    const twoWeeks: EventItem[] = [];
    const later: EventItem[] = [];
    for (const ev of filtered) {
      const h = getEventHorizon(ev.startsAt, ev.endsAt, refNow);
      if (h === "ended") continue;
      if (h === "today") today.push(ev);
      else if (h === "weekend") weekend.push(ev);
      else if (h === "two_weeks") twoWeeks.push(ev);
      else later.push(ev);
    }
    return [
      { key: "today", label: "今日", items: today },
      { key: "weekend", label: "今週末", items: weekend },
      { key: "twoWeeks", label: "今後2週間", items: twoWeeks },
      { key: "later", label: "それ以降の大型・先取り", items: later }
    ].filter((s) => s.items.length > 0);
  }, [filtered, now]);

  return (
    <main className="app-shell" style={{ paddingTop: "14px", paddingBottom: "24px" }}>
      <h1 className="serif" style={{ fontSize: "1.45rem", marginBottom: "10px" }}>
        イベント・公演・ミュージカル
      </h1>

      <div className="seg-tabs" role="tablist" aria-label="エリア切替">
        {[
          { id: "all", label: "すべて" },
          { id: "home", label: "自宅周辺" },
          { id: "office", label: "職場周辺" },
          { id: "london", label: "ロンドン注目" }
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={areaFilter === t.id}
            className={`seg-tab ${areaFilter === t.id ? "active" : ""}`}
            onClick={() => setAreaFilter(t.id as "all" | AreaId)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="filter-scroll" style={{ marginTop: "10px" }} aria-label="イベントカテゴリ">
        {EVENT_CATS.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`filter-btn ${catFilter === cat ? "active" : ""}`}
            onClick={() => setCatFilter(cat)}
          >
            {cat === "ミュージカル" && <Music size={14} aria-hidden="true" />}
            <span>{cat}</span>
          </button>
        ))}
      </div>

      {sections.length === 0 ? (
        <div className="card" style={{ marginTop: "14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
            <CalendarDays size={18} color="var(--ink-muted)" />
            <span className="serif" style={{ fontSize: "1.08rem" }}>該当する今後のイベントはありません</span>
          </div>
          <p style={{ fontSize: "14px", color: "var(--ink-muted)" }}>
            終了したイベントは自動で一覧から外れます。条件を変えてご確認ください。
          </p>
        </div>
      ) : (
        sections.map((sec) => (
          <section key={sec.key} className="section-block">
            <div className="section-head">
              <h2 className="section-title">{sec.label} ({sec.items.length}件)</h2>
            </div>
            <div className="outing-grid">
              {sec.items.map((ev) => (
                <EventCard
                  key={ev.id}
                  event={ev}
                  preferredAnchor={ev.area === "office" ? "office" : (coupleState?.defaultAnchor ?? "home")}
                  savedEntry={savedMap.get(`event:${ev.id}`)}
                  onToggleSave={onToggleSave}
                />
              ))}
            </div>
          </section>
        ))
      )}
    </main>
  );
}

interface PageProps {
  coupleState: CoupleState | null;
  userRole: UserRole;
  onStateChange: (s: CoupleState) => void;
}

export function EventsPage({ coupleState, userRole, onStateChange }: PageProps) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api.getEvents()
      .then((res) => {
        setEvents(res.events);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  const handleToggleSave = async (eventId: string) => {
    const existing = coupleState?.saved.find((s) => s.targetType === "event" && s.targetId === eventId);
    const next = existing
      ? await api.removeFavorite("event", eventId)
      : await api.saveFavorite({ targetId: eventId, targetType: "event", savedBy: userRole, priority: "medium" });
    onStateChange(next);
  };

  if (!loaded) {
    return (
      <main className="app-shell" style={{ paddingTop: "20px" }}>
        <div className="card">イベントを読み込み中...</div>
      </main>
    );
  }

  return <EventsContent events={events} coupleState={coupleState} onToggleSave={handleToggleSave} />;
}
