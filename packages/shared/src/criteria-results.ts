/**
 * Resultado por critério (contrato v2, B6): esperado × observado e 5 estados.
 * Puro e determinístico: usa só o que checkCommonCriteria avaliou e os dados da oferta.
 */
import { criteriaJsonSchema, type CriteriaKind } from "./criteria/index.ts";
import { formatBRL } from "./normalize.ts";
import type { EvalOffer } from "./score.ts";

export type CriterionResult = "passed" | "failed" | "unknown" | "unsupported" | "not_applicable";
export interface CriterionResultItem {
  key: string;
  label: string;
  expected: string;
  observed: string | null;
  result: CriterionResult;
  required: boolean;
}

interface PropMeta {
  label?: string;
  unit?: string;
  widget?: string;
  type?: string | string[];
}

const labelsCache = new Map<string, Record<string, PropMeta>>();
function props(kind: CriteriaKind): Record<string, PropMeta> {
  let p = labelsCache.get(kind);
  if (!p) {
    p = (criteriaJsonSchema(kind) as { properties: Record<string, PropMeta> }).properties;
    labelsCache.set(kind, p);
  }
  return p;
}

const fmtNum = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const isEmpty = (v: unknown) => v === undefined || v === null || v === false || v === "" || v === "any" || (Array.isArray(v) && v.length === 0);

function formatExpected(v: unknown, meta: PropMeta): string {
  if (v === true) return "Sim";
  if (Array.isArray(v)) return v.join(", ");
  if (typeof v === "number") {
    if (meta.unit === "R$" || meta.widget === "money") return formatBRL(v);
    if (meta.unit === "%" || meta.widget === "percent") return `${fmtNum(v)}%`;
    return meta.unit && meta.unit !== "R$" ? `${fmtNum(v)} ${meta.unit}` : fmtNum(v);
  }
  return String(v);
}

function observedValue(key: string, offer: EvalOffer, total: number, realDiscountPct: number | null): string | null {
  switch (key) {
    case "preferred_brands":
    case "avoid_brands":
      return offer.brand ?? null;
    case "max_total_price":
    case "max_price_per_person":
    case "max_order_total":
      return formatBRL(total);
    case "min_real_discount_pct":
      return realDiscountPct == null ? null : `${fmtNum(realDiscountPct)}% abaixo`;
    case "free_shipping":
      return offer.shipping_cost == null ? null : offer.shipping_cost === 0 ? "Grátis" : formatBRL(offer.shipping_cost);
    case "max_delivery_days":
      return offer.delivery_days == null ? null : `${offer.delivery_days} dias`;
    case "store_pickup_marilia":
      return offer.local_store || offer.store_pickup ? "Retirada em Marília" : offer.store_pickup === false ? "Sem retirada" : null;
    case "min_rating":
      return offer.rating == null ? null : `${fmtNum(offer.rating)} de 5`;
    case "min_reviews":
      return offer.review_count == null ? null : `${offer.review_count} avaliações`;
    case "official_store_only":
      return offer.seller_official ? "Loja oficial" : offer.local_store ? "Loja física" : offer.seller_official === false ? "Outro vendedor" : null;
    case "require_coupon":
      return offer.coupon_code ? `Cupom ${offer.coupon_code}` : "Sem cupom";
    case "require_cashback":
      return (offer.cashback_pct ?? 0) > 0 ? `${fmtNum(offer.cashback_pct!)}% de cashback` : "Sem cashback";
    case "min_interest_free_installments":
      return offer.installments == null ? null : `${offer.installments}x${offer.installments_interest_free === false ? " com juros" : " sem juros"}`;
    default:
      return null;
  }
}

/**
 * checks: saída de checkCommonCriteria (met/failed/unknown). Critério definido no monitoramento mas que o
 * motor ainda não avalia vira "unsupported" (nunca aparece como cumprido).
 */
export function buildCriteriaResults(a: {
  kind: CriteriaKind;
  criteria: Record<string, unknown>;
  checks: Record<string, "met" | "failed" | "unknown">;
  offer: EvalOffer;
  total: number;
  realDiscountPct: number | null;
}): CriterionResultItem[] {
  const meta = props(a.kind);
  const required = new Set(Array.isArray(a.criteria.required) ? (a.criteria.required as string[]) : []);
  const out: CriterionResultItem[] = [];
  for (const [key, value] of Object.entries(a.criteria)) {
    if (key === "required" || isEmpty(value)) continue;
    const m = meta[key] ?? {};
    const check = a.checks[key];
    out.push({
      key,
      label: m.label ?? key,
      expected: formatExpected(value, m),
      observed: check ? observedValue(key, a.offer, a.total, a.realDiscountPct) : null,
      result: check === "met" ? "passed" : check === "failed" ? "failed" : check === "unknown" ? "unknown" : "unsupported",
      required: required.has(key),
    });
  }
  // obrigatórios primeiro, na ordem em que foram definidos
  return out.sort((x, y) => Number(y.required) - Number(x.required));
}
