import type { CrimeAreaStats } from "../../lib/types.ts";
import { SourceBadge } from "./SourceBadge.tsx";

interface Props {
  stats: CrimeAreaStats;
}

export function CrimeChart({ stats }: Props) {
  const maxMonth = Math.max(1, ...stats.monthlyCounts.map((m) => m.total));
  const maxCat = Math.max(1, ...stats.categories.map((c) => c.count));

  return (
    <div className="card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: "8px", marginBottom: "10px" }}>
        <h3 className="serif" style={{ fontSize: "1.08rem" }}>
          {stats.areaLabel} — 周辺1マイル治安統計
        </h3>
        <span className="chip">最新公表月: {stats.latestMonth}</span>
      </div>

      {/* Pure SVG Monthly Trend Chart */}
      <div style={{ marginBottom: "14px" }}>
        <div className="small-caps" style={{ marginBottom: "6px" }}>
          直近6ヶ月の届出総数推移
        </div>
        <svg
          viewBox="0 0 360 120"
          width="100%"
          height="120"
          role="img"
          aria-label={`${stats.areaLabel}の月別犯罪件数グラフ`}
          style={{ display: "block", overflow: "visible" }}
        >
          {stats.monthlyCounts.map((m, i) => {
            const barW = 36;
            const gap = 20;
            const x = 14 + i * (barW + gap);
            const h = Math.max(6, Math.round((m.total / maxMonth) * 74));
            const y = 90 - h;
            const isLatest = i === stats.monthlyCounts.length - 1;
            return (
              <g key={m.month}>
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={h}
                  rx="4"
                  fill={isLatest ? "var(--accent)" : "var(--border-strong)"}
                />
                <text
                  x={x + barW / 2}
                  y={y - 5}
                  textAnchor="middle"
                  fontSize="10"
                  fill="var(--ink)"
                  fontWeight={isLatest ? "700" : "400"}
                >
                  {m.total}
                </text>
                <text x={x + barW / 2} y={108} textAnchor="middle" fontSize="10" fill="var(--ink-muted)">
                  {m.month.slice(2)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Category Breakdown */}
      <div style={{ marginBottom: "14px" }}>
        <div className="small-caps" style={{ marginBottom: "8px" }}>
          {stats.latestMonth} 主な内訳（上位6種）
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          {stats.categories.map((cat) => {
            const pct = Math.max(4, Math.round((cat.count / maxCat) * 100));
            return (
              <div key={cat.category} style={{ fontSize: "13px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "2px" }}>
                  <span>{cat.labelJa}</span>
                  <span style={{ fontWeight: 600 }}>{cat.count}件</span>
                </div>
                <div style={{ height: "6px", background: "var(--surface-muted)", borderRadius: "999px", overflow: "hidden" }}>
                  <div style={{ width: `${pct}%`, height: "100%", background: "var(--accent)" }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Calm Actionable Safety Notes */}
      <div style={{ padding: "10px 12px", background: "var(--surface-muted)", borderRadius: "var(--radius-sm)", marginBottom: "10px" }}>
        <div className="small-caps" style={{ marginBottom: "4px" }}>日常の注意メモ</div>
        <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13px", display: "flex", flexDirection: "column", gap: "4px" }}>
          {stats.safetyNotes.map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
      </div>

      <SourceBadge sources={[stats.source]} />
    </div>
  );
}
