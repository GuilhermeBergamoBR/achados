/// <reference lib="webworker" />
/**
 * Service worker do Achados (Serwist). Cache offline do app, Web Push e deep links (CONTRACT §7).
 * Dados da casa NÃO são cacheados aqui: o cache de dados é o do TanStack Query no próprio app.
 */
import { defaultCache } from "@serwist/turbopack/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NetworkOnly, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}
declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // API do app e Supabase: sempre rede (nada de resposta de outra pessoa/sessão em cache)
    { matcher: ({ url, sameOrigin }) => (sameOrigin && url.pathname.startsWith("/api/")) || url.hostname.endsWith(".supabase.co"), handler: new NetworkOnly() },
    ...defaultCache,
  ],
  fallbacks: { entries: [{ url: "/offline", matcher: ({ request }) => request.destination === "document" }] },
});
serwist.addEventListeners();

interface Payload {
  v?: number;
  title?: string;
  body?: string;
  url?: string;
  image?: string;
  tag?: string;
  nid?: string;
  kind?: string;
  urgent?: boolean;
  actions?: { action: string; title: string }[];
}

self.addEventListener("push", (event) => {
  let p: Payload = {};
  try {
    p = event.data ? (event.data.json() as Payload) : {};
  } catch {
    p = { title: "Achados", body: event.data?.text() ?? "" };
  }
  const opts: NotificationOptions & { image?: string; actions?: { action: string; title: string }[]; renotify?: boolean } = {
    body: p.body ?? "",
    tag: p.tag,
    renotify: !!p.urgent,
    requireInteraction: !!p.urgent,
    icon: "/icons/icon-192.png",
    badge: "/icons/notification-badge-96.png",
    data: { url: p.url ?? "/achados", nid: p.nid, kind: p.kind },
  };
  if (p.image) opts.image = p.image;
  if (Array.isArray(p.actions)) opts.actions = p.actions.slice(0, 2).filter((a) => a.action === "up" || a.action === "down");
  event.waitUntil(self.registration.showNotification(p.title ?? "Achados", opts));
});

/** Só caminhos internos: um payload nunca leva a um site externo. */
function internal(url: string): string {
  try {
    const u = new URL(url, self.location.origin);
    return u.origin === self.location.origin ? u.pathname + u.search : "/achados";
  } catch {
    return "/achados";
  }
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = (event.notification.data ?? {}) as { url?: string };
  let target = internal(data.url ?? "/achados");
  // 👍/👎: o worker não tem a sessão; o detalhe aplica o feedback (?fb=) e marca como lido (?n=)
  if (event.action === "up" || event.action === "down") target += `${target.includes("?") ? "&" : "?"}fb=${event.action === "up" ? "like" : "dislike"}`;
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      // foca uma janela existente do app e navega nela; senão abre uma nova
      const win = wins.find((w) => new URL(w.url).origin === self.location.origin) as WindowClient | undefined;
      if (win) {
        await win.focus();
        await win.navigate(target).catch(() => self.clients.openWindow(target));
        return;
      }
      await self.clients.openWindow(target);
    })(),
  );
});
