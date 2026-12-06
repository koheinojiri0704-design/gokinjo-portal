import { ExternalLink } from "lucide-react";
import type { SourceRef } from "../../lib/types.ts";
import { formatLondonDateTime } from "../../lib/time.ts";

interface Props {
  sources: SourceRef[];
}

export function SourceBadge({ sources }: Props) {
  if (!sources || sources.length === 0) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center", fontSize: "12px", color: "var(--ink-muted)" }}>
      <span>出典:</span>
      {sources.map((s, idx) => (
        <a
          key={`${s.url}-${idx}`}
          href={s.url}
          target="_blank"
          rel="noopener noreferrer"
          style={{ display: "inline-flex", alignItems: "center", gap: "4px", color: "var(--accent)" }}
        >
          <span>{s.name}</span>
          <ExternalLink size={12} aria-hidden="true" />
          <span style={{ color: "var(--ink-muted)", fontSize: "11px" }}>
            ({formatLondonDateTime(s.fetchedAt)})
          </span>
        </a>
      ))}
    </div>
  );
}
