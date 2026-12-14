// Offline: eigene Dateien zuerst aus dem Netz (damit Updates ankommen), sonst aus dem Cache.
// Schriften und Bibliotheken von fremden Servern: Cache zuerst.
const CACHE = "zi-v7";
const OWN = ["./", "index.html", "words.js", "saetze.js", "js/didaktik.js", "js/store.js", "js/srs.js", "js/render.js", "js/apkg.js", "js/sync.js", "js/stats.js", "js/tippen.js", "js/app.js",
  "manifest.webmanifest", "icons/icon.svg", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(OWN)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const own = new URL(req.url).origin === location.origin;
  if (own) {
    e.respondWith(fetch(req, { cache: "no-cache" }).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return r; })
      .catch(() => caches.match(req, { ignoreSearch: true })));
  } else {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
      if (r.ok || r.type === "opaque") { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return r;
    })));
  }
});

// Erinnerungen vom Erinnerungsdienst
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || "Zì", {
    body: d.body || "Zeit zum Lernen.", icon: "icons/icon-192.png", badge: "icons/icon-192.png",
    tag: "zi-erinnerung", data: { url: d.url || "./" },
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    const open = list.find(c => c.url.startsWith(self.registration.scope));
    return open ? open.focus() : self.clients.openWindow(e.notification.data?.url || "./");
  }));
});
