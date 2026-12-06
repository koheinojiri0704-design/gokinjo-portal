import { Footprints } from "lucide-react";
import type { AnchorId, WalkTime } from "../../lib/types.ts";
import { formatDistanceBandJa } from "../../lib/walkTime.ts";

interface Props {
  walkTimes: WalkTime[];
  preferredAnchor?: AnchorId;
  showBoth?: boolean;
  compact?: boolean;
}

export function WalkTimeChip({ walkTimes, preferredAnchor, showBoth = false, compact = false }: Props) {
  if (!walkTimes || walkTimes.length === 0) return null;

  const list = showBoth
    ? walkTimes
    : [walkTimes.find((w) => w.anchor === (preferredAnchor ?? "home")) ?? walkTimes[0]];

  return (
    <>
      {list.map((wt) => {
        const label = wt.anchor === "home" ? "自宅" : "職場";
        const isFar = wt.minutes > 30;
        const text = isFar
          ? `${label}から約${wt.minutes}分（電車推奨）`
          : `${label}徒歩${wt.minutes}分`;
        return (
          <span key={wt.anchor} className="chip chip-walk" title={formatDistanceBandJa(wt.distanceBand)}>
            <Footprints size={13} aria-hidden="true" />
            <span>{text}</span>
            {!compact && !isFar && (
              <span style={{ color: "var(--ink-muted)", fontSize: "11px" }}>
                ({formatDistanceBandJa(wt.distanceBand)})
              </span>
            )}
          </span>
        );
      })}
    </>
  );
}
