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

self.addEventListener("push", (event) => {
  let payload;
  try {
    payload = event.data?.json();
  } catch {
    console.error("[SW] Ignoring an invalid push notification payload.");
    return;
  }
  if (!payload || typeof payload.title !== "string" || typeof payload.body !== "string") {
    console.error("[SW] Ignoring an incomplete push notification payload.");
    return;
  }

  const target = new URL(typeof payload.url === "string" ? payload.url : "/", self.location.origin);
  if (target.origin !== self.location.origin) {
    console.error("[SW] Ignoring a push notification with an external link.");
    return;
  }

  event.waitUntil(
    self.registration.showNotification(payload.title.slice(0, 100), {
      body: payload.body.slice(0, 180),
      icon: "/__app/icon-192.png",
      badge: "/__app/icon-192.png",
      tag: typeof payload.tag === "string" ? payload.tag.slice(0, 200) : "touchdesk-event",
      data: { url: `${target.pathname}${target.search}${target.hash}` },
      renotify: false,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin);
  if (target.origin !== self.location.origin) return;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((client) => new URL(client.url).origin === self.location.origin);
      if (existing) {
        return existing.navigate(target.href).then(() => existing.focus());
      }
      return self.clients.openWindow(target.href);
    }),
  );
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
    url.pathname.startsWith("/__app/")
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

