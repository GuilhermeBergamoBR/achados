/**
 * Avaliação determinística de uma oferta para um monitoramento.
 * O LLM nunca decide aqui; no máximo reescreve a justificativa depois.
 */
import { formatBRL, totalCost } from "./normalize.ts";
import type { Sensitivity } from "./schemas.ts";
import type { CriteriaKind } from "./criteria/index.ts";
import { buildCriteriaResults, type CriterionResultItem } from "./criteria-results.ts";
import { checkDeliveryCriteria, checkFlightCriteria, isFlightKind } from "./flight.ts";

export interface PricePoint {
  price: number;
  observed_at: string | Date;
  offer_id?: string;
  store?: string | null;
}

export interface PriceRefs {
  median30: number | null;
  samples30: number;
  min90: number | null;
  samples90: number;
  /** menor preço atual de outras lojas do mesmo produto (últimos 7 dias) */
  crossStoreMin: number | null;
  crossStoreCount: number;
  /** maior preço nos 15 dias antes da última mudança (detecção de "subiu antes da promoção") */
  max15dBefore: number | null;
}

const DAY = 86_400_000;

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/**
 * Calcula as referências a partir do histórico (do próprio anúncio + do grupo de produto).
 * O preço atual não entra nas referências (senão a oferta se compara consigo mesma).
 */
export function computeRefs(
  history: PricePoint[],
  now: Date,
  opts: { excludeSince?: Date; otherStores?: { price: number }[] } = {},
): PriceRefs {
  const t = (p: PricePoint) => new Date(p.observed_at).getTime();
  const cutoff = opts.excludeSince?.getTime() ?? Infinity;
  const past = history.filter((p) => t(p) < cutoff);
  const in30 = past.filter((p) => now.getTime() - t(p) <= 30 * DAY).map((p) => p.price);
  const in90 = past.filter((p) => now.getTime() - t(p) <= 90 * DAY).map((p) => p.price);
  const beforeChange = past.filter((p) => cutoff - t(p) <= 15 * DAY).map((p) => p.price);
  const others = (opts.otherStores ?? []).map((o) => o.price).filter((p) => p > 0);
  return {
    median30: median(in30),
    samples30: in30.length,
    min90: in90.length ? Math.min(...in90) : null,
    samples90: in90.length,
    crossStoreMin: others.length ? Math.min(...others) : null,
    crossStoreCount: others.length,
    max15dBefore: beforeChange.length ? Math.max(...beforeChange) : null,
  };
}

export interface EvalOffer {
  title: string;
  brand?: string | null;
  price: number;
  list_price?: number | null;
  shipping_cost?: number | null;
  coupon_code?: string | null;
  coupon_value?: number | null;
  cashback_pct?: number | null;
  installments?: number | null;
  installments_interest_free?: boolean | null;
  delivery_days?: number | null;
  store_pickup?: boolean | null;
  rating?: number | null;
  review_count?: number | null;
  seller_official?: boolean | null;
  seller_reputation?: number | null;
  condition?: string | null;
  store?: string | null;
  source?: string;
  attributes?: Record<string, unknown> | null;
  local_store?: boolean | null;
  flash?: boolean | null;
  expires_at?: string | null;
  community?: {
    temperature?: number | null;
    likes?: number | null;
    dislikes?: number | null;
    comments?: number | null;
    engagement?: number | null;
    price_up_reports?: number | null;
    expired_reports?: number | null;
  } | null;
}

export interface EvalInput {
  offer: EvalOffer;
  refs: PriceRefs;
  criteria: Record<string, unknown>;
  sensitivity: Sensitivity;
  /** ajuste do limiar (feedback), em pontos; positivo = mais exigente */
  thresholdAdjust?: number;
  /** 0..1, da checagem de consulta */
  relevance?: number;
  /** tipo de critério do monitoramento (para os rótulos do resultado por critério) */
  criteriaKind?: CriteriaKind;
  now: Date;
}

export interface EvalResult {
  score: number;
  threshold: number;
  passed: boolean;
  urgent: boolean;
  urgentReason: string | null;
  total_cost: number;
  met: string[];
  failed: string[];
  requiredFailed: string[];
  reason: string;
  flags: string[];
  breakdown: Record<string, number>;
  realDiscountPct: number | null;
  /** contrato v2 (B6): esperado × observado por critério */
  criteriaResults: CriterionResultItem[];
}

export const BASE_THRESHOLD: Record<Sensitivity, number> = {
  conservative: 72,
  balanced: 60,
  aggressive: 48,
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

type CheckResult = "met" | "failed" | "unknown";

/** Avalia cada critério comum. Retorna só os critérios definidos no monitoramento. */
export function checkCommonCriteria(
  offer: EvalOffer,
  total: number,
  refs: PriceRefs,
  c: Record<string, unknown>,
): Record<string, CheckResult> {
  const out: Record<string, CheckResult> = {};
  const has = (k: string) => c[k] !== undefined && c[k] !== null && c[k] !== false;
  const known = <T>(v: T | null | undefined): v is T => v !== null && v !== undefined;

  if (has("max_total_price")) out.max_total_price = total <= Number(c.max_total_price) ? "met" : "failed";
  if (has("min_real_discount_pct")) {
    const ref = refs.samples30 >= 3 ? refs.median30 : null;
    out.min_real_discount_pct = ref
      ? (ref - total) / ref >= Number(c.min_real_discount_pct) / 100 ? "met" : "failed"
      : "unknown";
  }
  if (has("below_lowest_seen")) {
    const lows = [refs.min90, refs.crossStoreMin].filter(known);
    out.below_lowest_seen = lows.length ? (total < Math.min(...lows) ? "met" : "failed") : "unknown";
  }
  if (has("free_shipping")) out.free_shipping = known(offer.shipping_cost) ? (offer.shipping_cost === 0 ? "met" : "failed") : "unknown";
  if (has("max_delivery_days"))
    out.max_delivery_days = known(offer.delivery_days) ? (offer.delivery_days <= Number(c.max_delivery_days) ? "met" : "failed") : "unknown";
  if (has("store_pickup_marilia"))
    out.store_pickup_marilia = offer.local_store || offer.store_pickup ? "met" : known(offer.store_pickup) ? "failed" : "unknown";
  if (has("min_rating")) out.min_rating = known(offer.rating) ? (offer.rating >= Number(c.min_rating) ? "met" : "failed") : "unknown";
  if (has("min_reviews"))
    out.min_reviews = known(offer.review_count) ? (offer.review_count >= Number(c.min_reviews) ? "met" : "failed") : "unknown";
  if (has("official_store_only")) {
    const ok = offer.seller_official === true || offer.local_store === true || (offer.seller_reputation ?? 0) >= 4.5;
    out.official_store_only = ok ? "met" : known(offer.seller_official) || known(offer.seller_reputation) ? "failed" : "unknown";
  }
  if (c.condition && c.condition !== "any") {
    const cond = offer.condition ?? "unknown";
    // fontes de varejo sem campo de condição: assumimos novo, exceto se o título disser o contrário
    const inferred = cond === "unknown" ? (/\b(usad[oa]|seminov[oa]|recondicionad[oa]|vitrine)\b/i.test(offer.title) ? "used" : "new") : cond;
    out.condition = inferred === c.condition || (c.condition === "used" && inferred === "refurbished") ? "met" : "failed";
  }
  if (has("require_coupon")) out.require_coupon = offer.coupon_code ? "met" : "failed";
  if (has("require_cashback")) out.require_cashback = (offer.cashback_pct ?? 0) > 0 ? "met" : "failed";
  // marcas: compara com a marca da oferta e, sem ela, com o título (palavra inteira, sem acento/maiúscula)
  const brandHit = (list: unknown): boolean | null => {
    const names = (Array.isArray(list) ? list : []).map((x) => normBrand(String(x))).filter(Boolean);
    if (!names.length) return null;
    const b = offer.brand ? normBrand(offer.brand) : "";
    const t = ` ${normBrand(offer.title)} `;
    if (names.some((n) => (b && (b === n || b.startsWith(`${n} `))) || t.includes(` ${n} `))) return true;
    return b ? false : null; // sem marca e sem menção no título: não dá para saber
  };
  if (Array.isArray(c.preferred_brands) && c.preferred_brands.length) {
    const hit = brandHit(c.preferred_brands);
    out.preferred_brands = hit === true ? "met" : hit === false ? "failed" : "unknown";
  }
  if (Array.isArray(c.avoid_brands) && c.avoid_brands.length) {
    // "nunca são avisadas": só falha com a marca confirmada; marca desconhecida não bloqueia
    out.avoid_brands = brandHit(c.avoid_brands) === true ? "failed" : "met";
  }
  if (has("min_interest_free_installments"))
    out.min_interest_free_installments = known(offer.installments)
      ? offer.installments >= Number(c.min_interest_free_installments) && offer.installments_interest_free !== false ? "met" : "failed"
      : "unknown";
  return out;
}

export const CRITERION_LABEL: Record<string, string> = {
  preferred_brands: "marca de preferência",
  avoid_brands: "marca evitada",
  max_total_price: "preço máximo",
  min_real_discount_pct: "desconto real",
  below_lowest_seen: "menor preço já visto",
  free_shipping: "frete grátis",
  max_delivery_days: "prazo de entrega",
  store_pickup_marilia: "retirada em Marília",
  min_rating: "avaliação",
  min_reviews: "nº de avaliações",
  official_store_only: "loja oficial",
  condition: "condição",
  require_coupon: "cupom",
  require_cashback: "cashback",
  min_interest_free_installments: "parcelas sem juros",
};

export function evaluateOffer(input: EvalInput): EvalResult {
  const { offer, refs, criteria, now } = input;
  const total = totalCost(offer);
  const flags: string[] = [];
  const bd: Record<string, number> = {};

  // ---- desconto real
  let realPct: number | null = null;
  const solidMedian = refs.samples30 >= 3 && refs.median30 ? refs.median30 : null;
  if (solidMedian) {
    realPct = (solidMedian - total) / solidMedian;
    bd.real_discount = 25 * clamp01(realPct / 0.4);
  } else if (offer.list_price && offer.list_price > offer.price) {
    // sem histórico: o "de" anunciado vale metade (pode ser maquiado)
    const pct = (offer.list_price - total) / offer.list_price;
    bd.real_discount = 12.5 * clamp01(pct / 0.4);
  } else {
    bd.real_discount = 6;
  }

  // ---- desconto maquiado
  if (solidMedian && offer.list_price && offer.list_price > solidMedian * 1.25) flags.push("preco_de_inflado");
  if (solidMedian && refs.max15dBefore && refs.max15dBefore > solidMedian * 1.1 && total >= solidMedian * 0.95)
    flags.push("subiu_antes_da_promo");

  // ---- distância do menor preço histórico
  if (refs.min90 && refs.samples90 >= 3) {
    const r = total / refs.min90;
    bd.historic_low = r <= 1 ? 15 : r <= 1.03 ? 10 : r <= 1.1 ? 4 : 0;
  } else bd.historic_low = 4;

  // ---- comparação entre lojas
  if (refs.crossStoreMin && refs.crossStoreCount > 0) {
    const r = total / refs.crossStoreMin;
    bd.cross_store = r <= 1 ? 10 : r <= 1.05 ? 6 : r <= 1.15 ? 2 : 0;
  } else bd.cross_store = 4;

  // ---- sinal da comunidade
  const cm = offer.community;
  if (cm && (cm.temperature != null || cm.engagement != null || cm.likes != null)) {
    let s = 0;
    if (cm.temperature != null) s = Math.max(s, clamp01(Math.log10(Math.max(cm.temperature, 1)) / Math.log10(800)));
    if (cm.engagement != null) s = Math.max(s, clamp01(Math.log10(Math.max(cm.engagement, 1)) / Math.log10(1500)));
    if (cm.likes != null) s = Math.max(s, clamp01(Math.log10(Math.max(cm.likes, 1)) / Math.log10(150)));
    let pts = 15 * s;
    if ((cm.price_up_reports ?? 0) > 0) {
      pts -= 8;
      flags.push("comunidade_preco_subiu");
    }
    if ((cm.expired_reports ?? 0) > 0) {
      pts -= 8;
      flags.push("comunidade_esgotado");
    }
    bd.community = Math.max(0, pts);
  } else bd.community = 4;

  // ---- confiança no vendedor
  if (offer.seller_official) bd.seller = 10;
  else if (offer.local_store) bd.seller = 9;
  else if (offer.seller_reputation != null) bd.seller = 10 * clamp01(offer.seller_reputation / 5);
  else bd.seller = 5;

  // ---- avaliações
  if (offer.rating != null) {
    const n = offer.review_count ?? 0;
    bd.reviews = offer.rating >= 4.5 && n >= 50 ? 10 : offer.rating >= 4 ? 7 : offer.rating >= 3.5 ? 3 : 0;
  } else bd.reviews = 5;

  // ---- urgência
  const expiresInH = offer.expires_at ? (new Date(offer.expires_at).getTime() - now.getTime()) / 3_600_000 : null;
  bd.urgency = offer.flash ? 5 : expiresInH != null && expiresInH <= 24 && expiresInH > 0 ? 4 : 0;

  // ---- critérios
  const kind = input.criteriaKind ?? "common";
  const checks = {
    ...checkCommonCriteria(offer, total, refs, criteria),
    ...(isFlightKind(kind) ? checkFlightCriteria(offer, total, criteria) : {}),
    ...(kind === "delivery" || kind === "grocery" ? checkDeliveryCriteria(offer, total, criteria) : {}),
  };
  const required = new Set(Array.isArray(criteria.required) ? (criteria.required as string[]) : ["max_total_price", "condition"]);
  const met: string[] = [];
  const failed: string[] = [];
  const requiredFailed: string[] = [];
  let prefMet = 0;
  let prefEval = 0;
  for (const [k, v] of Object.entries(checks)) {
    if (v === "met") met.push(k);
    if (v === "failed") failed.push(k);
    if (required.has(k) || (k === "avoid_brands" && v === "failed")) {
      if (v !== "met") requiredFailed.push(k);
    } else if (v !== "unknown") {
      prefEval++;
      if (v === "met") prefMet++;
    }
  }
  bd.criteria_fit = prefEval ? 10 * (prefMet / prefEval) : 7;

  let score = Object.values(bd).reduce((a, b) => a + b, 0);
  if (flags.includes("preco_de_inflado") || flags.includes("subiu_antes_da_promo")) score -= 5;
  score *= 0.7 + 0.3 * clamp01(input.relevance ?? 1);
  score = Math.round(Math.max(0, Math.min(100, score)));

  const threshold = BASE_THRESHOLD[input.sensitivity] + (input.thresholdAdjust ?? 0);
  const passed = requiredFailed.length === 0 && score >= threshold;

  // ---- urgente (precisa passar nos obrigatórios; ignora o limiar)
  let urgentReason: string | null = null;
  if (requiredFailed.length === 0) {
    if (refs.samples30 >= 5 && refs.median30 && total <= 0.45 * refs.median30) urgentReason = "possível erro de preço";
    else if (refs.samples90 >= 5 && refs.min90 && total <= 0.5 * refs.min90) urgentReason = "possível erro de preço";
    else if (offer.flash && expiresInH != null && expiresInH <= 6 && (realPct ?? 0) >= 0.2) urgentReason = "relâmpago acabando";
    else if ((refs.samples30 >= 3 && refs.median30 && total <= 0.6 * refs.median30) ||
      (refs.crossStoreCount >= 2 && refs.crossStoreMin && total <= 0.6 * refs.crossStoreMin))
      urgentReason = "≥40% abaixo da referência";
  }
  if (flags.includes("comunidade_esgotado")) urgentReason = null;

  return {
    score,
    threshold,
    passed: passed || urgentReason !== null,
    urgent: urgentReason !== null,
    urgentReason,
    total_cost: total,
    met,
    failed,
    requiredFailed,
    reason: buildReason({ offer, total, refs, realPct, flags, urgentReason }),
    flags,
    breakdown: Object.fromEntries(Object.entries(bd).map(([k, v]) => [k, Math.round(v * 10) / 10])),
    realDiscountPct: realPct == null ? null : Math.round(realPct * 1000) / 10,
    criteriaResults: buildCriteriaResults({
      kind: input.criteriaKind ?? "common",
      criteria,
      checks,
      offer,
      total,
      realDiscountPct: realPct == null ? null : Math.round(realPct * 1000) / 10,
    }),
  };
}

function buildReason(a: {
  offer: EvalOffer;
  total: number;
  refs: PriceRefs;
  realPct: number | null;
  flags: string[];
  urgentReason: string | null;
}): string {
  const parts: string[] = [formatBRL(a.total)];
  if (a.realPct != null && Math.abs(a.realPct) >= 0.03)
    parts.push(`${a.realPct > 0 ? "−" : "+"}${Math.round(Math.abs(a.realPct) * 100)}% vs mediana 30d`);
  else if (a.offer.list_price && a.offer.list_price > a.offer.price)
    parts.push(`"de" ${formatBRL(a.offer.list_price)}`);
  if (a.refs.min90 && a.refs.samples90 >= 3 && a.total <= a.refs.min90) parts.push("menor preço em 90 dias");
  if (a.refs.crossStoreMin && a.total <= a.refs.crossStoreMin) parts.push("mais barato que outras lojas");
  const cm = a.offer.community;
  if (cm?.temperature) parts.push(`${Math.round(cm.temperature)}° no Pelando`);
  else if (cm?.likes) parts.push(`${cm.likes} curtidas no Promobit`);
  if (a.offer.coupon_code) parts.push(`cupom ${a.offer.coupon_code}`);
  if (a.offer.local_store) parts.push("loja de Marília");
  if (a.urgentReason) parts.unshift(`⚡ ${a.urgentReason}`);
  if (a.flags.includes("preco_de_inflado")) parts.push("⚠ preço \"de\" inflado");
  if (a.flags.includes("subiu_antes_da_promo")) parts.push("⚠ subiu antes da promoção");
  return parts.join(" · ").slice(0, 200);
}

export interface AlertState {
  passed: boolean;
  urgent: boolean;
  total: number;
  /** preço do último alerta deste par (monitoramento × oferta/grupo) */
  lastAlertPrice: number | null;
  /** último alerta deste monitoramento (qualquer oferta) */
  watchLastAlertAt: Date | null;
  cooldownMinutes: number;
  baselineUntil: Date | null;
  /** primeira execução da fonte: só forma linha de base */
  sourceFirstRun: boolean;
  now: Date;
}

/** Anti-spam: partida a frio, cool-down por monitoramento e "só de novo se cair mais 5%". */
export function alertDecision(s: AlertState): { alert: boolean; why: string } {
  if (!s.passed) return { alert: false, why: "não passou" };
  if (s.sourceFirstRun) return { alert: false, why: "partida a frio da fonte" };
  if (s.baselineUntil && s.baselineUntil > s.now && !s.urgent) return { alert: false, why: "partida a frio do monitoramento" };
  if (s.lastAlertPrice != null && s.total > s.lastAlertPrice * 0.95) return { alert: false, why: "já alertado (não caiu ≥5%)" };
  if (!s.urgent && s.watchLastAlertAt && s.now.getTime() - s.watchLastAlertAt.getTime() < s.cooldownMinutes * 60_000)
    return { alert: false, why: "cool-down do monitoramento" };
  return { alert: true, why: s.urgent ? "urgente" : "ok" };
}

/** "Philips Walita" → "philips walita"; sem acentos e pontuação. */
export function normBrand(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
