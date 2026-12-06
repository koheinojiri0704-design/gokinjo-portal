import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ExternalLink, Music, Plane, Sparkles, Tag, Ticket, TrainFront } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import type { AreaId, CoupleState, DealCategory, DealItem, EventCategory, EventItem, UserRole } from "../../lib/types.ts";
import { api } from "../lib/api.ts";
import { formatLondonDateTime, getEventHorizon } from "../../lib/time.ts";
import { EventCard } from "../components/EventCard.tsx";
import { SourceBadge } from "../components/SourceBadge.tsx";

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

const DEAL_CATS: Array<{ id: "all" | DealCategory; label: string }> = [
  { id: "all", label: "すべて" },
  { id: "rail", label: "鉄道・電車" },
  { id: "flight", label: "飛行機" },
  { id: "eurostar", label: "ユーロスター" },
  { id: "ticket", label: "割引・2FOR1" },
  { id: "insider", label: "耳より速報" }
];

interface ContentProps {
  events: EventItem[];
  deals?: DealItem[];
  coupleState?: CoupleState | null;
  onToggleSave?: (eventId: string) => void;
  now?: Date;
}

export function EventsContent({ events, deals = [], coupleState, onToggleSave, now }: ContentProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") === "deals" ? "deals" : "events";
  const initialArea = (searchParams.get("area") as "all" | AreaId) || "all";

  const [mainTab, setMainTab] = useState<"events" | "deals">(initialTab);
  const [areaFilter, setAreaFilter] = useState<"all" | AreaId>(initialArea);
  const [catFilter, setCatFilter] = useState<"すべて" | EventCategory>("すべて");
  const [dealCatFilter, setDealCatFilter] = useState<"all" | DealCategory>("all");

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "deals") setMainTab("deals");
    else if (t === "events") setMainTab("events");
  }, [searchParams]);

  const switchMainTab = (next: "events" | "deals") => {
    setMainTab(next);
    setSearchParams(next === "events" ? {} : { tab: "deals" });
  };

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

  const filteredDeals = useMemo(() => {
    return deals.filter((d) => dealCatFilter === "all" || d.category === dealCatFilter);
  }, [deals, dealCatFilter]);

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
        イベント・耳より・旅セール
      </h1>

      <div className="seg-tabs" role="tablist" aria-label="表示モード" style={{ marginBottom: "12px" }}>
        <button
          type="button"
          role="tab"
          aria-selected={mainTab === "events"}
          className={`seg-tab ${mainTab === "events" ? "active" : ""}`}
          onClick={() => switchMainTab("events")}
        >
          <CalendarDays size={15} />
          <span>イベント・耳より</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mainTab === "deals"}
          className={`seg-tab ${mainTab === "deals" ? "active" : ""}`}
          onClick={() => switchMainTab("deals")}
        >
          <Tag size={15} />
          <span>電車・飛行機セール ({deals.length})</span>
        </button>
      </div>

      {mainTab === "events" && (
        <>
          <div className="seg-tabs" role="tablist" aria-label="エリア切替">
            {[
              { id: "all", label: "すべて" },
              { id: "home", label: "自宅周辺" },
              { id: "office", label: "職場周辺" },
              { id: "london", label: "ロンドン・近郊" }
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
        </>
      )}

      {mainTab === "deals" && (
        <section aria-label="電車・飛行機・割引キャンペーン">
          <p style={{ fontSize: "13px", color: "var(--ink-muted)", marginBottom: "10px" }}>
            イギリス国内の鉄道パス・2FOR1半額観光、Eurostar、ロンドン発の格安フライト＆最新耳より速報を毎日自動で追っています。
          </p>

          <div className="filter-scroll" aria-label="セールカテゴリ" style={{ marginBottom: "10px" }}>
            {DEAL_CATS.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`filter-btn ${dealCatFilter === cat.id ? "active" : ""}`}
                onClick={() => setDealCatFilter(cat.id)}
              >
                {cat.id === "rail" && <TrainFront size={14} aria-hidden="true" />}
                {cat.id === "flight" && <Plane size={14} aria-hidden="true" />}
                {cat.id === "ticket" && <Ticket size={14} aria-hidden="true" />}
                <span>{cat.label}</span>
              </button>
            ))}
          </div>

          <div className="outing-grid">
            {filteredDeals.map((deal) => {
              const DealIcon =
                deal.category === "rail" || deal.category === "eurostar"
                  ? TrainFront
                  : deal.category === "flight"
                    ? Plane
                    : deal.category === "ticket"
                      ? Ticket
                      : Sparkles;
              return (
                <article key={deal.id} className="card visual-card">
                  <div className="deal-card-banner">
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "7px" }}>
                      <DealIcon size={16} color="var(--accent)" aria-hidden="true" />
                      <span className="deal-badge">{deal.badge}</span>
                    </span>
                    {deal.isLiveFeed && <span className="chip chip-gold">最新RSS速報</span>}
                  </div>
                  <div className="visual-card-body">
                    <h2 className="serif" style={{ fontSize: "1.12rem", lineHeight: 1.35 }}>
                      {deal.title}
                    </h2>
                    {deal.titleEn && deal.titleEn !== deal.title && (
                      <div style={{ fontSize: "11.5px", color: "var(--ink-muted)", marginTop: "3px" }}>
                        {deal.titleEn}
                      </div>
                    )}
                    <p style={{ fontSize: "13.5px", color: "var(--ink-muted)", marginTop: "7px" }}>
                      {deal.summary}
                    </p>
                    {deal.howToUse && (
                      <div className="crowd-tip-box" style={{ marginTop: "8px" }}>
                        <strong>活用ポイント:</strong> {deal.howToUse}
                      </div>
                    )}
                    <div style={{ marginTop: "auto", paddingTop: "10px", display: "flex", flexDirection: "column", gap: "6px" }}>
                      <div style={{ fontSize: "12px", color: "var(--ink-muted)" }}>
                        {deal.validUntilLabel ?? `取得: ${formatLondonDateTime(deal.publishedAt)}`}
                      </div>
                      <SourceBadge sources={deal.sources} />
                      <a
                        href={deal.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn"
                        style={{ marginTop: "2px", minHeight: "40px" }}
                      >
                        <ExternalLink size={15} aria-hidden="true" />
                        <span>公式・詳細ページを開く</span>
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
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
  const [deals, setDeals] = useState<DealItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    Promise.all([api.getEvents(), api.getDeals()])
      .then(([evRes, dlRes]) => {
        setEvents(evRes.events);
        setDeals(dlRes.deals);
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
        <div className="card">イベント・セール情報を読み込み中...</div>
      </main>
    );
  }

  return <EventsContent events={events} deals={deals} coupleState={coupleState} onToggleSave={handleToggleSave} />;
}
