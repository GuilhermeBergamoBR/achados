/** Web Push (VAPID) direto do worker. Remove inscrições 404/410 e marca dispositivos com falha. */
import * as webpush from "web-push";
import { WebPushError } from "web-push";
import { PushPayload, PUSH_PAYLOAD_MAX_BYTES } from "@achados/shared";
import { env } from "../env.ts";
import { db, must } from "../db.ts";
import { log, errMsg } from "../log.ts";

let configured = false;
export function pushConfigured(): boolean {
  const e = env();
  if (!e.VAPID_PUBLIC_KEY || !e.VAPID_PRIVATE_KEY) return false;
  if (!configured) {
    webpush.setVapidDetails(e.VAPID_SUBJECT, e.VAPID_PUBLIC_KEY, e.VAPID_PRIVATE_KEY);
    configured = true;
  }
  return true;
}

export interface SubscriptionRow {
  id: string;
  profile_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  platform: string;
  failure_count: number;
  disabled_at: string | null;
}

export interface Delivery {
  subscription_id: string;
  status: "ok" | "gone" | "error";
  code?: number;
  at: string;
}

const DISABLE_AFTER_FAILURES = 20;

/** Tópico Web Push: até 32 chars url-safe; substitui notificação pendente com o mesmo tópico no servidor. */
const topicOf = (tag: string) => tag.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || undefined;

export function encodePayload(p: PushPayload): string {
  const parsed = PushPayload.parse(p);
  let s = JSON.stringify(parsed);
  if (Buffer.byteLength(s) > PUSH_PAYLOAD_MAX_BYTES) {
    const { image: _image, actions: _actions, ...lean } = parsed;
    s = JSON.stringify({ ...lean, body: lean.body.slice(0, 120) });
  }
  return s;
}

export async function sendToProfile(profileId: string, payload: PushPayload): Promise<Delivery[]> {
  if (!pushConfigured()) throw new Error("VAPID não configurado");
  const subs = must(
    await db().from("push_subscriptions").select("*").eq("profile_id", profileId).is("disabled_at", null),
    "push_subscriptions",
  ) as SubscriptionRow[];
  const body = encodePayload(payload);
  const out: Delivery[] = [];
  for (const s of subs) {
    const at = new Date().toISOString();
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, {
        TTL: payload.urgent ? 6 * 3600 : 24 * 3600,
        urgency: payload.urgent ? "high" : "normal",
        topic: topicOf(payload.tag),
        timeout: 15_000,
      });
      out.push({ subscription_id: s.id, status: "ok", at });
      await db().from("push_subscriptions").update({ last_ok_at: at, failure_count: 0, last_error: null }).eq("id", s.id);
    } catch (e) {
      const code = e instanceof WebPushError ? e.statusCode : undefined;
      if (code === 404 || code === 410) {
        out.push({ subscription_id: s.id, status: "gone", code, at });
        await db().from("push_subscriptions").delete().eq("id", s.id);
        log("info", "push: inscrição removida (expirada)", { subscription: s.id, code });
      } else {
        out.push({ subscription_id: s.id, status: "error", code, at });
        const failures = s.failure_count + 1;
        await db()
          .from("push_subscriptions")
          .update({
            last_error_at: at,
            last_error: `${code ?? ""} ${errMsg(e)}`.trim().slice(0, 300),
            failure_count: failures,
            ...(failures >= DISABLE_AFTER_FAILURES ? { disabled_at: at } : {}),
          })
          .eq("id", s.id);
        log("warn", "push: falha", { subscription: s.id, code, error: errMsg(e) });
      }
    }
  }
  return out;
}
