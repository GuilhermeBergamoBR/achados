/** Regras puras de monitoramentos: status derivado, textos de frequência e resumo de critérios. */
import { formatCents } from "@/lib/money";
import type { Monitor, MonitorFrequency, MonitorStatus, SourceHealth, Store } from "./types";

/**
 * Status (contrato v2, B12): pausado vem do monitor; senão deriva da saúde das fontes escolhidas.
 * Todas falhando → error; alguma falhando/indisponível → degraded.
 */
export function deriveMonitorStatus(paused: boolean, sources: Pick<Store, "health" | "supportStatus" | "name">[]): { status: MonitorStatus; reason: string | null } {
  if (paused) return { status: "paused", reason: null };
  const bad = (h: SourceHealth, s: Store["supportStatus"]) => h === "failing" || h === "quota_exceeded" || s === "unavailable";
  const failing = sources.filter((s) => bad(s.health, s.supportStatus));
  if (sources.length > 0 && failing.length === sources.length) return { status: "error", reason: "Nenhuma das fontes está funcionando agora." };
  if (failing.length === 1) return { status: "degraded", reason: "Uma fonte está indisponível." };
  if (failing.length > 1) return { status: "degraded", reason: `${failing.length} fontes estão indisponíveis.` };
  return { status: "active", reason: null };
}

export const STATUS_LABEL: Record<MonitorStatus, string> = {
  active: "Ativo",
  paused: "Pausado",
  degraded: "Com atenção",
  error: "Com erro",
};

export function frequencyLabel(f: MonitorFrequency): string {
  switch (f.mode) {
    case "instant":
      return "Assim que encontrar";
    case "interval":
      return `Resumo a cada ${f.intervalHours ?? 4}h`;
    case "daily":
      return `Resumo diário · ${(f.dailyTime ?? "18:00").replace(":00", "h").replace(":", "h")}`;
    case "urgent_only":
      return "Só urgentes";
  }
}

/** "Até R$ 350 · Economia ≥ 20%" a partir dos critérios configurados (só os relevantes para a lista). */
export function criteriaSummary(m: Pick<Monitor, "criteria" | "schema">): string {
  const c = m.criteria;
  const parts: string[] = [];
  const money = (v: unknown) => formatCents(Math.round(Number(v) * 100)).replace(",00", "");
  if (m.schema === "flight" || m.schema === "package") {
    if (c.max_price_per_person) parts.push(`Até ${money(c.max_price_per_person)} por pessoa`);
    else if (c.budget_total) parts.push(`Até ${money(c.budget_total)} no total`);
  } else if (m.schema === "hotel") {
    if (c.max_price_per_night) parts.push(`Diária até ${money(c.max_price_per_night)}`);
  } else if (c.max_total_price) parts.push(`Até ${money(c.max_total_price)}`);
  if (c.min_real_discount_pct) parts.push(`Economia ≥ ${c.min_real_discount_pct}%`);
  if (c.free_shipping || c.free_delivery) parts.push(m.schema === "delivery" ? "Entrega grátis" : "Frete grátis");
  if (m.schema === "delivery" && c.max_order_total) parts.push(`Até ${money(c.max_order_total)}`);
  return parts.join(" · ") || "Sem critérios de preço";
}

/** "Havan, Amazon e mais 1" */
export function storesSummary(names: string[]): string {
  if (names.length <= 2) return names.join(" e ");
  return `${names.slice(0, 2).join(", ")} e mais ${names.length - 2}`;
}
