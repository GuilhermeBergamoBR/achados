import { sendNotification, setVapidDetails } from "web-push";
import { asUser, json, rateLimited } from "@/lib/server/supabase";

/**
 * Envio de teste para UM aparelho da própria pessoa (screens §13). Mesmo payload do motor (CONTRACT §7).
 * Não conta no limite diário. Assinatura VAPID no servidor; a chave privada nunca vai ao cliente.
 */
export async function POST(req: Request) {
  const me = await asUser(req);
  if (!me) return json({ error: "Sua sessão expirou." }, 401);
  if (rateLimited(`test:${me.user.id}`, 3, 60_000)) return json({ error: "Aguarde um pouco antes de enviar outro teste." }, 429);
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return json({ error: "Notificações" }, 501);
  const b = (await req.json().catch(() => ({}))) as { deviceId?: unknown };
  if (typeof b.deviceId !== "string") return json({ error: "Informe o aparelho." }, 400);

  const { data: sub } = await me.client.from("push_subscriptions").select("id, endpoint, p256dh, auth, disabled_at").eq("id", b.deviceId).maybeSingle();
  if (!sub || sub.disabled_at) return json({ error: "Este aparelho não está conectado." }, 404);

  setVapidDetails(process.env.VAPID_SUBJECT ?? "https://achados-rho.vercel.app", pub, priv);
  const payload = { v: 1, kind: "test", title: "Teste do Achados", body: "Tudo certo! Os avisos chegam neste aparelho.", url: "/ajustes/notificacoes", tag: "achados-teste" };
  try {
    await sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload), { TTL: 600, urgency: "high" });
    await me.client.from("push_subscriptions").update({ last_ok_at: new Date().toISOString(), failure_count: 0, last_error: null }).eq("id", sub.id);
    return json({ ok: true });
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode ?? 0;
    const gone = status === 404 || status === 410;
    await me.client
      .from("push_subscriptions")
      .update({ last_error: gone ? "inscrição expirada" : `falha ${status || "de rede"}`, last_error_at: new Date().toISOString(), ...(gone ? { disabled_at: new Date().toISOString() } : {}) })
      .eq("id", sub.id);
    return json({ error: gone ? "Este aparelho foi desconectado. Ative as notificações de novo." : "Não conseguimos enviar o teste agora." }, gone ? 410 : 502);
  }
}
