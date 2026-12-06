import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, HashRouter, Navigate, Route, Routes } from "react-router-dom";
import type { CoupleState, UserRole } from "../lib/types.ts";
import { api, IS_STATIC_MODE } from "./lib/api.ts";
import { updateAppBadge } from "./lib/push.ts";
import { getLocalUserRole, readCache, setLocalUserRole } from "./lib/storage.ts";
import { AuthGate } from "./app/AuthGate.tsx";
import { EventDetailPage } from "./app/EventDetailPage.tsx";
import { EventsPage } from "./app/EventsPage.tsx";
import { PlaceDetailPage } from "./app/PlaceDetailPage.tsx";
import { PlacesPage } from "./app/PlacesPage.tsx";
import { RouteDetailPage } from "./app/RouteDetailPage.tsx";
import { SafetyDetailPage } from "./app/SafetyDetailPage.tsx";
import { SavedPage } from "./app/SavedPage.tsx";
import { SettingsPage } from "./app/SettingsPage.tsx";
import { SourcesPage } from "./app/SourcesPage.tsx";
import { TodayPage } from "./app/TodayPage.tsx";
import { WalkPage } from "./app/WalkPage.tsx";
import { BottomNav } from "./components/BottomNav.tsx";
import { OfflineBanner } from "./components/OfflineBanner.tsx";
import { SearchModal } from "./components/SearchModal.tsx";
import { TopBar } from "./components/TopBar.tsx";

export function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [coupleState, setCoupleState] = useState<CoupleState | null>(() =>
    readCache<{ state: CoupleState }>("state")?.state ?? null
  );
  const [userRole, setUserRole] = useState<UserRole>(() => getLocalUserRole());
  const [searchOpen, setSearchOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(() => !navigator.onLine);
  const [highAlertCount, setHighAlertCount] = useState(0);

  const loadInitialState = useCallback(() => {
    api
      .getState()
      .then((res) => setCoupleState(res.state))
      .catch(() => {});
  }, []);

  useEffect(() => {
    api
      .getAuthStatus()
      .then((s) => {
        setAuthRequired(s.authEnabled && !s.authenticated);
        setAuthChecked(true);
        if (!s.authEnabled || s.authenticated) {
          loadInitialState();
        }
      })
      .catch(() => {
        // オフライン起動時はキャッシュで継続できるようにする
        setAuthChecked(true);
        loadInitialState();
      });
  }, [loadInitialState]);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const handleBadgeCount = useCallback((count: number) => {
    setHighAlertCount(count);
    void updateAppBadge(count);
  }, []);

  const handleRoleChange = (role: UserRole) => {
    setUserRole(role);
    setLocalUserRole(role);
  };

  if (!authChecked) {
    return (
      <main className="app-shell" style={{ paddingTop: "32px" }}>
        <div className="card">読み込み中...</div>
      </main>
    );
  }

  if (authRequired) {
    return (
      <AuthGate
        onSuccess={() => {
          setAuthRequired(false);
          loadInitialState();
        }}
      />
    );
  }

  const Router = IS_STATIC_MODE ? HashRouter : BrowserRouter;

  return (
    <Router>
      <TopBar onOpenSearch={() => setSearchOpen(true)} highAlertCount={highAlertCount} />
      <OfflineBanner isOffline={isOffline} lastUpdatedAt={coupleState?.updatedAt} />

      <Routes>
        <Route
          path="/"
          element={
            <TodayPage
              coupleState={coupleState}
              userRole={userRole}
              onStateChange={setCoupleState}
              onBadgeCount={handleBadgeCount}
            />
          }
        />
        <Route
          path="/places"
          element={
            <PlacesPage coupleState={coupleState} userRole={userRole} onStateChange={setCoupleState} />
          }
        />
        <Route
          path="/openings"
          element={<Navigate to="/places?view=openings" replace />}
        />
        <Route
          path="/place/:id"
          element={
            <PlaceDetailPage coupleState={coupleState} userRole={userRole} onStateChange={setCoupleState} />
          }
        />
        <Route
          path="/events"
          element={
            <EventsPage coupleState={coupleState} userRole={userRole} onStateChange={setCoupleState} />
          }
        />
        <Route
          path="/event/:id"
          element={
            <EventDetailPage coupleState={coupleState} userRole={userRole} onStateChange={setCoupleState} />
          }
        />
        <Route
          path="/walk"
          element={<WalkPage coupleState={coupleState} userRole={userRole} onStateChange={setCoupleState} />}
        />
        <Route path="/deals" element={<Navigate to="/events?tab=deals" replace />} />
        <Route path="/checklist" element={<Navigate to="/walk?tab=checklist" replace />} />
        <Route path="/route/:id" element={<RouteDetailPage />} />
        <Route path="/safety" element={<SafetyDetailPage />} />
        <Route
          path="/saved"
          element={
            <SavedPage
              coupleState={coupleState}
              userRole={userRole}
              onUserRoleChange={handleRoleChange}
              onStateChange={setCoupleState}
            />
          }
        />
        <Route
          path="/settings"
          element={
            <SettingsPage
              coupleState={coupleState}
              userRole={userRole}
              onUserRoleChange={handleRoleChange}
              onStateChange={setCoupleState}
            />
          }
        />
        <Route path="/sources" element={<SourcesPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <BottomNav />
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </Router>
  );
}

export default App;
