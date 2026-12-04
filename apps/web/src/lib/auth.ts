/**
 * Autenticação sem senha (screens §1, flows §3). Link mágico do Supabase + "passagem de sessão":
 * no iPhone o app instalado e o Safari não compartilham sessão; quem abriu o link no navegador
 * recebe um código de 8 caracteres para digitar no app.
 */
import { clearPrivateData } from "@/lib/private-data";
import { dataSource, getSupabase } from "@/lib/supabase/client";
import { HINT_MESSAGES } from "@/services/supabase/mappers";
import { OfflineError, ServiceError } from "@/services/types";

/** Só caminhos internos (evita redirecionamento aberto). */
export function safeNext(next: string | null | undefined, fallback = "/achados"): string {
  if (!next) return fallback;
  try {
    const u = new URL(next, "https://app.local");
    // aceita caminho relativo ou URL do próprio app (o e-mail devolve a URL inteira)
    const sameOrigin = u.origin === "https://app.local" || (typeof location !== "undefined" && u.origin === location.origin);
    if (!sameOrigin || !u.pathname.startsWith("/") || u.pathname.startsWith("//")) return fallback;
    if (u.pathname.startsWith("/entrar") || u.pathname.startsWith("/auth/confirmar")) return fallback;
    return u.pathname + u.search;
  } catch {
    return fallback;
  }
}

function rethrow(e: { message?: string; hint?: string | null; status?: number } | null, fallback: string): never {
  if (typeof navigator !== "undefined" && !navigator.onLine) throw new OfflineError();
  if (e?.hint && HINT_MESSAGES[e.hint]) throw new ServiceError(HINT_MESSAGES[e.hint]!, e.hint);
  if (e?.status === 429 || /rate limit|security purposes/i.test(e?.message ?? "")) throw new ServiceError("Muitos pedidos seguidos. Aguarde um pouco e tente de novo.", "RATE_LIMITED");
  throw new ServiceError(fallback, "AUTH");
}

export async function hasSession(): Promise<boolean> {
  if (dataSource() !== "supabase") return true;
  const { data } = await getSupabase().auth.getSession();
  return !!data.session;
}

/** Envia o link de acesso. Sem enumeração de contas: a resposta é a mesma para qualquer e-mail. */
export async function sendLoginLink(email: string, next: string): Promise<void> {
  const redirect = `${location.origin}/auth/confirmar?next=${encodeURIComponent(safeNext(next))}`;
  const { error } = await getSupabase().auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: true, emailRedirectTo: redirect } });
  if (error) rethrow(error, "Não conseguimos enviar o link. Tente novamente.");
}

/** Navegador já logado → código para o app instalado (válido por 10 min, uso único). */
export async function createTransferCode(): Promise<string> {
  const { data, error } = await getSupabase().rpc("create_login_transfer");
  if (error) rethrow(error, "Não conseguimos gerar o código.");
  const c = String(data);
  return `${c.slice(0, 4)}-${c.slice(4)}`;
}

/** App instalado: troca o código pelo acesso (a rota do servidor devolve um token de uso único). */
export async function redeemTransferCode(code: string): Promise<void> {
  let res: Response;
  try {
    res = await fetch("/api/auth/passagem", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
  } catch {
    throw new OfflineError();
  }
  const json = (await res.json().catch(() => ({}))) as { token_hash?: string; error?: string };
  if (!res.ok || !json.token_hash) throw new ServiceError(json.error ?? "Código inválido ou expirado.", "INVALID_CODE");
  const { error } = await getSupabase().auth.verifyOtp({ token_hash: json.token_hash, type: "magiclink" });
  if (error) rethrow(error, "Código inválido ou expirado.");
}

/** Primeiro acesso: entra na casa com o código de acesso (ou e-mail autorizado). */
export async function bootstrapHousehold(code: string, name: string): Promise<void> {
  const { error } = await getSupabase().rpc("bootstrap_household", { p_code: code.trim() || undefined, p_name: name.trim() || undefined });
  if (error) rethrow(error, "Não conseguimos entrar na casa.");
}

export interface InviteInfo {
  valid: boolean;
  householdName?: string;
  inviterName?: string | null;
  emailMatches?: boolean;
  alreadyMember?: boolean;
}
export async function getInvite(code: string): Promise<InviteInfo> {
  const { data, error } = await getSupabase().rpc("get_invite", { p_code: code });
  if (error) rethrow(error, "Não conseguimos abrir o convite.");
  const d = data as { valid: boolean; household_name?: string; inviter_name?: string | null; email_matches?: boolean; already_member?: boolean };
  return { valid: d.valid, householdName: d.household_name, inviterName: d.inviter_name, emailMatches: d.email_matches, alreadyMember: d.already_member };
}
export async function acceptInvite(code: string): Promise<void> {
  const { error } = await getSupabase().rpc("accept_invite", { p_code: code });
  if (error) rethrow(error, "Não conseguimos aceitar o convite.");
}

/** Sair: desliga os avisos deste aparelho, encerra a sessão e apaga os dados locais da casa. */
export async function signOut(): Promise<void> {
  if (dataSource() === "supabase") {
    const sb = getSupabase();
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      const { data } = await sb.auth.getSession();
      if (sub && data.session) {
        await fetch("/api/push/inscricao", { method: "DELETE", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
    } catch {
      /* sem rede: a inscrição expira sozinha no servidor quando falhar */
    }
    await sb.auth.signOut({ scope: "local" }).catch(() => undefined);
  }
  clearPrivateData();
}
