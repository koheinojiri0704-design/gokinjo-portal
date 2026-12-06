import { AlertTriangle, Info, ShieldAlert, TrainFront } from "lucide-react";
import { Link } from "react-router-dom";
import type { AlertItem } from "../../lib/types.ts";
import { SourceBadge } from "./SourceBadge.tsx";

interface Props {
  alerts: AlertItem[];
  compact?: boolean;
}

export function AlertBanner({ alerts, compact = false }: Props) {
  if (!alerts || alerts.length === 0) return null;

  const displayAlerts = compact ? alerts.slice(0, 3) : alerts;

  return (
    <section className="section-block" aria-label="安全・交通アラート">
      <div className="section-head">
        <h2 className="section-title">
          <ShieldAlert size={18} color="var(--accent)" aria-hidden="true" />
          <span>安全・交通アラート（{alerts.length}件）</span>
        </h2>
        <Link to="/safety" className="section-link">
          すべてと治安統計 →
        </Link>
      </div>
      <div className="card-stack">
        {displayAlerts.map((a) => {
          const isHigh = a.severity === "high";
          const isMedium = a.severity === "medium";
          const sevLabel = isHigh ? "緊急度: 高" : isMedium ? "緊急度: 中" : "参考情報";
          const KindIcon = a.kind === "transport" || a.kind === "road" ? TrainFront : isHigh ? AlertTriangle : Info;
          return (
            <article key={a.id} className={`alert-card ${a.severity}`}>
              <div className="chip-row" style={{ marginBottom: "6px" }}>
                <span className={`chip ${isHigh ? "chip-danger" : isMedium ? "chip-warn" : ""}`}>
                  <KindIcon size={13} aria-hidden="true" />
                  <span>{sevLabel}</span>
                </span>
                {a.isOngoing && !a.resolved && (
                  <span className="chip chip-accent">継続掲載中（未解決）</span>
                )}
              </div>
              <h3 className="serif" style={{ fontSize: "1.02rem", marginBottom: "4px" }}>
                {a.title}
              </h3>
              <p style={{ fontSize: "14px", color: "var(--ink)" }}>{a.body}</p>
              <div style={{ marginTop: "8px" }}>
                <SourceBadge sources={a.sources} />
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
