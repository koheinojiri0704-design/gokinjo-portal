/// <reference lib="webworker" />
import { cleanupOutdatedCaches, precacheAndRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { CacheFirst, NetworkFirst, StaleWhileRevalidate } from "workbox-strategies";
import { ExpirationPlugin } from "workbox-expiration";

declare let self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// Matched spot photos cached lazily on view so initial PWA precache stays lightweight
registerRoute(
  ({ url }) => url.pathname.includes("/images/spots/"),
  new CacheFirst({
    cacheName: "gokinjo-spot-photos-v1",
    plugins: [
      new ExpirationPlugin({
        maxEntries: 100,
        maxAgeSeconds: 30 * 24 * 60 * 60
      })
    ]
  })
);

// API responses cached with NetworkFirst so Today / Places / Saved / Walk work offline
registerRoute(
  ({ url }) =>
    url.pathname.startsWith("/api/") &&
    !url.pathname.startsWith("/api/push/") &&
    !url.pathname.startsWith("/api/admin/") &&
    !url.pathname.startsWith("/api/auth/"),
  new NetworkFirst({
    cacheName: "waganiwa-api-v1",
    networkTimeoutSeconds: 4,
    plugins: [
      new ExpirationPlugin({
        maxEntries: 60,
        maxAgeSeconds: 7 * 24 * 60 * 60
      })
    ]
  })
);

// GitHub Pages static bundle cached with NetworkFirst so offline viewing uses latest snapshot
registerRoute(
  ({ url }) => url.pathname.endsWith("/static-data/bundle.json"),
  new NetworkFirst({
    cacheName: "gokinjo-static-data-v1",
    networkTimeoutSeconds: 4,
    plugins: [
      new ExpirationPlugin({
        maxEntries: 4,
        maxAgeSeconds: 7 * 24 * 60 * 60
      })
    ]
  })
);

// ArcGIS World Topo Map tiles lightly cached for recently viewed map areas
registerRoute(
  ({ url }) => url.hostname === "server.arcgisonline.com",
  new StaleWhileRevalidate({
    cacheName: "waganiwa-map-tiles-v1",
    plugins: [
      new ExpirationPlugin({
        maxEntries: 120,
        maxAgeSeconds: 14 * 24 * 60 * 60
      })
    ]
  })
);

// Quiet update: allow new SW to activate cleanly for next navigation/reload without claiming mid-session clients
self.addEventListener("install", () => {
  void self.skipWaiting();
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    void self.skipWaiting();
  }
});

// Web Push Notification + App Badge + Deep Link
self.addEventListener("push", (event) => {
  if (!event.data) return;
  let payload: { title?: string; body?: string; url?: string; badgeCount?: number; tag?: string } = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { title: "ご近所ポータル", body: event.data.text(), url: "/" };
  }

  const scopeUrl = self.registration?.scope || "/";
  const iconUrl = new URL("icons/icon-192.png", scopeUrl).href;
  const title = payload.title || "ご近所ポータル";
  const options: NotificationOptions = {
    body: payload.body || "",
    icon: iconUrl,
    badge: iconUrl,
    tag: payload.tag || "gokinjo-portal",
    data: { url: payload.url || scopeUrl }
  };

  event.waitUntil(
    (async () => {
      await self.registration.showNotification(title, options);
      const navWithBadge = self.navigator as Navigator & {
        setAppBadge?: (count?: number) => Promise<void>;
      };
      if (typeof navWithBadge.setAppBadge === "function" && typeof payload.badgeCount === "number") {
        try {
          if (payload.badgeCount > 0) await navWithBadge.setAppBadge(payload.badgeCount);
        } catch {
          // ignore badge API unsupported errors
        }
      }
    })()
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data?.url as string) || "/";
  event.waitUntil(
    (async () => {
      const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of clients) {
        if ("focus" in client) {
          await client.focus();
          if ("navigate" in client) {
            await (client as WindowClient).navigate(targetUrl);
          }
          return;
        }
      }
      await self.clients.openWindow(targetUrl);
    })()
  );
});
