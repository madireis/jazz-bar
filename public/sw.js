// Jazz Bar Service Worker — Enables PWA installation + offline support
const CACHE_NAME = "jazzbar-v4";

// Static assets to cache on install
const PRECACHE_ASSETS = [
  "./",
  "./scenes/live-bar.jpg",
  "./scenes/lounge.jpg",
  "./scenes/rain-booth.jpg",
  "./alarm.wav",
  "./timerstart.wav",
  "./rain.ogg",
  "./fireplace.ogg",
  "./bar_murmur.ogg",
  "./bar-bg.jpeg",
  "./favicon.ico",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  // Only handle same-origin GET requests without Range headers (Cache API rejects 206 Partial Content)
  if (!event.request.url.startsWith(self.location.origin)) return;
  if (event.request.method !== "GET" || event.request.headers.has("range")) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (
          response.status === 200 &&
          (event.request.url.match(/\.(ogg|wav|jpeg|jpg|png|ico|woff2?|css|js)$/) ||
            event.request.url === self.registration.scope)
        ) {
          const clone = response.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(event.request, clone))
            .catch(() => {});
        }
        return response;
      });
    }),
  );
});
