/**
 * Linhas do banco (docs/CONTRACT.md v2) → tipos de domínio da UI. Funções puras e testadas.
 * Dinheiro: numeric em reais (às vezes string) → centavos inteiros; desconhecido = null, nunca 0.
 */
import { criteriaJsonSchema, type CriteriaKind } from "@achados/shared";
import { recipientFromIds } from "@/domain/household";
import { groupScore } from "@/domain/score";
import type {
  CategorySchema,
  CriterionItem,
  DeliveryStatus,
  Evidence,
  Household,
  MaxFrequency,
  NotificationHistoryItem,
  OfferStatus,
  OfferSummary,
  PersonalNotificationSettings,
  PricePoint,
  RootCategoryId,
  SourceHealth,
  Store,
  SupportStatus,
} from "@/domain/types";
import { ROOT_IDS } from "@/domain/categories";
import { formatCents, reaisToCents } from "@/lib/money";

// ---------------------------------------------------------------- linhas (só o que usamos)
export interface CategoryRow { id: string; slug: string; name: string; icon: string | null; parent_id: string | null; criteria_kind: string; sort: number; household_id: string | null }
export interface SiteRow { id: string; name: string; domain: string; adapter: string; support_status: SupportStatus; status_reason: string | null; alternative: string | null; category_slugs: string[]; household_id: string | null }
export interface SourceHealthRow { source: string | null; status: "ok" | "degraded" | "down" | "unknown" | null; last_ok_at: string | null; last_error: string | null; next_due_at: string | null; consecutive_failures: number | null }
export interface OfferRow {
  id: string; title: string; url: string; image_url: string | null; source: string; store: string | null; price: number | string;
  list_price: number | string | null; shipping_cost: number | string | null; local_store: boolean; store_pickup: boolean | null;
  rating: number | string | null; review_count: number | null; installments: number | null; installments_interest_free: boolean | null;
  coupon_code: string | null; expires_at: string | null; last_seen_at: string; product_group_id: string | null; in_stock: boolean | null;
}
export interface WatchRow {
  id: string; title: string; category_id: string | null; subcategory_id: string | null; recipient_profile_ids: string[]; active: boolean;
  paused_until: string | null; query_text: string | null; description: string | null; site_ids: string[]; criteria: Record<string, unknown>;
  frequency: string; interval_hours: number | null; daily_time: string | null; daily_limit: number | null; archived_at: string | null;
  last_checked_at: string | null; owner_profile_id: string | null;
}
export interface MatchRow {
  id: string; watch_id: string; offer_id: string; score: number | string; urgent: boolean; reason: string; total_cost: number | string | null;
  breakdown: Breakdown; criteria_results: CriterionItem[] | null; created_at: string;
}
export interface Breakdown {
  real_discount?: number; historic_low?: number; cross_store?: number; community?: number; seller?: number; reviews?: number; urgency?: number; criteria_fit?: number;
  refs?: { median30?: number | null; samples30?: number; min90?: number | null; samples90?: number };
  real_discount_pct?: number | null; urgent_reason?: string | null; threshold?: number;
}

// ---------------------------------------------------------------- categorias
const KIND_TO_SCHEMA: Record<string, CategorySchema> = { common: "product", flight: "flight", hotel: "hotel", package: "package", delivery: "delivery", grocery: "grocery" };
export const schemaOfKind = (kind: string): CategorySchema => KIND_TO_SCHEMA[kind] ?? "product";

export interface CategoryIndex {
  byId: Map<string, CategoryRow>;
  bySlug: Map<string, CategoryRow>;
  rootSlugOf(id: string | null): RootCategoryId;
}
export function indexCategories(rows: CategoryRow[]): CategoryIndex {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  return {
    byId,
    bySlug,
    rootSlugOf(id) {
      let c = id ? byId.get(id) : undefined;
      while (c?.parent_id) c = byId.get(c.parent_id);
      const slug = c?.slug ?? "outros";
      return (ROOT_IDS as string[]).includes(slug) ? (slug as RootCategoryId) : "outros";
    },
  };
}

// ---------------------------------------------------------------- lojas
/** ids estáveis para as fontes globais (iguais aos do mock e dos modelos do assistente) */
const GLOBAL_STORE_IDS: Record<string, string> = {
  "promobit.com.br": "promobit",
  "havan.com.br": "havan",
  "instagram.com/havanmariliaoficial": "havan-marilia",
  "pelando.com.br": "pelando",
  "amazon.com.br": "amazon",
  "mercadolivre.com.br": "mercadolivre",
  "google.com/travel/flights": "google-flights",
  "voeazul.com.br": "azul",
  "decolar.com": "decolar",
  "skyscanner.com.br": "skyscanner",
  "melhoresdestinos.com.br": "melhores-destinos",
  "ifood.com.br": "ifood",
};
export const storeIdOf = (s: Pick<SiteRow, "id" | "domain" | "household_id">) => (s.household_id ? s.id : (GLOBAL_STORE_IDS[s.domain] ?? s.id));

export function healthOf(row: SourceHealthRow | undefined): SourceHealth {
  if (!row?.status) return "unknown";
  if (row.status === "ok") return "healthy";
  if (row.status === "degraded") return "delayed";
  if (row.status === "down") return "failing";
  return "unknown";
}

const CAPABILITY_LABELS: [string, string][] = [
  ["price", "Preço"],
  ["availability", "Disponibilidade"],
  ["history", "Histórico de preço"],
  ["free_shipping", "Frete"],
  ["min_rating", "Avaliações"],
  ["official_store_only", "Vendedor oficial"],
  ["require_coupon", "Cupons"],
  ["require_cashback", "Cashback"],
  ["min_interest_free_installments", "Parcelamento"],
];
/** critérios que o adaptador verifica, lidos dos metadados dos schemas Zod (packages/shared) */
export function supportedCriteria(adapter: string, kinds: CriteriaKind[]): string[] {
  const keys = new Set<string>();
  for (const k of kinds) {
    const props = (criteriaJsonSchema(k) as { properties: Record<string, { adapters?: string[] }> }).properties;
    for (const [key, p] of Object.entries(props)) if (key !== "required" && (p.adapters?.includes("*") || p.adapters?.includes(adapter))) keys.add(key);
  }
  return [...keys];
}

export function toStore(s: SiteRow, health: SourceHealthRow | undefined, monitorsUsing: { id: string; name: string }[]): Store {
  const implemented = s.support_status !== "unavailable" && s.adapter !== "none";
  const kinds: CriteriaKind[] = s.category_slugs.includes("viagens") && s.category_slugs.length === 1 ? ["flight"] : s.category_slugs.length === 1 && s.category_slugs[0] === "comida" ? ["delivery"] : ["common"];
  const supported = implemented ? supportedCriteria(s.adapter, kinds) : [];
  return {
    id: storeIdOf(s),
    name: s.name,
    domain: s.domain,
    logoUrl: null,
    supportStatus: s.support_status,
    statusReason: s.status_reason,
    alternative: s.alternative,
    categoryIds: s.category_slugs.filter((c): c is RootCategoryId => (ROOT_IDS as string[]).includes(c)),
    supportedCriteria: supported,
    capabilities: CAPABILITY_LABELS.map(([key, label]) => ({
      key,
      label,
      supported: implemented && (key === "price" || key === "history" || key === "availability" ? true : supported.includes(key)),
    })),
    health: implemented ? healthOf(health) : "unknown",
    lastVerifiedAt: implemented && health?.last_ok_at ? new Date(health.last_ok_at) : null,
    monitorsUsing,
    custom: !!s.household_id,
  };
}

// ---------------------------------------------------------------- achados
const num = (v: number | string | null | undefined): number | null => (v === null || v === undefined || v === "" ? null : Number(v));
const fmtRating = (r: number) => r.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

export function offerConditions(o: OfferRow): string[] {
  const out: string[] = [];
  const ship = num(o.shipping_cost);
  if (o.local_store || o.store_pickup) out.push("Retirada na loja");
  else if (ship === 0) out.push("Frete grátis");
  const rating = num(o.rating);
  if (rating != null) out.push(o.review_count ? `${fmtRating(rating)}/5 · ${o.review_count} avaliações` : `${fmtRating(rating)}/5`);
  if (o.installments && o.installments > 1 && o.installments_interest_free !== false) out.push(`${o.installments}x sem juros`);
  if (o.coupon_code) out.push(`Cupom ${o.coupon_code}`);
  return out;
}

export function offerStatus(o: Pick<OfferRow, "expires_at" | "last_seen_at" | "in_stock">, now: Date): OfferStatus {
  if ((o.expires_at && new Date(o.expires_at) < now) || o.in_stock === false) return "expired";
  if (now.getTime() - new Date(o.last_seen_at).getTime() > 48 * 3_600_000) return "unverified";
  return "available";
}

export function announcedDiscount(price: number, list: number | null): number | null {
  if (list == null || list <= price || list <= 0) return null;
  return Math.round((1 - price / list) * 100);
}

export interface SummaryContext {
  household: Household;
  categories: CategoryIndex;
  storeIdBySource: Map<string, { id: string; name: string }>;
  unreadMatchIds: Set<string>;
  now: Date;
}

export function toOfferSummary(m: MatchRow, o: OfferRow, w: WatchRow, ctx: SummaryContext): OfferSummary {
  const b = m.breakdown ?? {};
  const price = num(m.total_cost) ?? num(o.price) ?? 0;
  const store = ctx.storeIdBySource.get(o.source);
  const sub = w.subcategory_id ? ctx.categories.byId.get(w.subcategory_id) : undefined;
  const root = ctx.categories.rootSlugOf(w.category_id ?? w.subcategory_id);
  const pct = b.real_discount_pct;
  return {
    id: m.id,
    title: o.title,
    imageUrl: o.image_url,
    categoryId: root,
    categoryLabel: ctx.categories.bySlug.get(root)?.name ?? "Outros",
    subcategoryLabel: sub?.name ?? null,
    storeId: store?.id ?? o.source,
    storeName: o.store && store && o.store !== store.name ? `${o.store} (via ${store.name})` : (o.store ?? store?.name ?? o.source),
    priceCents: reaisToCents(price) ?? 0,
    priceUnit: null,
    normalPriceCents: b.refs?.median30 != null && (b.refs.samples30 ?? 0) >= 3 ? reaisToCents(b.refs.median30) : null,
    realDiscountPct: pct == null ? null : Math.round(pct),
    announcedDiscountPct: announcedDiscount(num(o.price) ?? price, num(o.list_price)),
    score: num(m.score) == null ? null : Math.round(Number(m.score)),
    reason: m.reason,
    conditions: offerConditions(o),
    recipient: recipientFromIds(w.recipient_profile_ids, ctx.household),
    monitorId: w.id,
    monitorName: w.title,
    discoveredAt: new Date(m.created_at),
    verifiedAt: new Date(o.last_seen_at),
    urgentReason: m.urgent ? (b.urgent_reason ?? "Oferta por tempo limitado") : null,
    status: offerStatus(o, ctx.now),
    unread: ctx.unreadMatchIds.has(m.id),
  };
}

export function evidenceOf(m: MatchRow, o: OfferRow): Evidence[] {
  const b = m.breakdown ?? {};
  const out: Evidence[] = [];
  const price = num(m.total_cost) ?? num(o.price) ?? 0;
  if (b.real_discount_pct != null && b.real_discount_pct > 0) {
    const med = b.refs?.median30;
    out.push({ icon: "trending-down", title: `${Math.round(b.real_discount_pct)}% abaixo do normal`, description: med ? `Comparado à mediana de 30 dias (${formatCents(reaisToCents(med) ?? 0)}).` : undefined });
  }
  if (b.refs?.min90 != null && (b.refs.samples90 ?? 0) >= 3 && price <= b.refs.min90) out.push({ icon: "clock", title: "Menor preço em 90 dias" });
  if (o.local_store || o.store_pickup) out.push({ icon: "store", title: "Retirada na loja" });
  else if (num(o.shipping_cost) === 0) out.push({ icon: "truck", title: "Frete grátis" });
  if (o.coupon_code) out.push({ icon: "badge-percent", title: `Cupom ${o.coupon_code}` });
  const rating = num(o.rating);
  if (rating != null && rating >= 4.5) out.push({ icon: "star", title: `${fmtRating(rating)}/5 nas avaliações` });
  return out;
}

export const scoreGroupsOf = (b: Breakdown) => groupScore(b);

/** Histórico em dias (menor preço observado no dia); dias sem observação ficam null (lacuna). */
export function dailyHistory(points: { price: number | string; observed_at: string }[], now: Date, days = 90): { history: PricePoint[]; since: Date | null } {
  const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const byDay = new Map<string, number>();
  for (const p of points) {
    const k = dayKey(new Date(p.observed_at));
    const v = Number(p.price);
    byDay.set(k, Math.min(byDay.get(k) ?? Infinity, v));
  }
  const history: PricePoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86_400_000);
    const v = byDay.get(dayKey(d));
    history.push({ date: d, priceCents: v == null ? null : reaisToCents(v) });
  }
  const first = points.length ? new Date(Math.min(...points.map((p) => new Date(p.observed_at).getTime()))) : null;
  return { history, since: first };
}

// ---------------------------------------------------------------- notificações
export interface PrefsRow {
  enabled: boolean; mode: "instant" | "digest_hours" | "digest_daily" | "urgent_only"; digest_every_hours: number; digest_time: string;
  daily_limit: number | null; quiet_enabled: boolean; quiet_start: string | null; quiet_end: string | null; allow_urgent_in_quiet: boolean;
  lockscreen_details: boolean; muted_category_ids: string[];
}
const hhmm = (t: string | null, fallback: string) => (t ?? fallback).slice(0, 5);

export function toSettings(p: PrefsRow, cats: CategoryIndex): PersonalNotificationSettings {
  const maxFrequency: MaxFrequency =
    p.mode === "instant" ? "per_monitor" : p.mode === "digest_daily" ? "daily_digest" : p.mode === "urgent_only" ? "urgent_only" : p.digest_every_hours <= 2 ? "every_2h" : "every_4h";
  return {
    enabled: p.enabled,
    maxFrequency,
    digestTime: hhmm(p.digest_time, "20:00"),
    dailyLimit: p.daily_limit,
    quietHours: { enabled: p.quiet_enabled, start: hhmm(p.quiet_start, "22:00"), end: hhmm(p.quiet_end, "08:00"), allowUrgent: p.allow_urgent_in_quiet },
    lockscreenDetails: p.lockscreen_details,
    mutedCategoryIds: p.muted_category_ids.map((id) => cats.byId.get(id)?.slug).filter((s): s is string => !!s),
  };
}

export function fromSettings(s: PersonalNotificationSettings, cats: CategoryIndex): Partial<PrefsRow> & { digest_every_hours: number } {
  const mode: PrefsRow["mode"] = s.maxFrequency === "per_monitor" ? "instant" : s.maxFrequency === "daily_digest" ? "digest_daily" : s.maxFrequency === "urgent_only" ? "urgent_only" : "digest_hours";
  return {
    enabled: s.enabled,
    mode,
    digest_every_hours: s.maxFrequency === "every_2h" ? 2 : 4,
    digest_time: s.digestTime,
    daily_limit: s.dailyLimit,
    quiet_enabled: s.quietHours.enabled,
    quiet_start: s.quietHours.start,
    quiet_end: s.quietHours.end,
    allow_urgent_in_quiet: s.quietHours.allowUrgent,
    lockscreen_details: s.lockscreenDetails,
    muted_category_ids: s.mutedCategoryIds.map((slug) => cats.bySlug.get(slug)?.id).filter((x): x is string => !!x),
  };
}

export interface NotificationRow { id: string; kind: "match" | "digest" | "system" | "test"; urgent: boolean; title: string; body: string; url: string; status: string; sent_at: string | null; created_at: string; opened_at: string | null }
const DELIVERY: Record<string, DeliveryStatus> = { queued: "queued", grouped: "queued", sent: "sent", opened: "opened", failed: "failed" };

/** Destino interno: só caminhos do próprio app (nunca URL externa). */
export function internalPath(url: string): string {
  try {
    const u = new URL(url, "https://app.local");
    return u.pathname.startsWith("/") && !u.pathname.startsWith("//") ? u.pathname : "/achados";
  } catch {
    return "/achados";
  }
}

export function toHistoryItem(n: NotificationRow): NotificationHistoryItem {
  return {
    id: n.id,
    type: n.kind === "digest" ? "digest" : n.urgent ? "urgent" : "individual",
    title: n.title,
    preview: n.body,
    sentAt: new Date(n.sent_at ?? n.created_at),
    recipient: "self",
    deliveryStatus: DELIVERY[n.status] ?? "unknown",
    destination: internalPath(n.url),
    read: !!n.opened_at,
  };
}

/** Erros do banco (hint das RPCs) → mensagem pt-BR para a UI. */
export const HINT_MESSAGES: Record<string, string> = {
  NOT_ALLOWED: "Este código de acesso não é válido.",
  HOUSEHOLD_FULL: "A casa já tem duas pessoas.",
  INVALID_INVITE: "Este convite não está mais disponível.",
  WRONG_EMAIL: "Este convite foi enviado para outro e-mail.",
  RATE_LIMITED: "Esta fonte foi verificada há pouco. Tente novamente em alguns minutos.",
  VALIDATION: "Confira o e-mail informado.",
};
