import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env.ts";

let client: SupabaseClient | null = null;

/** Cliente com a service role (ignora RLS). Só existe no worker. */
export function db(): SupabaseClient {
  if (!client) {
    const e = env();
    client = createClient(e.SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { "x-client-info": "achados-worker" } },
    });
  }
  return client;
}

/** Lança erro do PostgREST com contexto. */
export function must<T>(r: { data: T; error: { message: string; code?: string } | null }, what: string): T {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data;
}

// ---------------------------------------------------------------- linhas usadas pelo worker
export interface WatchRow {
  id: string;
  household_id: string;
  owner_profile_id: string | null;
  recipient_profile_ids: string[];
  title: string;
  category_id: string | null;
  subcategory_id: string | null;
  query_text: string | null;
  keywords: string[];
  brands_include: string[];
  brands_exclude: string[];
  terms_exclude: string[];
  product_url: string | null;
  ean: string | null;
  site_ids: string[];
  criteria: Record<string, unknown>;
  cadence_minutes: number;
  sensitivity: "conservative" | "balanced" | "aggressive";
  priority: number;
  threshold_adjust: number;
  active: boolean;
  paused_until: string | null;
  cooldown_minutes: number;
  baseline_until: string | null;
  last_checked_at: string | null;
  next_due_at: string;
  frequency: "instant" | "interval" | "daily" | "urgent_only";
  interval_hours: number | null;
  daily_time: string | null;
  daily_limit: number | null;
  archived_at: string | null;
  /** slugs da categoria e da subcategoria (preenchido pelo loader) */
  category_slugs: string[];
  criteria_kind: string;
}

export interface SourceHealthRow {
  source: string;
  status: "ok" | "degraded" | "down" | "unknown";
  essential: boolean;
  cadence_minutes: number;
  next_due_at: string;
  consecutive_failures: number;
  last_ok_at: string | null;
  last_error_at: string | null;
  last_error: string | null;
  alerted_at: string | null;
  recovered_at: string | null;
}

export interface ProfileRow {
  id: string;
  household_id: string;
  name: string;
  role: "admin" | "member";
}

export interface Limits {
  anthropic_usd_month: number;
  apify_usd_month: number;
  serpapi_searches_month: number;
  serpapi_reserved_for_confirmation_pct: number;
  actions_minutes_month: number;
  max_pushes_per_tick: number;
}

export async function getConfig<T>(key: string, fallback: T): Promise<T> {
  const r = await db().from("app_config").select("value").eq("key", key).maybeSingle();
  if (r.error) throw new Error(`app_config ${key}: ${r.error.message}`);
  return (r.data?.value as T) ?? fallback;
}

export async function setConfig(key: string, value: unknown): Promise<void> {
  must(await db().from("app_config").upsert({ key, value, updated_at: new Date().toISOString() }), `app_config ${key}`);
}

export const DEFAULT_LIMITS: Limits = {
  anthropic_usd_month: 3,
  apify_usd_month: 4.5,
  serpapi_searches_month: 250,
  serpapi_reserved_for_confirmation_pct: 20,
  actions_minutes_month: 6000,
  max_pushes_per_tick: 20,
};

export async function getLimits(): Promise<Limits> {
  return { ...DEFAULT_LIMITS, ...(await getConfig<Partial<Limits>>("limits", {})) };
}

/** Carrega monitoramentos ativos com o tipo de critério da categoria. */
export async function loadActiveWatches(now: Date): Promise<WatchRow[]> {
  const [w, c] = await Promise.all([
    db().from("watches").select("*").eq("active", true).is("archived_at", null),
    db().from("categories").select("id, slug, criteria_kind, parent_id"),
  ]);
  const watches = must(w, "watches") as Omit<WatchRow, "category_slugs" | "criteria_kind">[];
  const cats = must(c, "categories") as { id: string; slug: string; criteria_kind: string; parent_id: string | null }[];
  const byId = new Map(cats.map((x) => [x.id, x]));
  return watches
    .filter((x) => !x.paused_until || new Date(x.paused_until) <= now)
    .map((x) => {
      const cat = x.category_id ? byId.get(x.category_id) : undefined;
      const sub = x.subcategory_id ? byId.get(x.subcategory_id) : undefined;
      const parent = cat?.parent_id ? byId.get(cat.parent_id) : undefined;
      return {
        ...x,
        threshold_adjust: Number(x.threshold_adjust ?? 0),
        category_slugs: [parent?.slug, cat?.slug, sub?.slug].filter((s): s is string => !!s),
        criteria_kind: sub?.criteria_kind ?? cat?.criteria_kind ?? "common",
      };
    });
}
