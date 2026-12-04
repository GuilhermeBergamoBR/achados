/**
 * Cliente Supabase do navegador (inc. 7). Fluxo "implicit": o link mágico entra em qualquer navegador,
 * mesmo diferente do que pediu (no iPhone, o app instalado e o Safari não compartilham sessão).
 * Só a chave publicável vai ao cliente; a RLS protege os dados.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@achados/shared/db-types";

export type Supa = SupabaseClient<Database>;

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const AUTH_STORAGE_KEY = "achados-auth";

/** "supabase" em produção; "mock" (padrão) em desenvolvimento, CI e prévias. */
export function dataSource(): "mock" | "supabase" {
  return process.env.NEXT_PUBLIC_DATA_SOURCE === "supabase" && SUPABASE_URL && SUPABASE_KEY ? "supabase" : "mock";
}

let client: Supa | null = null;
export function getSupabase(): Supa {
  if (!client) {
    client = createClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
      auth: { flowType: "implicit", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: AUTH_STORAGE_KEY },
    });
  }
  return client;
}
