import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowLeft, CloudRain, Footprints } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { WalkRoute } from "../../lib/types.ts";
import { api, type PublicAreaCenters } from "../lib/api.ts";
import { SourceBadge } from "../components/SourceBadge.tsx";

const LazyMap = lazy(() => import("../components/LazyMap.tsx"));

export function RouteDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [route, setRoute] = useState<WalkRoute | null>(null);
  const [centers, setCenters] = useState<PublicAreaCenters | null>(null);

  useEffect(() => {
    api.getWalk().then((r) => {
      setRoute(r.routes.find((item) => item.id === id) ?? null);
      setCenters(r.publicAreaCenters);
    }).catch(() => {});
  }, [id]);

  if (!route) {
    return (
      <main className="app-shell" style={{ paddingTop: "20px" }}>
        <button type="button" className="btn" onClick={() => navigate(-1)}>
          <ArrowLeft size={16} /> 戻る
        </button>
        <div className="card" style={{ marginTop: "14px" }}>コースを読み込み中...</div>
      </main>
    );
  }

  return (
    <main className="app-shell route-reader" style={{ paddingTop: "14px", paddingBottom: "28px" }}>
      <button type="button" className="btn" onClick={() => navigate(-1)} style={{ marginBottom: "12px" }}>
        <ArrowLeft size={16} /> 戻る
      </button>

      <article className="card">
        <div className="chip-row" style={{ marginBottom: "8px" }}>
          <span className="chip chip-accent">
            <Footprints size={13} /> {route.startAnchor === "home" ? "自宅発" : "職場発"}
          </span>
          <span className="chip">約{route.durationMinutes}分 / {route.distanceKm}km</span>
          {route.season && <span className="chip chip-ok">{route.season}</span>}
        </div>

        <h1 className="serif" style={{ fontSize: "1.5rem" }}>{route.title}</h1>
        <p style={{ marginTop: "10px" }}>{route.summary}</p>

        {route.rainAlternative && (
          <div
            style={{
              marginTop: "12px",
              padding: "12px",
              borderRadius: "var(--radius-sm)",
              background: "var(--warn-soft)",
              fontSize: "15px",
              display: "flex",
              alignItems: "flex-start",
              gap: "8px"
            }}
          >
            <CloudRain size={18} color="var(--warn)" style={{ marginTop: "3px", flexShrink: 0 }} />
            <span>雨天時の短縮案: {route.rainAlternative}</span>
          </div>
        )}
      </article>

      {centers && route.path && route.path.length > 1 && (
        <section className="section-block">
          <div className="section-head">
            <h2 className="section-title">ルート地図</h2>
          </div>
          <Suspense fallback={<div className="card">地図を読み込み中...</div>}>
            <LazyMap
              publicAreaCenters={centers}
              focusAnchor={route.startAnchor}
              routePath={route.path}
              height={320}
            />
          </Suspense>
        </section>
      )}

      <section className="section-block">
        <div className="section-head">
          <h2 className="section-title">立ち寄りスポット順路</h2>
        </div>
        <div className="card-stack">
          {route.stops.map((stop, idx) => (
            <article key={idx} className="card">
              <div className="small-caps" style={{ marginBottom: "4px" }}>
                SPOT {idx + 1}
              </div>
              <h3 className="serif" style={{ fontSize: "1.22rem", marginBottom: "6px" }}>
                {stop.placeId ? (
                  <Link to={`/place/${stop.placeId}`} style={{ color: "var(--ink)" }}>
                    {stop.name} →
                  </Link>
                ) : (
                  stop.name
                )}
              </h3>
              <p>{stop.note}</p>
            </article>
          ))}
        </div>
      </section>

      <div style={{ marginTop: "14px" }}>
        <SourceBadge sources={route.sources} />
      </div>
    </main>
  );
}
