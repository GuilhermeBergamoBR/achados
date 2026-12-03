// Service worker de teste (Fase 1). O PWA da parte 2 terá o seu, com a mesma leitura do payload (CONTRACT.md §7).
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let p = {};
  try { p = event.data ? event.data.json() : {}; } catch { p = { title: "Achados", body: event.data ? event.data.text() : "" }; }
  const opts = {
    body: p.body || "",
    tag: p.tag,
    renotify: !!p.urgent,
    requireInteraction: !!p.urgent,
    icon: "icon.svg",
    badge: "icon.svg",
    data: { url: p.url || "/", nid: p.nid, kind: p.kind },
  };
  if (p.image) opts.image = p.image;
  if (Array.isArray(p.actions)) opts.actions = p.actions;
  event.waitUntil(self.registration.showNotification(p.title || "Achados", opts));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const d = event.notification.data || {};
  // nesta página de teste só mostramos o que chegou; o PWA abrirá d.url e registrará feedback (up/down)
  const target = self.registration.scope + "#n=" + encodeURIComponent((event.action ? event.action + " · " : "") + (d.url || ""));
  event.waitUntil(self.clients.openWindow(target));
});
