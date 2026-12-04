import { z } from "zod";

const money = z.number().nonnegative().max(10_000_000);

/** Oferta normalizada, como os adaptadores entregam ao pipeline (antes de ir para a tabela offers). */
export const OfferInput = z.object({
  source: z.string().min(1),
  external_id: z.string().min(1),
  title: z.string().min(1).max(500),
  store: z.string().nullish(),
  seller: z.string().nullish(),
  seller_official: z.boolean().nullish(),
  seller_reputation: z.number().min(0).max(5).nullish(),
  url: z.string().url(),
  canonical_url: z.string().url().nullish(),
  image_url: z.string().url().nullish(),
  price: money.positive(),
  list_price: money.nullish(),
  shipping_cost: money.nullish(),
  delivery_days: z.number().int().min(0).max(365).nullish(),
  store_pickup: z.boolean().nullish(),
  coupon_code: z.string().nullish(),
  coupon_value: money.nullish(),
  cashback_pct: z.number().min(0).max(100).nullish(),
  installments: z.number().int().min(1).max(48).nullish(),
  installments_interest_free: z.boolean().nullish(),
  installment_price: money.nullish(),
  rating: z.number().min(0).max(5).nullish(),
  review_count: z.number().int().min(0).nullish(),
  in_stock: z.boolean().nullish(),
  condition: z.enum(["new", "used", "refurbished", "unknown"]).default("unknown"),
  ean: z.string().regex(/^\d{8,14}$/).nullish(),
  brand: z.string().nullish(),
  model: z.string().nullish(),
  attributes: z.record(z.string(), z.unknown()).default({}),
  community: z
    .object({
      temperature: z.number().nullish(),
      likes: z.number().nullish(),
      dislikes: z.number().nullish(),
      comments: z.number().nullish(),
      engagement: z.number().nullish(),
      price_up_reports: z.number().nullish(),
      expired_reports: z.number().nullish(),
    })
    .nullish(),
  local_store: z.boolean().default(false),
  flash: z.boolean().default(false),
  expires_at: z.string().datetime({ offset: true }).nullish(),
  published_at: z.string().datetime({ offset: true }).nullish(),
});
export type OfferInput = z.input<typeof OfferInput>;
export type Offer = z.output<typeof OfferInput>;

export const Sensitivity = z.enum(["conservative", "balanced", "aggressive"]);
export type Sensitivity = z.infer<typeof Sensitivity>;

/** Campos de watches que o motor usa (espelha a tabela). */
/** Frequência do monitoramento (design: imediato, resumo a cada N horas, diário, só urgentes). */
export const WatchFrequency = z.enum(["instant", "interval", "daily", "urgent_only"]);
export type WatchFrequency = z.infer<typeof WatchFrequency>;

export const Watch = z.object({
  id: z.string().uuid(),
  household_id: z.string().uuid(),
  owner_profile_id: z.string().uuid().nullable(),
  recipient_profile_ids: z.array(z.string().uuid()).default([]),
  title: z.string().min(1).max(120),
  category_id: z.string().uuid().nullable(),
  subcategory_id: z.string().uuid().nullable(),
  query_text: z.string().nullable(),
  keywords: z.array(z.string()).default([]),
  brands_include: z.array(z.string()).default([]),
  brands_exclude: z.array(z.string()).default([]),
  terms_exclude: z.array(z.string()).default([]),
  product_url: z.string().url().nullable(),
  ean: z.string().nullable(),
  site_ids: z.array(z.string().uuid()).default([]),
  criteria: z.record(z.string(), z.unknown()).default({}),
  cadence_minutes: z.number().int().min(15).default(60),
  sensitivity: Sensitivity.default("balanced"),
  priority: z.number().int().min(1).max(3).default(2),
  threshold_adjust: z.number().min(-15).max(15).default(0),
  active: z.boolean().default(true),
  paused_until: z.string().nullable(),
  cooldown_minutes: z.number().int().min(0).default(360),
  baseline_until: z.string().nullable(),
  // contrato v2
  description: z.string().nullable().default(null),
  frequency: WatchFrequency.default("instant"),
  interval_hours: z.union([z.literal(2), z.literal(4), z.literal(6), z.literal(12)]).nullable().default(null),
  daily_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).nullable().default(null),
  daily_limit: z.number().int().min(1).max(50).nullable().default(null),
  archived_at: z.string().nullable().default(null),
});
export type Watch = z.infer<typeof Watch>;

export const NotifyMode = z.enum(["instant", "digest_hours", "digest_daily", "urgent_only"]);
export type NotifyMode = z.infer<typeof NotifyMode>;

const hhmm = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/);

export const NotificationPrefs = z.object({
  profile_id: z.string().uuid(),
  mode: NotifyMode.default("instant"),
  digest_every_hours: z.number().int().min(1).max(24).default(4),
  digest_time: hhmm.default("20:00"),
  quiet_start: hhmm.nullable().default("22:00"),
  quiet_end: hhmm.nullable().default("08:00"),
  /** null = sem limite. Conta mensagens despachadas (resumo = 1), urgentes incluídos. */
  daily_limit: z.number().int().min(0).max(100).nullable().default(5),
  urgent_daily_limit: z.number().int().min(0).max(50).default(5),
  muted_category_ids: z.array(z.string().uuid()).default([]),
  watch_overrides: z
    .record(
      z.string(),
      z.object({
        mode: NotifyMode.optional(),
        muted: z.boolean().optional(),
        threshold_adjust: z.number().min(-15).max(15).optional(),
      }),
    )
    .default({}),
  threshold_adjust: z.number().min(-15).max(15).default(0),
  telegram_chat_id: z.string().nullable().default(null),
  // contrato v2
  enabled: z.boolean().default(true),
  quiet_enabled: z.boolean().default(true),
  /** urgentes furam o horário silencioso só com opt-in (decisão 1) */
  allow_urgent_in_quiet: z.boolean().default(false),
  /** false = payload genérico na tela de bloqueio */
  lockscreen_details: z.boolean().default(true),
});
export type NotificationPrefs = z.infer<typeof NotificationPrefs>;

/**
 * Payload do Web Push (JSON, < 3 KB para caber com folga no limite de ~4 KB do protocolo).
 * O service worker do PWA (parte 2) lê exatamente estes campos.
 */
export const PushPayload = z.object({
  v: z.literal(1),
  title: z.string().max(80),
  body: z.string().max(240),
  /** deep link relativo ao PWA, ex.: /achados/<match_id>?n=<notification_id> */
  url: z.string().startsWith("/"),
  image: z.string().url().optional(),
  /** colapsa notificações repetidas do mesmo assunto */
  tag: z.string().max(64),
  /** id da linha em notifications (para feedback/abertura) */
  nid: z.string().uuid().optional(),
  kind: z.enum(["match", "digest", "system", "test"]),
  urgent: z.boolean().default(false),
  /** botões (Android/desktop). iOS ignora: o toque abre `url`. */
  actions: z
    .array(z.object({ action: z.enum(["up", "down", "open"]), title: z.string().max(24) }))
    .max(3)
    .optional(),
  ts: z.number().int(),
});
export type PushPayload = z.infer<typeof PushPayload>;

export const PUSH_PAYLOAD_MAX_BYTES = 3000;

/** Rotas (deep links) do PWA — contrato com a parte 2. */
export const DeepLinks = {
  match: (matchId: string, notificationId?: string) =>
    `/achados/${matchId}${notificationId ? `?n=${notificationId}` : ""}`,
  digest: (digestId: string) => `/resumos/${digestId}`,
  health: () => `/ajustes/saude`,
  watch: (watchId: string) => `/monitores/${watchId}/editar`,
  home: () => `/achados`,
} as const;
