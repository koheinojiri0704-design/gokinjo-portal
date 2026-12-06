import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/tokens.css";
import "./styles/global.css";
import "./styles/components.css";
import { applyThemePreference, getThemePreference } from "./lib/storage.ts";
import { App } from "./App.tsx";

applyThemePreference(getThemePreference());

// Register PWA Service Worker quietly (never force-reload mid-session to preserve unsaved memos)
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // ignore SW registration failure in restricted environments
    });
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
