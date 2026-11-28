const CACHE = "money-mm-static-v4";
const SAFE_ASSETS = ["/offline.html", "/icons/icon.svg", "/icons/icon-192.png", "/icons/icon-512.png"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SAFE_ASSETS)));
});
self.addEventListener('message', event => {if(event.data?.type==='ACTIVATE_UPDATE')self.skipWaiting();});
self.addEventListener("activate", event => event.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("money-mm-static-") && key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim())
));
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (event.request.mode === "navigate") {
    // Network only for HTML. Never retain an account page, token, or user data.
    event.respondWith(fetch(event.request).catch(() => caches.match("/offline.html")));
  } else if (SAFE_ASSETS.includes(url.pathname) && !url.search) {
    event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
  }
});
