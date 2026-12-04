import { admin, json, rateLimited } from "@/lib/server/supabase";

/**
 * Passagem de sessão (iPhone: Safari → app instalado). O código foi gerado por quem já está logado no
 * navegador (create_login_transfer, 10 min, uso único). Aqui o servidor troca o código por um token de
 * acesso de uso único para o MESMO usuário; o app conclui com verifyOtp. Nenhum dado pessoal volta na resposta.
 */
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
  if (rateLimited(`transfer:${ip}`, 10, 10 * 60_000)) return json({ error: "Muitas tentativas. Aguarde alguns minutos." }, 429);
  const body = (await req.json().catch(() => ({}))) as { code?: unknown };
  const code = typeof body.code === "string" ? body.code.replace(/[^A-Za-z0-9]/g, "").toUpperCase() : "";
  if (code.length !== 8) return json({ error: "Código inválido ou expirado." }, 400);
  const db = admin();
  if (!db) return json({ error: "Login indisponível no momento." }, 501);

  const { data: userId, error } = await db.rpc("consume_login_transfer", { p_code: code });
  if (error || !userId) return json({ error: "Código inválido ou expirado." }, 400);
  const { data: u } = await db.auth.admin.getUserById(userId as string);
  const email = u.user?.email;
  if (!email) return json({ error: "Código inválido ou expirado." }, 400);
  const { data: link, error: linkErr } = await db.auth.admin.generateLink({ type: "magiclink", email });
  if (linkErr || !link.properties?.hashed_token) return json({ error: "Não conseguimos concluir o acesso." }, 500);
  return json({ token_hash: link.properties.hashed_token });
}
