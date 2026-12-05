/**
 * Lógica pura do service worker (testável fora dele): opções da notificação e destino do toque.
 * O `sw.ts` só liga estes cálculos aos eventos.
 */
export interface PushPayload {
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

export type NotificationOpts = NotificationOptions & { image?: string; actions?: { action: string; title: string }[]; renotify?: boolean };

export function parsePayload(json: () => unknown, text: () => string): PushPayload {
  try {
    const p = json();
    return p && typeof p === "object" ? (p as PushPayload) : {};
  } catch {
    return { title: "Achados", body: text() };
  }
}

export function notificationFor(p: PushPayload): { title: string; options: NotificationOpts } {
  const options: NotificationOpts = {
    body: p.body ?? "",
    tag: p.tag,
    renotify: !!p.urgent && !!p.tag, // renotify sem tag é erro no Chrome
    requireInteraction: !!p.urgent,
    icon: "/icons/icon-192.png",
    badge: "/icons/notification-badge-96.png",
    data: { url: p.url ?? "/achados", nid: p.nid, kind: p.kind },
  };
  if (p.image) options.image = p.image;
  if (Array.isArray(p.actions)) {
    const ok = p.actions.filter((a) => a.action === "up" || a.action === "down").slice(0, 2);
    if (ok.length) options.actions = ok;
  }
  return { title: p.title || "Achados", options };
}

/** Só caminhos internos: um payload nunca leva a um site externo. */
export function internalPath(url: string | undefined, origin: string): string {
  try {
    const u = new URL(url ?? "/achados", origin);
    return u.origin === origin ? u.pathname + u.search : "/achados";
  } catch {
    return "/achados";
  }
}

/** Destino do toque: o achado certo; 👍/👎 viram ?fb= (o detalhe aplica, pois o worker não tem sessão). */
export function clickTarget(url: string | undefined, action: string, origin: string): string {
  const target = internalPath(url, origin);
  if (action !== "up" && action !== "down") return target;
  return `${target}${target.includes("?") ? "&" : "?"}fb=${action === "up" ? "like" : "dislike"}`;
}
