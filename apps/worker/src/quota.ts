import { db, must } from "./db.ts";

export type Provider = "anthropic" | "apify" | "serpapi" | "github_actions" | "travelpayouts" | "mercadolivre";

export const monthKey = (d = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" }).format(d).slice(0, 7);

export interface Usage {
  units: number;
  cost_usd: number;
}

export async function getUsage(provider: Provider, d = new Date()): Promise<Usage> {
  const r = await db().from("quota_usage").select("units, cost_usd").eq("provider", provider).eq("period", monthKey(d)).maybeSingle();
  if (r.error) throw new Error(`quota_usage: ${r.error.message}`);
  return { units: Number(r.data?.units ?? 0), cost_usd: Number(r.data?.cost_usd ?? 0) };
}

/** Soma uso do mês (lê e grava; o worker roda com concurrency=1, então não há corrida). */
export async function addUsage(
  provider: Provider,
  delta: { units?: number; cost_usd?: number },
  limits?: { limit_units?: number | null; limit_usd?: number | null },
): Promise<Usage> {
  const cur = await getUsage(provider);
  const next = { units: cur.units + (delta.units ?? 0), cost_usd: cur.cost_usd + (delta.cost_usd ?? 0) };
  must(
    await db()
      .from("quota_usage")
      .upsert({
        provider,
        period: monthKey(),
        units: next.units,
        cost_usd: Math.round(next.cost_usd * 10_000) / 10_000,
        ...(limits?.limit_units !== undefined ? { limit_units: limits.limit_units } : {}),
        ...(limits?.limit_usd !== undefined ? { limit_usd: limits.limit_usd } : {}),
        updated_at: new Date().toISOString(),
      }),
    "quota_usage upsert",
  );
  return next;
}

export class BudgetExceeded extends Error {
  constructor(provider: Provider, detail: string) {
    super(`teto de uso atingido (${provider}): ${detail}`);
  }
}

export async function assertBudget(provider: Provider, maxUsd: number | null, maxUnits?: number | null, need = 0): Promise<void> {
  const u = await getUsage(provider);
  if (maxUsd != null && u.cost_usd + need > maxUsd) throw new BudgetExceeded(provider, `US$ ${u.cost_usd.toFixed(2)} de ${maxUsd}`);
  if (maxUnits != null && u.units + need > maxUnits) throw new BudgetExceeded(provider, `${u.units} de ${maxUnits}`);
}
