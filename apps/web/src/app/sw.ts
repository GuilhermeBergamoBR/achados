/// <reference lib="webworker" />
/**
 * Service worker do Achados (Serwist). Cache offline do app, Web Push e deep links (CONTRACT §7).
 * Dados da casa NÃO são cacheados aqui: o cache de dados é o do TanStack Query no próprio app.
 */
import { defaultCache } from "@serwist/turbopack/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NetworkOnly, Serwist } from "serwist";
import { clickTarget, notificationFor, parsePayload } from "../lib/sw-logic";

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

self.addEventListener("push", (event) => {
  const p = parsePayload(() => event.data?.json(), () => event.data?.text() ?? "");
  const { title, options } = notificationFor(p);
  event.waitUntil(self.registration.showNotification(title, options));
});

// O navegador renovou/expirou a inscrição: inscreve de novo com a mesma chave. O worker não tem a sessão,
// então o app registra o endpoint novo na próxima abertura (lib/push-sync.ts).
self.addEventListener("pushsubscriptionchange", (event) => {
  const e = event as Event & { oldSubscription?: PushSubscription | null; waitUntil(p: Promise<unknown>): void };
  const key = e.oldSubscription?.options.applicationServerKey;
  if (!key) return;
  e.waitUntil(self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }).catch(() => undefined));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = (event.notification.data ?? {}) as { url?: string };
  const target = clickTarget(data.url, event.action, self.location.origin);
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
