import { Search, Settings } from "lucide-react";
import { Link } from "react-router-dom";

interface Props {
  onOpenSearch: () => void;
  showSettings?: boolean;
  highAlertCount?: number;
}

export function TopBar({ onOpenSearch, showSettings = true, highAlertCount = 0 }: Props) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link to="/" className="topbar-brand" style={{ textDecoration: "none" }}>
          <span className="small-caps">ALDERSGATE • BARBICAN • LEADENHALL</span>
          <span className="topbar-title">
            <span>ご近所ポータル</span>
          </span>
        </Link>
        <div className="topbar-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={onOpenSearch}
            aria-label="横断検索を開く"
            title="検索"
          >
            <Search size={20} aria-hidden="true" />
          </button>
          {showSettings && (
            <Link
              to="/settings"
              className="icon-btn"
              aria-label="設定とデータ管理を開く"
              title="設定"
              style={{ position: "relative" }}
            >
              <Settings size={20} aria-hidden="true" />
              {highAlertCount > 0 && (
                <span
                  aria-label={`重要アラート ${highAlertCount}件`}
                  style={{
                    position: "absolute",
                    top: "7px",
                    right: "7px",
                    width: "8px",
                    height: "8px",
                    borderRadius: "999px",
                    background: "var(--danger)"
                  }}
                />
              )}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
