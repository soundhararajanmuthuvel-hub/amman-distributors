// Amman Distributors PWA Service Worker & Real Web Push Notifications
const CACHE_NAME = "amman-distributors-v2";

// Safe static assets to pre-cache on install
const PRECACHE_ASSETS = [
  "/",
  "/offline.html",
  "/favicon.ico",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/badge-72.png"
];

// Install event: cache core shell assets
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS);
    }).then(() => self.skipWaiting())
  );
});

// Activate event: purge old caches & immediately take control
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch event: Network-first for APIs/dynamic data, stale-while-revalidate for safe static assets
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // 1. NEVER cache /api endpoints, dynamic mutations, or non-GET requests
  if (url.pathname.startsWith("/api") || event.request.method !== "GET") {
    return;
  }

  // 2. Safe static assets (JS, CSS, fonts, images, manifest)
  const isStaticAsset =
    url.pathname.startsWith("/assets/") ||
    url.pathname.endsWith(".js") ||
    url.pathname.endsWith(".css") ||
    url.pathname.endsWith(".woff2") ||
    url.pathname.endsWith(".ico") ||
    url.pathname.endsWith(".png") ||
    url.pathname.endsWith(".svg") ||
    url.pathname.endsWith(".webmanifest");

  if (isStaticAsset) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        const fetchPromise = fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        }).catch(() => cachedResponse);

        return cachedResponse || fetchPromise;
      })
    );
    return;
  }

  // 3. Navigation (HTML pages): Network-first with offline.html fallback
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        const offline = await caches.match("/offline.html");
        return offline || new Response("Internet connection required", {
          status: 503,
          headers: { "Content-Type": "text/plain" }
        });
      })
    );
  }
});

// =========================================================================
// --- WEB PUSH NOTIFICATION HANDLERS ---
// =========================================================================

self.addEventListener("push", (event) => {
  let payload = {
    title: "Amman Distributors",
    body: "A new business update is available.",
    targetUrl: "/",
    category: "general",
    priority: "normal"
  };

  if (event.data) {
    try {
      const data = event.data.json();
      payload = {
        ...payload,
        ...data
      };
    } catch {
      const text = event.data.text();
      if (text) {
        payload.body = text;
      }
    }
  }

  // Determine vibration pattern based on priority
  let vibratePattern = [100, 50, 100];
  if (payload.priority === "urgent" || payload.priority === "high") {
    vibratePattern = [200, 100, 200, 100, 200];
  }

  const options = {
    body: payload.body || "New notification from Amman Distributors",
    icon: payload.icon || "/icons/icon-192.png",
    badge: payload.badge || "/icons/badge-72.png",
    vibrate: vibratePattern,
    data: {
      targetUrl: payload.targetUrl || "/",
      notificationId: payload.id || payload.notificationId,
      category: payload.category || "general"
    },
    tag: payload.tag || payload.category || "amman-notification",
    renotify: true,
    requireInteraction: payload.priority === "urgent"
  };

  event.waitUntil(
    self.registration.showNotification(payload.title, options)
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  // Validate internal target URL safely (prevent open redirect attacks)
  let rawUrl = event.notification.data?.targetUrl || "/";
  if (!rawUrl.startsWith("/") || rawUrl.startsWith("//")) {
    rawUrl = "/";
  }

  const destinationUrl = new URL(rawUrl, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      // Check if an existing application tab/PWA window is open
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          if ("navigate" in client && client.url !== destinationUrl) {
            client.navigate(destinationUrl);
          }
          return client.focus();
        }
      }
      // If no matching window is open, open a new window/PWA instance
      if (self.clients.openWindow) {
        return self.clients.openWindow(destinationUrl);
      }
    })
  );
});
