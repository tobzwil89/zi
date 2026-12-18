// Zì läuft immer online: Hier wird nichts zwischengespeichert. Der Service Worker ist nur noch für
// Erinnerungen da und sorgt dafür, dass die eigenen Dateien immer aktuell vom Server kommen.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil( // alte Zwischenspeicher löschen
  caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method === "GET" && new URL(e.request.url).origin === location.origin) e.respondWith(fetch(e.request, { cache: "no-cache" }));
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
