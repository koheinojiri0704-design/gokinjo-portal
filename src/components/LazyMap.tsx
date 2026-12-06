import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { PublicAreaCenters } from "../lib/api.ts";

export interface MapMarkerItem {
  id: string;
  title: string;
  subtitle?: string;
  lat: number;
  lng: number;
  href?: string;
  kind?: "place" | "event";
}

interface Props {
  markers?: MapMarkerItem[];
  routePath?: [number, number][];
  publicAreaCenters: PublicAreaCenters;
  focusAnchor?: "home" | "office";
  height?: number;
}

export default function LazyMap({
  markers = [],
  routePath,
  publicAreaCenters,
  focusAnchor = "home",
  height = 360
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const initialCenter =
      routePath && routePath.length > 0
        ? routePath[0]
        : markers.length === 1
          ? ([markers[0].lat, markers[0].lng] as [number, number])
          : ([publicAreaCenters[focusAnchor].lat, publicAreaCenters[focusAnchor].lng] as [number, number]);

    const map = L.map(el, {
      center: initialCenter,
      zoom: markers.length === 1 ? 16 : 15,
      scrollWheelZoom: false
    });
    mapRef.current = map;

    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}", {
      attribution: "&copy; Esri &amp; OpenStreetMap contributors",
      maxNativeZoom: 18,
      maxZoom: 19
    }).addTo(map);

    // 第3.3章 & 4.2章: 正確な自宅・職場座標ピンは置かず、一般表記ラベル付き半径円のみ表示
    const circles: Array<{ lat: number; lng: number; radiusMeters: number; label: string; color: string }> = [
      { ...publicAreaCenters.home, color: "#8F3D2E" },
      { ...publicAreaCenters.office, color: "#2B5E42" }
    ];
    for (const c of circles) {
      L.circle([c.lat, c.lng], {
        radius: c.radiusMeters,
        color: c.color,
        weight: 1.5,
        fillColor: c.color,
        fillOpacity: 0.08,
        dashArray: "4 4"
      })
        .bindTooltip(c.label, { direction: "top" })
        .addTo(map);
    }

    // Route polyline if provided
    if (routePath && routePath.length > 1) {
      const poly = L.polyline(routePath, {
        color: "#8F3D2E",
        weight: 4,
        opacity: 0.85
      }).addTo(map);
      map.fitBounds(poly.getBounds(), { padding: [24, 24] });
    }

    // Place / Event markers
    for (const m of markers) {
      const dot = L.circleMarker([m.lat, m.lng], {
        radius: 7,
        color: "#FFFFFF",
        weight: 2,
        fillColor: m.kind === "event" ? "#2B5E42" : "#8F3D2E",
        fillOpacity: 0.95
      }).addTo(map);

      const safeTitle = m.title.replace(/</g, "&lt;");
      const safeSub = m.subtitle ? `<br><small>${m.subtitle.replace(/</g, "&lt;")}</small>` : "";
      const linkHtml = m.href ? `<br><a href="${m.href}" style="color:#8F3D2E;font-weight:600">詳細を見る →</a>` : "";
      dot.bindPopup(`<strong>${safeTitle}</strong>${safeSub}${linkHtml}`);
    }

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [markers, routePath, publicAreaCenters, focusAnchor]);

  return (
    <div>
      <div ref={containerRef} className="map-frame" style={{ height: `${height}px` }} aria-label="ご近所マップ" />
      <p style={{ fontSize: "11px", color: "var(--ink-muted)", marginTop: "6px" }}>
        ※ 自宅・職場アンカーはプライバシー保護のため正確なピンを置かず、一般エリア円（Aldersgate St, EC1A 一帯 / Leadenhall Building 一帯）で表示しています。
      </p>
    </div>
  );
}
