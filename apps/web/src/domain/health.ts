/** Saúde do sistema (screens §14): textos e regras de cotas. Desconhecido nunca vira "saudável". */
import type { Device, HealthOverview, QuotaItem, SourceHealth } from "./types";

export const SOURCE_HEALTH_LABEL: Record<SourceHealth, string> = {
  healthy: "Operacional",
  delayed: "Com atraso",
  failing: "Falha temporária",
  quota_exceeded: "Limite atingido",
  unknown: "Não informado",
};

export const OVERALL_COPY: Record<HealthOverview["overall"], { title: string; description: string }> = {
  healthy: { title: "Tudo funcionando", description: "As fontes estão sendo verificadas normalmente." },
  degraded: { title: "Algumas fontes precisam de atenção", description: "Continuamos procurando nas demais lojas." },
  failing: { title: "Buscas temporariamente interrompidas", description: "Não conseguimos verificar as fontes agora." },
};

export type QuotaTone = "primary" | "warning" | "danger" | "unknown";
/** 0–79% primária · 80–99% atenção · esgotado perigo · sem limite conhecido: neutro. */
export function quotaTone(q: Pick<QuotaItem, "used" | "limit">): QuotaTone {
  if (q.limit === null || q.limit <= 0) return "unknown";
  const pct = (q.used / q.limit) * 100;
  return pct >= 100 ? "danger" : pct >= 80 ? "warning" : "primary";
}

const usd = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "USD", minimumFractionDigits: 2 });
const num = new Intl.NumberFormat("pt-BR");
export function formatQuotaValue(v: number, unit: string): string {
  return unit === "US$" ? usd.format(v) : `${num.format(v)}${unit ? ` ${unit}` : ""}`;
}

/** "320 de 500 consultas neste mês" / "Limite não informado pela fonte." */
export function quotaText(q: QuotaItem): string {
  if (q.limit === null) return `${formatQuotaValue(q.used, q.unit)} usados neste mês`;
  if (q.unit === "US$") return `${formatQuotaValue(q.used, q.unit)} de ${formatQuotaValue(q.limit, q.unit)} neste mês`;
  return `${num.format(q.used)} de ${formatQuotaValue(q.limit, q.unit)} neste mês`;
}

export const DEVICE_STATUS: Record<Device["subscriptionStatus"], { label: string; tone: "success" | "warning" | "danger" | "neutral" }> = {
  connected: { label: "Conectado", tone: "success" },
  permission_denied: { label: "Permissão negada", tone: "danger" },
  expired: { label: "Inscrição expirada", tone: "warning" },
  disconnected: { label: "Desconectado", tone: "neutral" },
  unverified: { label: "Não verificado", tone: "neutral" },
};
