/**
 * Mantém a inscrição Web Push deste aparelho em dia (plano §6: "ressincronização a cada abertura").
 * Regras, para respeitar quem desconectou o aparelho (inclusive de outro celular):
 * - só age se ESTE aparelho já foi conectado por aqui (endpoint lembrado no localStorage);
 * - endpoint trocado (o navegador renovou a inscrição) → registra o novo e remove o antigo;
 * - inscrição sumiu (o sistema limpou) com permissão ainda concedida → inscreve de novo e registra;
 * - mesmo endpoint → nada (não reativa uma inscrição removida pela casa).
 */
import { detectPlatform } from "@/lib/platform";

export const PUSH_ENDPOINT_KEY = "achados-push-endpoint";

export function rememberEndpoint(endpoint: string | null, storage: Storage | undefined = globalThis.localStorage) {
  try {
    if (endpoint) storage?.setItem(PUSH_ENDPOINT_KEY, endpoint);
    else storage?.removeItem(PUSH_ENDPOINT_KEY);
  } catch {
    /* modo privado: sem ressincronização */
  }
}

export type SyncAction = "none" | "register" | "resubscribe";
export function syncAction(known: string | null, current: string | null, permission: NotificationPermission): SyncAction {
  if (!known || permission !== "granted") return "none";
  if (!current) return "resubscribe";
  return current === known ? "none" : "register";
}

export const b64url = (buf: ArrayBuffer | null) => (buf ? btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : "");
export function urlB64ToUint8(s: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function subscriptionBody(sub: PushSubscription) {
  return { endpoint: sub.endpoint, p256dh: b64url(sub.getKey("p256dh")), auth: b64url(sub.getKey("auth")), platform: detectPlatform(navigator.userAgent, navigator.maxTouchPoints) };
}

/** Roda ao abrir o app (com sessão). Nunca lança: falhas ficam para a próxima abertura. */
export async function resyncPush(accessToken: string, vapidPublicKey: string): Promise<SyncAction> {
  try {
    if (!vapidPublicKey || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "none";
    const known = localStorage.getItem(PUSH_ENDPOINT_KEY);
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return "none";
    let sub = await reg.pushManager.getSubscription();
    const action = syncAction(known, sub?.endpoint ?? null, Notification.permission);
    if (action === "none") return action;
    if (action === "resubscribe") sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8(vapidPublicKey) });
    const headers = { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` };
    const r = await fetch("/api/push/inscricao", { method: "POST", headers, body: JSON.stringify(subscriptionBody(sub!)) });
    if (!r.ok) return "none";
    if (known && known !== sub!.endpoint) await fetch("/api/push/inscricao", { method: "DELETE", headers, body: JSON.stringify({ endpoint: known }) }).catch(() => undefined);
    rememberEndpoint(sub!.endpoint);
    return action;
  } catch {
    return "none";
  }
}
