// TouchDesk PWA Service Worker — Offline App Shell & Static Asset Cache
const CACHE_NAME = "touchdesk-v1";
const STATIC_ASSETS = [
  "/",
  "/favicon.svg",
  "/offline.html",
  "/brand/touchline-dark.png",
  "/brand/touchline-light.png",
  "/__app/manifest.webmanifest",
  "/__app/icon-180.png",
  "/__app/icon-192.png",
  "/__app/icon-512.png"
];

// Install: Cache App Shell core assets
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn("[SW] Asset caching non-fatal error:", err);
      });
    })
  );
  self.skipWaiting();
});

// Activate: Clean up old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

// Fetch: Network-first for dynamic navigation and API, cache-first for static assets
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Skip non-GET requests or server API calls
  if (event.request.method !== "GET" || url.pathname.startsWith("/api/")) {
    return;
  }

  // Static fonts, images, scripts -> Stale-while-revalidate
  if (
    url.pathname.startsWith("/_build/") ||
    url.pathname.startsWith("/brand/") ||
    url.pathname.startsWith("/__app/") ||
    url.hostname.includes("fonts.gstatic.com") ||
    url.hostname.includes("fonts.googleapis.com")
  ) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) => {
        return cache.match(event.request).then((cached) => {
          const fetched = fetch(event.request).then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              cache.put(event.request, networkResponse.clone());
            }
            return networkResponse;
          }).catch(() => cached);
          return cached || fetched;
        });
      })
    );
    return;
  }

  // HTML page navigation -> Network-first with offline cache fallback
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          const cached = await cache.match(event.request);
          if (cached) return cached;
          const fallback = await cache.match("/");
          if (fallback) return fallback;
          const offlinePage = await cache.match("/offline.html");
          if (offlinePage) return offlinePage;
          return new Response("TouchDesk is offline. Reconnect to sync.", {
            headers: { "Content-Type": "text/html; charset=utf-8" },
          });
        })
    );
  }
});

