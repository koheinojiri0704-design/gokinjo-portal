import { AlertCircle, CheckCircle2, Train } from "lucide-react";
import { Link } from "react-router-dom";
import type { CommuteLineStatus } from "../../lib/types.ts";

interface Props {
  lines: CommuteLineStatus[];
}

export function CommuteChips({ lines }: Props) {
  if (!lines || lines.length === 0) return null;

  const homeLines = lines.filter((l) => l.anchorGroup === "home");
  const officeLines = lines.filter((l) => l.anchorGroup === "office");

  const renderGroup = (title: string, group: CommuteLineStatus[]) => (
    <div className="card">
      <div className="small-caps" style={{ marginBottom: "8px" }}>{title}</div>
      <div className="chip-row">
        {group.map((line) => {
          const ok = !line.isDisrupted;
          return (
            <Link
              key={line.lineId}
              to="/safety"
              className={`chip ${ok ? "chip-ok" : "chip-warn"}`}
              style={{ textDecoration: "none" }}
              title={line.reason || line.statusLabel}
            >
              {ok ? <CheckCircle2 size={13} aria-hidden="true" /> : <AlertCircle size={13} aria-hidden="true" />}
              <span style={{ fontWeight: 600 }}>{line.name}</span>
              <span>{line.statusJa}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );

  return (
    <section className="section-block" aria-label="通勤路線の状態">
      <div className="section-head">
        <h2 className="section-title">
          <Train size={18} color="var(--accent)" aria-hidden="true" />
          <span>通勤路線の状態（TfL）</span>
        </h2>
        <Link to="/safety" className="section-link">詳細 →</Link>
      </div>
      <div className="commute-group-grid">
        {renderGroup("自宅側（Barbican / Farringdon）", homeLines)}
        {renderGroup("職場側（Bank / Liverpool St）", officeLines)}
      </div>
    </section>
  );
}
