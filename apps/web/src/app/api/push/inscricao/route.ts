import { asUser, json } from "@/lib/server/supabase";

/** Inscrição Web Push deste aparelho (CONTRACT §6 register_push_subscription). Age como a pessoa (RLS). */
export async function POST(req: Request) {
  const me = await asUser(req);
  if (!me) return json({ error: "Sua sessão expirou." }, 401);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" && v.length > 0 && v.length <= max ? v : null);
  const endpoint = str(b.endpoint, 1000);
  const p256dh = str(b.p256dh, 200);
  const auth = str(b.auth, 100);
  const platform = ["ios", "android", "desktop", "other"].includes(String(b.platform)) ? String(b.platform) : "unknown";
  if (!endpoint || !p256dh || !auth || !endpoint.startsWith("https://")) return json({ error: "Inscrição inválida." }, 400);
  const { data, error } = await me.client.rpc("register_push_subscription", {
    p_endpoint: endpoint,
    p_p256dh: p256dh,
    p_auth: auth,
    p_platform: platform,
    p_user_agent: (req.headers.get("user-agent") ?? "").slice(0, 300),
  });
  if (error) return json({ error: "Não conseguimos conectar este aparelho." }, 500);
  return json({ id: data });
}

/** Remover aparelho (por id) ou desligar este aparelho ao sair (por endpoint). Só os próprios (RLS push_own). */
export async function DELETE(req: Request) {
  const me = await asUser(req);
  if (!me) return json({ error: "Sua sessão expirou." }, 401);
  const b = (await req.json().catch(() => ({}))) as { id?: unknown; endpoint?: unknown };
  let q = me.client.from("push_subscriptions").delete();
  if (typeof b.id === "string") q = q.eq("id", b.id);
  else if (typeof b.endpoint === "string") q = q.eq("endpoint", b.endpoint);
  else return json({ error: "Informe o aparelho." }, 400);
  const { error } = await q;
  if (error) return json({ error: "Não conseguimos remover o aparelho." }, 500);
  return json({ ok: true });
}
