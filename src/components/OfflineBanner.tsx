import { WifiOff } from "lucide-react";
import { formatLondonDateTime } from "../../lib/time.ts";

interface Props {
  isOffline: boolean;
  lastUpdatedAt?: string;
}

export function OfflineBanner({ isOffline, lastUpdatedAt }: Props) {
  if (!isOffline) return null;
  return (
    <div className="offline-banner" role="status" aria-live="polite">
      <div className="app-shell" style={{ display: "flex", alignItems: "center", gap: "8px", padding: 0 }}>
        <WifiOff size={16} aria-hidden="true" />
        <span>
          オフライン表示中（保存済みの情報を閲覧できます
          {lastUpdatedAt ? `・最終更新 ${formatLondonDateTime(lastUpdatedAt)}` : ""}）
        </span>
      </div>
    </div>
  );
}
