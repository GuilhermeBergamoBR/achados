/**
 * Tipos de domínio da UI (contratos de design/components.md §2 + entidades das telas).
 * São a "linguagem" entre telas e serviços. Os serviços Supabase (inc. 7) convertem as linhas do banco
 * (docs/CONTRACT.md) para estes tipos; os mocks (inc. 2) os produzem direto.
 * Dinheiro sempre em centavos inteiros; desconhecido = null, nunca 0.
 */
import type { CriteriaKind } from "@achados/shared";

// ---------------------------------------------------------------- contratos compartilhados
export type AsyncState = "idle" | "loading" | "success" | "empty" | "error" | "offline";
/** relativo ao membro autenticado; persistimos IDs reais */
export type Recipient = "self" | "partner" | "both";
export type SupportStatus = "supported" | "partial" | "experimental" | "unavailable";
export type CriterionResult = "passed" | "failed" | "unknown" | "unsupported" | "not_applicable";
export type Frequency = "instant" | "interval" | "daily" | "urgent_only";
export type MonitorStatus = "active" | "paused" | "degraded" | "error";
export type OfferStatus = "available" | "expired" | "unverified";
export type SourceHealth = "healthy" | "delayed" | "failing" | "quota_exceeded" | "unknown";
export type FeedbackValue = "like" | "dislike";
export type LessLikeThisReason = "not_interested" | "still_expensive" | "other_brand" | "other_stores" | "too_similar";

/** Raízes de categoria do design (DESIGN/screens §4). Slugs iguais aos do seed (contrato v2). */
export type RootCategoryId = "casa" | "viagens" | "comida" | "eletronicos" | "moda" | "lazer" | "saude" | "outros";
/** Esquema de critérios escolhido por subcategoria (screens §10) → criteria_kind do motor. */
export type CategorySchema = "product" | "flight" | "hotel" | "package" | "delivery" | "grocery";
export const SCHEMA_TO_CRITERIA_KIND: Record<CategorySchema, CriteriaKind> = {
  product: "common",
  flight: "flight",
  hotel: "hotel",
  package: "package",
  delivery: "delivery",
  grocery: "grocery",
};

// ---------------------------------------------------------------- casa
export interface Member {
  id: string;
  name: string;
  isSelf: boolean;
  role: "admin" | "member";
  email?: string;
}

export interface Household {
  id: string;
  name: string;
  members: Member[];
  pendingInvite: { email: string; sentAt: Date } | null;
  /** limite proposto no design (até dois membros) */
  maxMembers: number;
}

export interface Session {
  member: Member;
  household: Household;
}

// ---------------------------------------------------------------- achados
export interface OfferSummary {
  /** id do achado (match oferta × monitoramento): é o id do deep link /achados/[id] */
  id: string;
  title: string;
  imageUrl: string | null;
  categoryId: RootCategoryId;
  categoryLabel: string;
  subcategoryLabel: string | null;
  storeId: string;
  storeName: string;
  priceCents: number;
  /** "por pessoa", "por noite"… quando o preço não é do item inteiro */
  priceUnit: string | null;
  /** mediana dos preços comparáveis em 30 dias; null = sem histórico suficiente */
  normalPriceCents: number | null;
  /** % abaixo do normal (histórico); null = desconhecido (nunca 0%) */
  realDiscountPct: number | null;
  /** % anunciado pela loja; só informativo */
  announcedDiscountPct: number | null;
  score: number | null;
  reason: string;
  conditions: string[];
  recipient: Recipient;
  monitorId: string;
  monitorName: string;
  discoveredAt: Date;
  verifiedAt: Date;
  urgentReason: string | null;
  status: OfferStatus;
  unread: boolean;
}

export interface Evidence {
  icon: "trending-down" | "wallet" | "truck" | "store" | "badge-percent" | "clock" | "star";
  title: string;
  description?: string;
}

export interface ScoreGroup {
  label: "Economia" | "Preferências" | "Confiabilidade" | "Atualidade";
  points: number;
  max: number;
}

export interface PricePoint {
  date: Date;
  /** null = sem observação nesse dia (o gráfico mostra lacuna, não interpola) */
  priceCents: number | null;
}

export interface CriterionItem {
  key: string;
  label: string;
  expected: string;
  observed: string | null;
  result: CriterionResult;
  required: boolean;
  explanation?: string;
}

export interface StoreComparisonItem {
  storeId: string;
  storeName: string;
  priceCents: number;
  /** null = frete não verificado (não entra no ranking de total comparável) */
  shippingCents: number | null;
  condition: string;
  verifiedAt: Date;
  url: string | null;
  comparable: boolean;
}

export interface OfferDetail extends OfferSummary {
  merchantReferencePriceCents: number | null;
  fulfillment: string | null;
  storeUrl: string;
  ctaLabel: string;
  why: { summary: string; evidence: Evidence[] };
  scoreGroups: ScoreGroup[];
  history: PricePoint[];
  historySampleCount: number;
  /** a partir de quando há observações (para o aviso do período de 90 dias) */
  historySince: Date | null;
  criteria: CriterionItem[];
  comparisons: StoreComparisonItem[];
  myFeedback: FeedbackValue | null;
  monitorShared: boolean;
  monitorPaused: boolean;
}

export type FeedSort = "recent" | "discount" | "score";
export type PersonFilter = "all" | "self" | "partner" | "both";
export interface FeedFilters {
  category: RootCategoryId | "all";
  person: PersonFilter;
  storeIds: string[];
  monitorId: string | null;
  sort: FeedSort;
}
export const DEFAULT_FEED_FILTERS: FeedFilters = { category: "all", person: "all", storeIds: [], monitorId: null, sort: "recent" };

// ---------------------------------------------------------------- monitoramentos
export interface MonitorFrequency {
  mode: Frequency;
  /** 2/4/6/12 quando mode = interval */
  intervalHours: number | null;
  /** "HH:MM" quando mode = daily */
  dailyTime: string | null;
  /** null = usar o limite pessoal */
  dailyLimit: number | null;
}

export interface Monitor {
  id: string;
  name: string;
  categoryId: RootCategoryId;
  categoryLabel: string;
  subcategoryId: string;
  subcategoryLabel: string;
  schema: CategorySchema;
  query: string;
  description: string;
  storeIds: string[];
  /** valores conforme o schema Zod do criteria_kind (packages/shared) */
  criteria: Record<string, unknown>;
  /** chaves obrigatórias (o resto é preferência) */
  required: string[];
  recipient: Recipient;
  frequency: MonitorFrequency;
  status: MonitorStatus;
  /** motivo quando degraded/error (ex.: "Uma fonte está indisponível.") */
  statusReason: string | null;
  criteriaSummary: string;
  findingsThisWeek: number;
  lastCheckedAt: Date | null;
  lastFindingAt: Date | null;
  archivedAt: Date | null;
}

export type MonitorDraft = Omit<Monitor, "id" | "status" | "statusReason" | "criteriaSummary" | "findingsThisWeek" | "lastCheckedAt" | "lastFindingAt" | "archivedAt" | "categoryLabel" | "subcategoryLabel"> & {
  id: string | null;
};

export interface CriteriaSuggestion {
  key: string;
  label: string;
  value: unknown;
}

// ---------------------------------------------------------------- lojas e fontes
export interface Capability {
  key: string;
  label: string;
  supported: boolean;
}

export interface Store {
  id: string;
  name: string;
  domain: string;
  logoUrl: string | null;
  supportStatus: SupportStatus;
  statusReason: string | null;
  alternative: string | null;
  categoryIds: RootCategoryId[];
  /** chaves de critérios (common/flight/...) que esta fonte verifica de verdade */
  supportedCriteria: string[];
  capabilities: Capability[];
  health: SourceHealth;
  lastVerifiedAt: Date | null;
  monitorsUsing: { id: string; name: string }[];
  custom: boolean;
}

export type SiteTestStage = "validating_url" | "connecting" | "detecting_offers" | "building_preview" | "complete" | "failed";
export interface SiteTest {
  id: string;
  url: string;
  stage: SiteTestStage;
  failureReason: string | null;
  detectedStoreName: string | null;
  preview: { title: string; priceCents: number | null; imageUrl: string | null; available: boolean | null }[];
  fieldsFound: { label: string; result: CriterionResult }[];
}

// ---------------------------------------------------------------- categorias
export interface CategoryNode {
  id: string;
  name: string;
  icon: string;
  parentId: string | null;
  schema: CategorySchema;
  monitorCount: number;
  custom: boolean;
  children: CategoryNode[];
}

// ---------------------------------------------------------------- notificações
export type MaxFrequency = "per_monitor" | "every_2h" | "every_4h" | "daily_digest" | "urgent_only";
export interface PersonalNotificationSettings {
  enabled: boolean;
  maxFrequency: MaxFrequency;
  digestTime: string;
  /** null = sem limite */
  dailyLimit: number | null;
  quietHours: { enabled: boolean; start: string; end: string; allowUrgent: boolean };
  lockscreenDetails: boolean;
  mutedCategoryIds: string[];
}

export type DeliveryStatus = "queued" | "sent" | "failed" | "opened" | "unknown";
export interface NotificationHistoryItem {
  id: string;
  type: "individual" | "urgent" | "digest";
  title: string;
  preview: string;
  sentAt: Date;
  recipient: Recipient;
  deliveryStatus: DeliveryStatus;
  /** rota interna do destino (detalhe ou resumo) */
  destination: string;
  read: boolean;
}

export interface Digest {
  id: string;
  periodStart: Date;
  periodEnd: Date;
  offers: OfferSummary[];
}

export interface Device {
  id: string;
  name: string;
  platform: "ios" | "android" | "desktop" | "unknown";
  subscriptionStatus: "connected" | "permission_denied" | "expired" | "disconnected" | "unverified";
  lastSeenAt: Date | null;
  isCurrent: boolean;
}

// ---------------------------------------------------------------- saúde
export interface SourceHealthItem {
  storeId: string;
  sourceName: string;
  status: SourceHealth;
  lastCheckedAt: Date | null;
  nextCheckAt: Date | null;
  errorSummary: string | null;
}

export interface QuotaItem {
  label: string;
  used: number;
  /** null = limite não informado pela fonte */
  limit: number | null;
  unit: string;
  costUsd: number | null;
}

export interface HealthOverview {
  overall: "healthy" | "degraded" | "failing";
  lastRunAt: Date | null;
  sourcesOperational: number;
  sourcesTotal: number;
  activeMonitors: number;
  failingSources: number;
  sources: SourceHealthItem[];
  quotas: QuotaItem[];
  monthCostUsd: number | null;
  /** como o agendador está rodando de fato (texto simples, sem endpoints) */
  schedulerDescription: string | null;
}

// ---------------------------------------------------------------- paginação
export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}
