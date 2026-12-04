import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@achados/shared/db-types";

/**
 * Clientes Supabase das rotas do servidor.
 * - asUser: age COMO a pessoa (token dela), então a RLS continua valendo.
 * - admin: chave secreta, só para o que exige privilégio (passagem de sessão, registro de custo da IA).
 */
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const PUBLISHABLE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const SECRET = process.env.SUPABASE_SECRET_KEY ?? "";

export function bearer(req: Request): string | null {
  const h = req.headers.get("authorization") ?? "";
  return h.startsWith("Bearer ") ? h.slice(7) : null;
}

/** Valida o token e devolve um cliente que age como a pessoa. null = não autenticado. */
export async function asUser(req: Request) {
  const token = bearer(req);
  if (!token || !URL || !PUBLISHABLE) return null;
  const client = createClient<Database>(URL, PUBLISHABLE, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return null;
  return { client, user: data.user };
}

export function admin() {
  if (!URL || !SECRET) return null;
  return createClient<Database>(URL, SECRET, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Limite simples por chave na instância (a Fluid Compute reaproveita instâncias). Não substitui o limite do banco. */
const hits = new Map<string, number[]>();
export function rateLimited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) hits.clear();
  return list.length > max;
}
