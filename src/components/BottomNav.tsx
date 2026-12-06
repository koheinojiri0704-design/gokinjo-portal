import { Bookmark, CalendarDays, Compass, Home, MapPin } from "lucide-react";
import { NavLink } from "react-router-dom";

export function BottomNav() {
  const tabs = [
    { to: "/", label: "今日", icon: Home, end: true },
    { to: "/places", label: "近所", icon: MapPin },
    { to: "/events", label: "イベント", icon: CalendarDays },
    { to: "/walk", label: "散歩", icon: Compass },
    { to: "/saved", label: "保存", icon: Bookmark }
  ];

  return (
    <nav className="bottom-nav" aria-label="メインナビゲーション">
      <div className="bottom-nav-inner">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) => `nav-tab ${isActive ? "active" : ""}`}
            >
              <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
              <span>{tab.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
