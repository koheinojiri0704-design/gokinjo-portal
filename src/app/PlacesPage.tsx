import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Clock, Coffee, List, Map as MapIcon, Sparkles } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import type { AnchorId, AreaId, CoupleState, OpeningItem, Place, PlaceCategory, UserRole } from "../../lib/types.ts";
import { api, type PublicAreaCenters } from "../lib/api.ts";
import { readCache } from "../lib/storage.ts";
import { diffDaysLondon, getLondonDateString, isLikelyOpenNow } from "../../lib/time.ts";
import { getWalkTimeForAnchor } from "../../lib/walkTime.ts";
import { getOpeningVisual } from "../lib/visuals.ts";
import { PlaceCard } from "../components/PlaceCard.tsx";
import { SourceBadge } from "../components/SourceBadge.tsx";
import { WalkTimeChip } from "../components/WalkTimeChip.tsx";

const LazyMap = lazy(() => import("../components/LazyMap.tsx"));

const CATEGORIES: Array<"すべて" | PlaceCategory> = [
  "すべて",
  "カフェ",
  "レストラン",
  "食料品・日用品",
  "公園・水辺",
  "文化施設",
  "書店・雑貨",
  "医療・薬局",
  "美容",
  "その他"
];

type PlacesViewMode = "cafes" | "list" | "map" | "openings";

interface Props {
  coupleState: CoupleState | null;
  userRole: UserRole;
  onStateChange: (s: CoupleState) => void;
}

export function PlacesPage({ coupleState, userRole, onStateChange }: Props) {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawView = searchParams.get("view");
  const initialView: PlacesViewMode =
    rawView === "cafes" || rawView === "list" || rawView === "map" || rawView === "openings"
      ? rawView
      : "list";

  const [view, setView] = useState<PlacesViewMode>(initialView);
  const [areaFilter, setAreaFilter] = useState<"all" | AreaId>(rawView === "office" ? "office" : "all");
  const [cafeAreaFilter, setCafeAreaFilter] = useState<"all" | AreaId>("all");
  const [anchor, setAnchor] = useState<AnchorId>(coupleState?.defaultAnchor ?? "home");
  const [maxMinutes, setMaxMinutes] = useState<0 | 5 | 10 | 20>(0);
  const [category, setCategory] = useState<"すべて" | PlaceCategory>("すべて");
  const [openOnly, setOpenOnly] = useState(false);

  const cachedPlaces = readCache<{ places: Place[]; publicAreaCenters: PublicAreaCenters }>("places");
  const [places, setPlaces] = useState<Place[]>(() => cachedPlaces?.places ?? []);
  const [centers, setCenters] = useState<PublicAreaCenters | null>(() => cachedPlaces?.publicAreaCenters ?? null);
  const [loaded, setLoaded] = useState<boolean>(() => Boolean(cachedPlaces?.places?.length));
  const [openings, setOpenings] = useState<OpeningItem[]>(() =>
    readCache<{ openings: OpeningItem[] }>("openings")?.openings ?? []
  );

  useEffect(() => {
    const v = searchParams.get("view");
    if (v === "cafes" || v === "list" || v === "map" || v === "openings") {
      setView(v);
    } else if (v === "office") {
      setView("list");
      setAreaFilter("office");
    }
  }, [searchParams]);

  useEffect(() => {
    api.getPlaces().then((r) => {
      setPlaces(r.places);
      setCenters(r.publicAreaCenters);
      setLoaded(true);
    }).catch(() => setLoaded(true));
    api.getOpenings().then((r) => {
      setOpenings(r.openings);
    }).catch(() => {});
  }, []);

  const switchView = (nextView: PlacesViewMode) => {
    setView(nextView);
    setSearchParams(nextView === "list" ? {} : { view: nextView });
  };

  const savedMap = useMemo(
    () => new Map((coupleState?.saved ?? []).map((s) => [`${s.targetType}:${s.targetId}`, s])),
    [coupleState]
  );

  const cafesList = useMemo(() => {
    return places
      .filter((p) => {
        if (p.category !== "カフェ") return false;
        if (cafeAreaFilter !== "all" && p.area !== cafeAreaFilter) return false;
        if (openOnly && isLikelyOpenNow(p.openingHours) !== true) return false;
        return true;
      })
      .sort((a, b) => {
        const order = { home: 0, office: 1, london: 2 };
        if (a.area !== b.area) return order[a.area] - order[b.area];
        const wa = getWalkTimeForAnchor(a.walkTimes, a.area === "office" ? "office" : anchor)?.minutes ?? 999;
        const wb = getWalkTimeForAnchor(b.walkTimes, b.area === "office" ? "office" : anchor)?.minutes ?? 999;
        return wa - wb;
      });
  }, [places, cafeAreaFilter, openOnly, anchor]);

  const filteredPlaces = useMemo(() => {
    return places
      .filter((p) => {
        if (areaFilter !== "all" && p.area !== areaFilter) return false;
        if (category !== "すべて" && p.category !== category) return false;
        if (areaFilter !== "london" && maxMinutes > 0) {
          const wt = getWalkTimeForAnchor(p.walkTimes, anchor);
          if (!wt || wt.minutes > maxMinutes) return false;
        }
        if (openOnly && isLikelyOpenNow(p.openingHours) !== true) return false;
        return true;
      })
      .sort((a, b) => {
        if (areaFilter === "all") {
          const score = (x: Place) => (x.area === "london" ? 1 : 0);
          if (score(a) !== score(b)) return score(a) - score(b);
        }
        const effAnchor = areaFilter === "office" ? "office" : anchor;
        const wa = getWalkTimeForAnchor(a.walkTimes, effAnchor)?.minutes ?? 999;
        const wb = getWalkTimeForAnchor(b.walkTimes, effAnchor)?.minutes ?? 999;
        return wa - wb;
      });
  }, [places, areaFilter, anchor, maxMinutes, category, openOnly]);

  const handleToggleSavePlace = async (placeId: string) => {
    const existing = savedMap.get(`place:${placeId}`);
    const next = existing
      ? await api.removeFavorite("place", placeId)
      : await api.saveFavorite({ targetId: placeId, targetType: "place", savedBy: userRole, priority: "medium" });
    onStateChange(next);
  };

  const todayStr = getLondonDateString();
  const effectiveAnchor = areaFilter === "office" ? "office" : anchor;

  return (
    <main className="app-shell" style={{ paddingTop: "14px", paddingBottom: "20px" }}>
      <h1 className="serif" style={{ fontSize: "1.45rem", marginBottom: "10px" }}>
        カフェ・おでかけ・地図
      </h1>

      <div className="seg-tabs" role="tablist" aria-label="表示切替">
        <button type="button" role="tab" aria-selected={view === "cafes"} className={`seg-tab ${view === "cafes" ? "active" : ""}`} onClick={() => switchView("cafes")}>
          <Coffee size={15} />
          <span>カフェ</span>
        </button>
        <button type="button" role="tab" aria-selected={view === "list"} className={`seg-tab ${view === "list" ? "active" : ""}`} onClick={() => switchView("list")}>
          <List size={15} />
          <span>スポット</span>
        </button>
        <button type="button" role="tab" aria-selected={view === "map"} className={`seg-tab ${view === "map" ? "active" : ""}`} onClick={() => switchView("map")}>
          <MapIcon size={15} />
          <span>地図</span>
        </button>
        <button type="button" role="tab" aria-selected={view === "openings"} className={`seg-tab ${view === "openings" ? "active" : ""}`} onClick={() => switchView("openings")}>
          <Sparkles size={15} />
          <span>新店</span>
        </button>
      </div>

      {view === "cafes" && (
        <section style={{ marginTop: "12px" }}>
          <p style={{ fontSize: "13px", color: "var(--ink-muted)", marginBottom: "8px" }}>
            自宅・職場まわりのサッと寄れるコーヒースタンドから、バスや地下鉄で足を伸ばしたいロンドンの名店カフェまで揃えています。
          </p>
          <div className="filter-scroll" style={{ marginBottom: "8px" }} aria-label="カフェのエリア絞り込み">
            {[
              { id: "all", label: "すべて" },
              { id: "home", label: "自宅周辺" },
              { id: "office", label: "職場周辺" },
              { id: "london", label: "足を伸ばして" }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`filter-btn ${cafeAreaFilter === tab.id ? "active" : ""}`}
                onClick={() => setCafeAreaFilter(tab.id as "all" | AreaId)}
              >
                {tab.label}
              </button>
            ))}
            <button type="button" className={`filter-btn ${openOnly ? "active" : ""}`} onClick={() => setOpenOnly((v) => !v)}>
              <Clock size={14} />
              <span>今営業中</span>
            </button>
          </div>

          <div className="outing-grid">
            {cafesList.map((cafe) => (
              <PlaceCard
                key={cafe.id}
                place={cafe}
                preferredAnchor={cafe.area === "office" ? "office" : anchor}
                savedEntry={savedMap.get(`place:${cafe.id}`)}
                visitedEntry={coupleState?.visited[cafe.id]}
                showOfficeTip={cafe.area === "office"}
                onToggleSave={handleToggleSavePlace}
              />
            ))}
            {loaded && cafesList.length === 0 && (
              <div className="card">
                <p style={{ color: "var(--ink-muted)", fontSize: "14px" }}>
                  現在条件に合うカフェがありません。営業時間フィルターを外してご確認ください。
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {(view === "list" || view === "map") && (
        <div style={{ marginTop: "12px" }}>
          <div className="filter-scroll" aria-label="エリア切替">
            {[
              { id: "all", label: "すべて" },
              { id: "home", label: "自宅周辺" },
              { id: "office", label: "職場周辺" },
              { id: "london", label: "ロンドン・近郊" }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`filter-btn ${areaFilter === tab.id ? "active" : ""}`}
                onClick={() => {
                  const val = tab.id as "all" | AreaId;
                  setAreaFilter(val);
                  if (val === "home") setAnchor("home");
                  if (val === "office") setAnchor("office");
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="filter-scroll" aria-label="起点と徒歩分数フィルター">
            <button type="button" className={`filter-btn ${effectiveAnchor === "home" ? "active" : ""}`} onClick={() => setAnchor("home")}>
              自宅から
            </button>
            <button type="button" className={`filter-btn ${effectiveAnchor === "office" ? "active" : ""}`} onClick={() => setAnchor("office")}>
              職場から
            </button>
            {areaFilter !== "london" &&
              ([5, 10, 20, 0] as const).map((min) => (
                <button key={min} type="button" className={`filter-btn ${maxMinutes === min ? "active" : ""}`} onClick={() => setMaxMinutes(min)}>
                  {min === 0 ? "すべて" : `徒歩${min}分以内`}
                </button>
              ))}
            <button type="button" className={`filter-btn ${openOnly ? "active" : ""}`} onClick={() => setOpenOnly((v) => !v)}>
              <Clock size={14} />
              <span>今開いている</span>
            </button>
          </div>

          <div className="filter-scroll" aria-label="カテゴリフィルター">
            {CATEGORIES.map((cat) => (
              <button key={cat} type="button" className={`filter-btn ${category === cat ? "active" : ""}`} onClick={() => setCategory(cat)}>
                {cat}
              </button>
            ))}
          </div>
        </div>
      )}

      {view === "list" && (
        <section style={{ marginTop: "10px" }}>
          <div style={{ fontSize: "13px", color: "var(--ink-muted)", marginBottom: "8px" }}>
            {areaFilter === "london"
              ? "ロンドン・近郊（バス・地下鉄圏内）"
              : effectiveAnchor === "home"
                ? "Aldersgate St, EC1A 一帯"
                : "Leadenhall Building 一帯"}{" "}
            ・{filteredPlaces.length}件
          </div>
          <div className="outing-grid">
            {filteredPlaces.map((p) => (
              <PlaceCard
                key={p.id}
                place={p}
                preferredAnchor={effectiveAnchor}
                savedEntry={savedMap.get(`place:${p.id}`)}
                visitedEntry={coupleState?.visited[p.id]}
                showOfficeTip={p.area === "office"}
                onToggleSave={handleToggleSavePlace}
              />
            ))}
            {!loaded && filteredPlaces.length === 0 && (
              <div className="card">
                <p style={{ color: "var(--ink-muted)", fontSize: "14px" }}>スポットを読み込み中...</p>
              </div>
            )}
            {loaded && filteredPlaces.length === 0 && (
              <div className="card">
                <p style={{ color: "var(--ink-muted)", fontSize: "14px" }}>
                  条件に合うスポットがありません。徒歩分数や営業時間フィルターを緩めてご覧ください。
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {view === "map" && centers && (
        <section style={{ marginTop: "12px" }}>
          <Suspense fallback={<div className="card">地図を読み込み中...</div>}>
            <LazyMap
              publicAreaCenters={centers}
              focusAnchor={effectiveAnchor}
              height={420}
              markers={filteredPlaces
                .filter((p) => typeof p.lat === "number" && typeof p.lng === "number")
                .map((p) => ({
                  id: p.id,
                  title: p.name,
                  subtitle:
                    p.area === "london" && p.transitNote
                      ? `${p.category}・${p.transitNote}`
                      : `${p.category}・${effectiveAnchor === "home" ? "自宅" : "職場"}徒歩${getWalkTimeForAnchor(p.walkTimes, effectiveAnchor)?.minutes ?? "-"}分`,
                  lat: p.lat!,
                  lng: p.lng!,
                  href: `/place/${p.id}`,
                  kind: "place"
                }))}
            />
          </Suspense>
        </section>
      )}

      {view === "openings" && (
        <section style={{ marginTop: "14px" }}>
          <div className="section-head">
            <h2 className="section-title">話題の新店・開店予定（自宅・職場エリア）</h2>
            <Link to="/places" className="section-link">スポット一覧へ</Link>
          </div>
          <div className="outing-grid">
            {openings.map((op) => {
              const days = op.openedOn ? diffDaysLondon(op.openedOn.slice(0, 10), todayStr) : 99;
              const isThisMonth = !op.isUpcoming && days >= 0 && days <= 31;
              const vis = getOpeningVisual(op);
              return (
                <article key={op.id} className="card visual-card">
                  {vis ? (
                    <div className="visual-thumb-wrap">
                      <img src={vis.src} alt={vis.alt} className="visual-thumb" loading="lazy" />
                      <div className="visual-thumb-badges">
                        <span className="thumb-pill thumb-pill-gold">
                          {op.isUpcoming ? "開店予定" : isThisMonth ? "今月オープン" : "90日以内"}
                        </span>
                        <span className="thumb-pill">{op.category}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="editorial-card-head">
                      <span className="chip chip-gold">
                        {op.isUpcoming ? "開店予定" : isThisMonth ? "今月オープン" : "90日以内"}
                      </span>
                      <span className="chip">{op.category}</span>
                    </div>
                  )}
                  <div className="visual-card-body">
                    <div className="chip-row" style={{ marginBottom: "6px" }}>
                      <WalkTimeChip walkTimes={op.walkTimes} showBoth compact />
                    </div>
                    <h3 className="serif" style={{ fontSize: "1.12rem" }}>{op.placeName}</h3>
                    {op.placeNameEn && op.placeNameEn !== op.placeName && (
                      <div style={{ fontSize: "12px", color: "var(--ink-muted)" }}>{op.placeNameEn}</div>
                    )}
                    {op.description && <p style={{ fontSize: "13.5px", color: "var(--ink-muted)", marginTop: "6px" }}>{op.description}</p>}
                    <div style={{ marginTop: "auto", paddingTop: "8px", fontSize: "12px", color: "var(--ink-muted)" }}>
                      開店日: {op.openedOn ? op.openedOn.slice(0, 10) : "開店日は未発表"}
                      {op.addressNote ? ` ・ ${op.addressNote}` : ""}
                    </div>
                    <div style={{ marginTop: "8px" }}>
                      <SourceBadge sources={op.sources} />
                    </div>
                  </div>
                </article>
              );
            })}
            {openings.length === 0 && (
              <div className="card">
                <p style={{ color: "var(--ink-muted)", fontSize: "14px" }}>
                  現在掲載対象（90日以内・開店予定）の新店情報はありません。
                </p>
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
