/**
 * Execução síncrona de atores da Apify com teto: verifica o limite do mês antes (app_config.limits.apify_usd_month),
 * limita itens/custo por execução e soma o uso estimado em quota_usage.
 */
import { env } from "../env.ts";
import { getLimits } from "../db.ts";
import { fetchRaw } from "../http.ts";
import { addUsage, assertBudget } from "../quota.ts";

export interface ActorRun {
  /** "usuario~ator" */
  actor: string;
  input: Record<string, unknown>;
  maxItems: number;
  /** custo estimado por item do dataset (tabela do ator, plano Free) */
  usdPerItem: number;
  /** custo fixo estimado por execução (eventos de início) */
  usdPerRun?: number;
  /** teto de cobrança pedido à Apify (alguns atores exigem ≥ US$ 0,10) */
  maxChargeUsd?: number;
  timeoutSecs?: number;
}

export async function runActor<T = Record<string, unknown>>(r: ActorRun): Promise<T[]> {
  const token = env().APIFY_TOKEN;
  if (!token) throw new Error("APIFY_TOKEN não configurado");
  const worst = r.maxItems * r.usdPerItem + (r.usdPerRun ?? 0);
  await assertBudget("apify", (await getLimits()).apify_usd_month, null, worst);
  const qs = new URLSearchParams({ timeout: String(r.timeoutSecs ?? 240), maxItems: String(r.maxItems) });
  if (r.maxChargeUsd) qs.set("maxTotalChargeUsd", String(r.maxChargeUsd));
  const res = await fetchRaw(`https://api.apify.com/v2/acts/${r.actor}/run-sync-get-dataset-items?${qs}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(r.input),
    timeoutMs: ((r.timeoutSecs ?? 240) + 30) * 1000,
    retries: 1,
    minIntervalMs: 0,
  });
  const items = (await res.json()) as unknown;
  if (!Array.isArray(items)) {
    const msg = (items as { error?: { message?: string } })?.error?.message ?? "resposta inesperada";
    throw new Error(`Apify (${r.actor}): ${msg}`);
  }
  const billed = Math.min(items.length, r.maxItems);
  await addUsage("apify", { units: billed, cost_usd: billed * r.usdPerItem + (r.usdPerRun ?? 0) });
  return items as T[];
}
