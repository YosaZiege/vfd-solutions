// Service Worker for VFD Solutions PWA
const CACHE_NAME = "vfd-solutions-v2";
const urlsToCache = [
  "/",
  "/dashboard",
  "/dashboard/assistant",
  "/dashboard/library",
  "/offline",
  "/login",
  "/register",
  "/manifest.json",
  "/vfd.png",
  "/icon-192x192.png",
  "/icon-512x512.png",
  "/apple-touch-icon.png",
  "/globe.svg",
  "/file.svg",
];

// Install event - cache resources
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => {
        console.log("Opened cache");
        return cache.addAll(urlsToCache);
      })
      .catch((err) => {
        console.log("Cache install error:", err);
      })
  );
  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log("Deleting old cache:", cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch event - serve from cache, fallback to network
self.addEventListener("fetch", (event) => {
  // Skip non-GET requests
  if (event.request.method !== "GET") return;

  // Skip chrome extensions and other non-http(s) requests
  if (!event.request.url.startsWith("http")) return;

  // Skip cross-origin requests (except for same-site assets)
  const url = new URL(event.request.url);
  const isSameOrigin = url.origin === self.location.origin;
  if (!isSameOrigin) return;

  // Skip API requests - always fetch fresh
  if (event.request.url.includes("/api/")) {
    event.respondWith(fetch(event.request));
    return;
  }

  // Skip Supabase requests - always fetch fresh
  if (event.request.url.includes("supabase.co")) {
    event.respondWith(fetch(event.request));
    return;
  }

  // Skip authentication requests - always fetch fresh
  if (event.request.url.includes("/auth/")) {
    event.respondWith(fetch(event.request));
    return;
  }

  event.respondWith(
    caches.match(event.request).then((response) => {
      // Cache hit - return response
      if (response) {
        return response;
      }

      // Clone the request
      const fetchRequest = event.request.clone();

      return fetch(fetchRequest)
        .then((response) => {
          // Check if valid response
          if (!response || response.status !== 200) {
            return response;
          }

          // Only cache basic or cors responses
          if (response.type !== "basic" && response.type !== "cors") {
            return response;
          }

          // Clone the response
          const responseToCache = response.clone();

          caches.open(CACHE_NAME).then((cache) => {
            try {
              cache.put(event.request, responseToCache);
            } catch (err) {
              console.log("Cache put error:", err);
            }
          });

          return response;
        })
        .catch((err) => {
          console.log("Fetch error:", err);
          // Return offline page if available
          return caches.match("/offline").then((offlineResponse) => {
            return (
              offlineResponse ||
              new Response("Offline - No cached content available", {
                status: 503,
                statusText: "Service Unavailable",
                headers: new Headers({
                  "Content-Type": "text/html",
                }),
              })
            );
          });
        });
    })
  );
});

// Listen for messages from the client
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
