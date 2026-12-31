/**
 * Dados ILUSTRATIVOS (screens.md "Demo data" + estados extras para exercitar a UI).
 * Não são preços, scores ou ofertas reais. O catálogo de lojas, ao contrário, espelha o estado REAL
 * das integrações do motor (sites do seed + o que já está implementado), nunca os status ilustrativos do design.
 */
import { criteriaJsonSchema, type AdapterId, type CriteriaKind } from "@achados/shared";
import { CATEGORY_TREE } from "@/domain/categories";
import { criteriaSummary } from "@/domain/monitors";
import { groupScore } from "@/domain/score";
import type {
  CategoryNode,
  CategorySchema,
  Device,
  HealthOverview,
  Household,
  Monitor,
  NotificationHistoryItem,
  OfferDetail,
  PersonalNotificationSettings,
  RootCategoryId,
  Store,
} from "@/domain/types";
import { SCHEMA_TO_CRITERIA_KIND } from "@/domain/types";

const MIN = 60_000;
const ago = (now: Date, minutes: number) => new Date(now.getTime() - minutes * MIN);
const at = (iso: string) => new Date(iso);

export const SELF_ID = "member-self";
export const PARTNER_ID = "member-partner";

export function household(): Household {
  return {
    id: "household-1",
    name: "Nossa casa",
    maxMembers: 2,
    pendingInvite: null,
    members: [
      { id: SELF_ID, name: "Gui", isSelf: true, role: "admin", email: "voce@email.com" },
      // nome real vem da autenticação (inc. 7); "Esposa" é o perfil do seed atual
      { id: PARTNER_ID, name: "Esposa", isSelf: false, role: "admin" },
    ],
  };
}

// ---------------------------------------------------------------- lojas (estado real das integrações)
type StoreSeed = Omit<Store, "supportedCriteria" | "capabilities" | "monitorsUsing"> & { adapter: AdapterId | null; kinds: CriteriaKind[] };

/** critérios que o adaptador verifica, lidos dos metadados dos schemas Zod (packages/shared) */
function supportedBy(adapter: AdapterId | null, kinds: CriteriaKind[]): string[] {
  if (!adapter) return [];
  const keys = new Set<string>();
  for (const k of kinds) {
    const props = (criteriaJsonSchema(k) as { properties: Record<string, { adapters?: string[] }> }).properties;
    for (const [key, p] of Object.entries(props)) if (key !== "required" && (p.adapters?.includes("*") || p.adapters?.includes(adapter))) keys.add(key);
  }
  return [...keys];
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

function capabilities(supported: string[], implemented: boolean): Store["capabilities"] {
  return CAPABILITY_LABELS.map(([key, label]) => ({
    key,
    label,
    supported: implemented && (key === "price" || key === "history" || key === "availability" ? true : supported.includes(key)),
  }));
}


const STORE_SEEDS: StoreSeed[] = [
  { id: "promobit", name: "Promobit", domain: "promobit.com.br", logoUrl: null, supportStatus: "supported", statusReason: "Ofertas recentes e busca, com sinal da comunidade.", alternative: null, categoryIds: ["casa", "eletronicos", "comida", "moda", "lazer", "saude", "outros", "viagens"], health: "healthy", lastVerifiedAt: null, custom: false, adapter: "promobit", kinds: ["common"] },
  { id: "havan", name: "Havan", domain: "havan.com.br", logoUrl: null, supportStatus: "supported", statusReason: "Busca do site. A Cloudflare às vezes bloqueia o acesso.", alternative: "Instagram da Havan Marília", categoryIds: ["casa", "eletronicos", "moda", "outros"], health: "healthy", lastVerifiedAt: null, custom: false, adapter: "havan_site", kinds: ["common"] },
  { id: "havan-marilia", name: "Havan Marília (Instagram)", domain: "instagram.com/havanmariliaoficial", logoUrl: null, supportStatus: "supported", statusReason: "Encartes da loja física lidos por IA.", alternative: null, categoryIds: ["casa", "eletronicos", "moda", "outros"], health: "unknown", lastVerifiedAt: null, custom: false, adapter: "havan_instagram", kinds: ["common"] },
  { id: "pelando", name: "Pelando", domain: "pelando.com.br", logoUrl: null, supportStatus: "experimental", statusReason: "Feed e busca do site. O Pelando costuma bloquear os servidores do robô; quando bloqueia, a rodada falha.", alternative: "Promobit", categoryIds: ["casa", "eletronicos", "comida", "outros", "viagens"], health: "unknown", lastVerifiedAt: null, custom: false, adapter: "pelando", kinds: ["common"] },
  { id: "amazon", name: "Amazon", domain: "amazon.com.br", logoUrl: null, supportStatus: "experimental", statusReason: "Busca do site. A Amazon costuma bloquear os servidores do robô com verificação; quando bloqueia, a rodada falha.", alternative: "Ofertas da Amazon chegam via Promobit.", categoryIds: ["casa", "eletronicos", "moda", "lazer", "saude", "outros"], health: "unknown", lastVerifiedAt: null, custom: false, adapter: "amazon", kinds: ["common"] },
  { id: "mercadolivre", name: "Mercado Livre", domain: "mercadolivre.com.br", logoUrl: null, supportStatus: "supported", statusReason: "Busca via Apify, 1 vez por dia por monitoramento.", alternative: "Ofertas do Mercado Livre também chegam via Promobit e Pelando.", categoryIds: ["casa", "eletronicos", "moda", "lazer", "saude", "outros"], health: "unknown", lastVerifiedAt: null, custom: false, adapter: "mercadolivre", kinds: ["common"] },
  { id: "google-flights", name: "Google Flights", domain: "google.com/travel/flights", logoUrl: null, supportStatus: "supported", statusReason: "Tarifas via Apify, a cada 12 h, para passagens com destino definido.", alternative: null, categoryIds: ["viagens"], health: "unknown", lastVerifiedAt: null, custom: false, adapter: "google_flights", kinds: ["flight"] },
  { id: "azul", name: "Azul", domain: "voeazul.com.br", logoUrl: null, supportStatus: "partial", statusReason: "O site bloqueia acesso automatizado. Os voos da Azul aparecem pelo Google Flights.", alternative: "Via Google Flights", categoryIds: ["viagens"], health: "unknown", lastVerifiedAt: null, custom: false, adapter: "google_flights", kinds: ["flight"] },
  { id: "decolar", name: "Decolar", domain: "decolar.com", logoUrl: null, supportStatus: "partial", statusReason: "O site bloqueia acesso automatizado. As mesmas tarifas aparecem pelo Google Flights.", alternative: "Via Google Flights", categoryIds: ["viagens"], health: "unknown", lastVerifiedAt: null, custom: false, adapter: "google_flights", kinds: ["flight"] },
  { id: "skyscanner", name: "Skyscanner", domain: "skyscanner.com.br", logoUrl: null, supportStatus: "partial", statusReason: "O site bloqueia acesso automatizado. As mesmas tarifas aparecem pelo Google Flights.", alternative: "Via Google Flights", categoryIds: ["viagens"], health: "unknown", lastVerifiedAt: null, custom: false, adapter: "google_flights", kinds: ["flight"] },
  { id: "melhores-destinos", name: "Melhores Destinos", domain: "melhoresdestinos.com.br", logoUrl: null, supportStatus: "supported", statusReason: "Feed RSS público. Promoções de passagens e pacotes com preço por pessoa.", alternative: null, categoryIds: ["viagens"], health: "unknown", lastVerifiedAt: null, custom: false, adapter: "melhores_destinos", kinds: ["flight"] },
  { id: "ifood", name: "iFood", domain: "ifood.com.br", logoUrl: null, supportStatus: "partial", statusReason: "Sem API pública; acompanhamos as promoções do iFood publicadas no Promobit e no Pelando.", alternative: "Via Promobit e Pelando", categoryIds: ["comida"], health: "unknown", lastVerifiedAt: null, custom: false, adapter: "ifood", kinds: ["delivery"] },
  { id: "loja-do-centro", name: "Loja do Centro", domain: "lojadocentro.example", logoUrl: null, supportStatus: "unavailable", statusReason: "O teste não encontrou preços neste site.", alternative: null, categoryIds: ["casa", "eletronicos", "outros"], health: "unknown", lastVerifiedAt: null, custom: true, adapter: null, kinds: ["common"] },
];

export function stores(now: Date): Store[] {
  return STORE_SEEDS.map(({ adapter, kinds, ...s }) => {
    const supported = s.supportStatus === "unavailable" ? [] : supportedBy(adapter, kinds);
    return {
      ...s,
      lastVerifiedAt: s.health === "healthy" ? ago(now, s.id === "promobit" ? 8 : 35) : null,
      supportedCriteria: supported,
      capabilities: capabilities(supported, s.supportStatus !== "unavailable" && adapter !== null),
      monitorsUsing: [],
    };
  });
}

// ---------------------------------------------------------------- monitoramentos (screens §7)
function monitor(m: Omit<Monitor, "criteriaSummary" | "categoryLabel" | "subcategoryLabel"> & { schema: CategorySchema }): Monitor {
  const root = CATEGORY_TREE.find((c) => c.id === m.categoryId)!;
  return {
    ...m,
    categoryLabel: root.name,
    subcategoryLabel: root.subcategories.find((s) => s.id === m.subcategoryId)?.name ?? "",
    criteriaSummary: criteriaSummary(m),
  };
}

export function monitors(now: Date): Monitor[] {
  return [
    monitor({
      id: "m1", name: "Panelas para casa", categoryId: "casa", subcategoryId: "cozinha", schema: "product", query: "Jogo de panelas Tramontina",
      description: "Quero um jogo de panelas antiaderentes, de preferência Tramontina, por até R$ 350.",
      storeIds: ["havan", "havan-marilia", "promobit"],
      criteria: { max_total_price: 350, min_real_discount_pct: 20, free_shipping: true, store_pickup_marilia: true, min_rating: 4.5, preferred_brands: ["Tramontina"], min_interest_free_installments: 6 },
      required: ["max_total_price", "min_real_discount_pct", "free_shipping", "min_rating"],
      recipient: "both", frequency: { mode: "instant", intervalHours: null, dailyTime: null, dailyLimit: null },
      status: "active", statusReason: null, findingsThisWeek: 3, lastCheckedAt: ago(now, 20), lastFindingAt: ago(now, 12), archivedAt: null,
    }),
    monitor({
      id: "m2", name: "Viagem para o Nordeste", categoryId: "viagens", subcategoryId: "passagens", schema: "flight", query: "Passagens para o Nordeste",
      description: "", storeIds: ["google-flights"],
      criteria: { origins: ["GRU", "VCP"], destinations: ["REC", "MCZ", "SSA"], round_trip: true, date_mode: "flexible", window_start: "2027-03-01", window_end: "2027-03-31", nights_min: 5, nights_max: 8, adults: 2, children: 0, cabin: "economy", max_price_per_person: 1200 },
      required: ["max_price_per_person"],
      recipient: "both", frequency: { mode: "daily", intervalHours: null, dailyTime: "18:00", dailyLimit: null },
      status: "active", statusReason: null, findingsThisWeek: 1, lastCheckedAt: ago(now, 55), lastFindingAt: ago(now, 60), archivedAt: null,
    }),
    monitor({
      id: "m3", name: "Delivery com desconto", categoryId: "comida", subcategoryId: "delivery", schema: "delivery", query: "Delivery com entrega grátis",
      description: "", storeIds: ["promobit"],
      criteria: { cep: "17500-000", free_delivery: true, max_order_total: 70, cuisines: ["hambúrguer"] },
      required: ["free_delivery"],
      recipient: "self", frequency: { mode: "urgent_only", intervalHours: null, dailyTime: null, dailyLimit: null },
      status: "active", statusReason: null, findingsThisWeek: 1, lastCheckedAt: ago(now, 15), lastFindingAt: ago(now, 26 * 60), archivedAt: null,
    }),
    monitor({
      id: "m4", name: "Monitor ultrawide", categoryId: "eletronicos", subcategoryId: "computadores", schema: "product", query: "Monitor ultrawide 34",
      description: "", storeIds: ["loja-do-centro", "promobit"], criteria: { max_total_price: 1200 }, required: ["max_total_price"],
      recipient: "self", frequency: { mode: "instant", intervalHours: null, dailyTime: null, dailyLimit: 2 },
      status: "degraded", statusReason: "Uma fonte está indisponível.", findingsThisWeek: 0, lastCheckedAt: ago(now, 18), lastFindingAt: null, archivedAt: null,
    }),
    monitor({
      id: "m5", name: "Air fryer", categoryId: "casa", subcategoryId: "eletrodomesticos", schema: "product", query: "Air fryer 4 litros",
      description: "", storeIds: ["havan"], criteria: { max_total_price: 300 }, required: ["max_total_price"],
      recipient: "partner", frequency: { mode: "interval", intervalHours: 4, dailyTime: null, dailyLimit: null },
      status: "paused", statusReason: null, findingsThisWeek: 0, lastCheckedAt: ago(now, 3 * 24 * 60), lastFindingAt: null, archivedAt: null,
    }),
  ];
}

// ---------------------------------------------------------------- achados
const PANELAS_IMG = "/demo/panelas.svg";

export function offers(now: Date): OfferDetail[] {
  // dias atrás × preço: relativo a "agora" para a janela de 30 dias valer em qualquer data
  const history001 = [
    [29, 39990], [24, 37990], [19, 38990], [14, 36990],
    [9, 37650], [6, 34990], [3, 35990], [0, 28990],
  ] as const;
  const base = {
    unread: false,
    status: "available" as const,
    urgentReason: null,
    myFeedback: null,
    monitorShared: true,
    monitorPaused: false,
  };
  return [
    {
      ...base,
      id: "offer-001", unread: true,
      title: "Jogo de panelas Tramontina 5 peças", imageUrl: PANELAS_IMG,
      categoryId: "casa", categoryLabel: "Casa", subcategoryLabel: "Cozinha",
      storeId: "havan-marilia", storeName: "Havan Marília", priceCents: 28990, priceUnit: null,
      normalPriceCents: 37650, realDiscountPct: 23, announcedDiscountPct: 36, merchantReferencePriceCents: 44990,
      score: 92, reason: "Menor preço observado nos últimos 30 dias, com retirada grátis.",
      conditions: ["Retirada grátis", "4,8/5 · 312 avaliações"], fulfillment: "Retirada grátis",
      recipient: "both", monitorId: "m1", monitorName: "Panelas para casa",
      discoveredAt: ago(now, 12), verifiedAt: ago(now, 3),
      storeUrl: "https://www.havan.com.br/", ctaLabel: "Abrir na loja",
      why: {
        summary: "Este é o menor preço observado nos últimos 30 dias. Está abaixo do seu limite de R$ 350 e permite retirada grátis em Marília.",
        evidence: [
          { icon: "trending-down", title: "Menor preço em 30 dias" },
          { icon: "wallet", title: "R$ 60,10 abaixo do seu limite" },
          { icon: "truck", title: "Retirada grátis" },
        ],
      },
      scoreGroups: groupScore({ real_discount: 23, historic_low: 15, cross_store: 10, community: 9, seller: 9, reviews: 10, urgency: 0, criteria_fit: 8 }),
      history: history001.map(([d, p]) => ({ date: ago(now, d * 24 * 60 + 30), priceCents: p })),
      historySampleCount: history001.length, historySince: ago(now, 29 * 24 * 60 + 30),
      criteria: [
        { key: "max_total_price", label: "Até R$ 350", expected: "R$ 350,00", observed: "R$ 289,90", result: "passed", required: true },
        { key: "min_real_discount_pct", label: "Pelo menos 20% abaixo do normal", expected: "20%", observed: "23% abaixo", result: "passed", required: true },
        { key: "free_shipping", label: "Frete ou retirada grátis", expected: "Grátis", observed: "Retirada grátis", result: "passed", required: true },
        { key: "min_rating", label: "Avaliação mínima de 4,5", expected: "4,5", observed: "4,8 de 5", result: "passed", required: true },
        { key: "min_interest_free_installments", label: "Preferência por 6x sem juros", expected: "6x", observed: "Disponível em 4x", result: "failed", required: false },
        { key: "require_cashback", label: "Cashback", expected: "Disponível", observed: null, result: "unknown", required: false, explanation: "Não verificado" },
      ],
      comparisons: [
        { storeId: "havan-marilia", storeName: "Havan Marília", priceCents: 28990, shippingCents: 0, condition: "Retirada grátis", verifiedAt: ago(now, 3), url: "https://www.havan.com.br/", comparable: true },
        { storeId: "amazon", storeName: "Amazon", priceCents: 31990, shippingCents: 0, condition: "Frete grátis", verifiedAt: ago(now, 40), url: null, comparable: true },
        { storeId: "mercadolivre", storeName: "Mercado Livre", priceCents: 32990, shippingCents: 1990, condition: "Frete R$ 19,90", verifiedAt: ago(now, 55), url: null, comparable: true },
      ],
    },
    {
      ...base,
      id: "offer-002",
      title: "São Paulo → Recife", imageUrl: null,
      categoryId: "viagens", categoryLabel: "Viagens", subcategoryLabel: "Passagens",
      storeId: "google-flights", storeName: "Azul", priceCents: 79800, priceUnit: "por pessoa",
      normalPriceCents: 115650, realDiscountPct: 31, announcedDiscountPct: null, merchantReferencePriceCents: null,
      score: 89, reason: "Ida e volta · 12 a 19/03/2027. Preço abaixo do histórico comparável.",
      conditions: ["Ida e volta", "12/03/2027–19/03/2027"], fulfillment: null,
      recipient: "both", monitorId: "m2", monitorName: "Viagem para o Nordeste",
      discoveredAt: ago(now, 60), verifiedAt: ago(now, 50),
      storeUrl: "https://www.google.com/travel/flights", ctaLabel: "Ver passagem",
      why: { summary: "Preço por pessoa 31% abaixo do normal para esta rota e datas, com as mesmas condições de bagagem.", evidence: [{ icon: "trending-down", title: "31% abaixo do normal" }, { icon: "wallet", title: "R$ 402,00 abaixo do seu limite" }] },
      scoreGroups: groupScore({ real_discount: 19, historic_low: 15, cross_store: 4, community: 4, seller: 10, reviews: 5, urgency: 0, criteria_fit: 10 }),
      history: [129900, 119900, 124000, 115650, 109900, 104900, 99900, 79800].map((p, i) => ({ date: new Date(now.getTime() - (28 - i * 4) * 24 * 60 * MIN), priceCents: p })),
      historySampleCount: 8, historySince: new Date(now.getTime() - 28 * 24 * 60 * MIN),
      criteria: [
        { key: "max_price_per_person", label: "Até R$ 1.200 por pessoa", expected: "R$ 1.200,00", observed: "R$ 798,00", result: "passed", required: true },
        { key: "max_stops", label: "Escalas", expected: "Sem limite", observed: "1 escala", result: "not_applicable", required: false },
      ],
      comparisons: [],
    },
    {
      ...base,
      id: "offer-003", monitorShared: false,
      title: "Combo de hambúrguer para 2", imageUrl: null,
      categoryId: "comida", categoryLabel: "Comida", subcategoryLabel: "Delivery",
      storeId: "promobit", storeName: "iFood (via Promobit)", priceCents: 4990, priceUnit: null,
      normalPriceCents: 6990, realDiscountPct: 29, announcedDiscountPct: null, merchantReferencePriceCents: null,
      score: 84, reason: "Entrega grátis e preço abaixo do normal. Exemplo histórico.",
      conditions: ["Entrega grátis"], fulfillment: "Entrega grátis",
      recipient: "self", monitorId: "m3", monitorName: "Delivery com desconto",
      discoveredAt: ago(now, 26 * 60), verifiedAt: ago(now, 26 * 60),
      storeUrl: "https://www.promobit.com.br/", ctaLabel: "Abrir no iFood",
      why: { summary: "Cupom com entrega grátis divulgado pela comunidade.", evidence: [{ icon: "truck", title: "Entrega grátis" }] },
      scoreGroups: groupScore({ real_discount: 18, historic_low: 4, cross_store: 4, community: 12, seller: 5, reviews: 5, urgency: 4, criteria_fit: 10 }),
      history: [], historySampleCount: 0, historySince: null,
      criteria: [{ key: "free_delivery", label: "Entrega grátis", expected: "Sim", observed: "Entrega grátis", result: "passed", required: true }],
      comparisons: [],
    },
    {
      ...base,
      id: "offer-004", monitorShared: false, monitorPaused: true,
      title: "Air fryer Mondial 4L", imageUrl: null,
      categoryId: "casa", categoryLabel: "Casa", subcategoryLabel: "Eletrodomésticos",
      storeId: "havan", storeName: "Havan", priceCents: 27990, priceUnit: null,
      normalPriceCents: null, realDiscountPct: null, announcedDiscountPct: 30, merchantReferencePriceCents: 39990,
      score: null, reason: "Dentro do seu limite de R$ 300. Ainda sem histórico suficiente para comparar.",
      conditions: ["12x sem juros"], fulfillment: null,
      recipient: "partner", monitorId: "m5", monitorName: "Air fryer",
      discoveredAt: ago(now, 3 * 24 * 60), verifiedAt: ago(now, 3 * 24 * 60),
      storeUrl: "https://www.havan.com.br/", ctaLabel: "Abrir na loja",
      why: { summary: "Está dentro do limite que vocês definiram. Ainda estamos acompanhando o preço deste produto.", evidence: [{ icon: "wallet", title: "R$ 20,10 abaixo do limite" }] },
      scoreGroups: [], history: [{ date: ago(now, 3 * 24 * 60), priceCents: 27990 }], historySampleCount: 1, historySince: ago(now, 3 * 24 * 60),
      criteria: [{ key: "max_total_price", label: "Até R$ 300", expected: "R$ 300,00", observed: "R$ 279,90", result: "passed", required: true }],
      comparisons: [],
    },
    {
      ...base,
      id: "offer-005", status: "expired", monitorShared: true,
      title: "Smart TV 50\" 4K", imageUrl: null,
      categoryId: "eletronicos", categoryLabel: "Eletrônicos", subcategoryLabel: "Computadores",
      storeId: "promobit", storeName: "Amazon (via Promobit)", priceCents: 199900, priceUnit: null,
      normalPriceCents: 259900, realDiscountPct: 23, announcedDiscountPct: 41, merchantReferencePriceCents: 339900,
      score: 81, reason: "Oferta encerrada. Último preço observado: R$ 1.999,00.",
      conditions: ["Frete grátis"], fulfillment: "Frete grátis",
      recipient: "both", monitorId: "m4", monitorName: "Monitor ultrawide",
      discoveredAt: ago(now, 5 * 24 * 60), verifiedAt: ago(now, 4 * 24 * 60),
      storeUrl: "https://www.promobit.com.br/", ctaLabel: "Consultar na loja",
      why: { summary: "Foi o menor preço em 30 dias enquanto esteve disponível.", evidence: [{ icon: "trending-down", title: "Menor preço em 30 dias" }] },
      scoreGroups: groupScore({ real_discount: 14, historic_low: 15, cross_store: 4, community: 13, seller: 10, reviews: 5, urgency: 0, criteria_fit: 10 }),
      history: [], historySampleCount: 0, historySince: null, criteria: [], comparisons: [],
    },
  ];
}

// ---------------------------------------------------------------- categorias
export function categoryTree(counts: Record<string, number>): CategoryNode[] {
  return CATEGORY_TREE.map((root) => ({
    id: root.id,
    name: root.name,
    icon: root.icon,
    parentId: null,
    schema: "product",
    custom: false,
    monitorCount: root.subcategories.reduce((a, s) => a + (counts[s.id] ?? 0), 0),
    children: root.subcategories.map((s) => ({ id: s.id, name: s.name, icon: root.icon, parentId: root.id, schema: s.schema, custom: false, monitorCount: counts[s.id] ?? 0, children: [] })),
  }));
}

// ---------------------------------------------------------------- notificações (decisões: limite 5, silêncio 22–08, urgente opt-in)
export const DEFAULT_SETTINGS: PersonalNotificationSettings = {
  enabled: true,
  maxFrequency: "per_monitor",
  digestTime: "20:00",
  dailyLimit: 5,
  quietHours: { enabled: true, start: "22:00", end: "08:00", allowUrgent: false },
  lockscreenDetails: true,
  mutedCategoryIds: [],
};

export function history(now: Date): NotificationHistoryItem[] {
  // sempre "hoje": no horário indicado se já passou; senão, minutos antes de agora (mantendo a ordem)
  const today = (h: number, m: number, fallbackMinutes: number) => {
    const d = new Date(now);
    d.setUTCHours(h + 3, m, 0, 0); // horário de Brasília (UTC−3)
    return d > now ? ago(now, fallbackMinutes) : d;
  };
  return [
    { id: "n1", type: "digest", title: "3 achados para vocês", preview: "Casa, Viagens e Comida", sentAt: today(18, 0, 1), recipient: "both", deliveryStatus: "sent", destination: "/resumos/digest-001", read: false },
    { id: "n2", type: "individual", title: "Panelas por R$ 289,90", preview: "23% abaixo do normal na Havan Marília.", sentAt: today(14, 32, 2), recipient: "both", deliveryStatus: "opened", destination: "/achados/offer-001", read: true },
    { id: "n3", type: "urgent", title: "Delivery com entrega grátis", preview: "29% abaixo do normal. Entrega grátis.", sentAt: today(12, 10, 3), recipient: "self", deliveryStatus: "sent", destination: "/achados/offer-003", read: false },
  ];
}

export function devices(now: Date): Device[] {
  return [
    { id: "d1", name: "Meu iPhone", platform: "ios", subscriptionStatus: "connected", lastSeenAt: now, isCurrent: true },
    { id: "d2", name: "Celular Android", platform: "android", subscriptionStatus: "disconnected", lastSeenAt: at("2026-11-20T15:00:00Z"), isCurrent: false },
  ];
}

export function health(now: Date, list: Store[], activeMonitors: number): HealthOverview {
  const monitored = list.filter((s) => s.supportStatus !== "unavailable" && !["azul", "decolar", "skyscanner"].includes(s.id));
  const sources = monitored.map((s) => ({
    storeId: s.id,
    sourceName: s.name,
    status: s.health,
    lastCheckedAt: s.lastVerifiedAt,
    nextCheckAt: s.lastVerifiedAt ? new Date(s.lastVerifiedAt.getTime() + 15 * MIN) : null,
    errorSummary: s.id === "havan-marilia" ? "Fonte ainda não configurada (faltam as chaves do Apify e da Anthropic)." : null,
  }));
  const failing = sources.filter((s) => s.status === "failing" || s.status === "quota_exceeded").length;
  const operational = sources.filter((s) => s.status === "healthy").length;
  return {
    overall: failing === 0 && operational === sources.length ? "healthy" : failing === sources.length ? "failing" : "degraded",
    lastRunAt: ago(now, 8),
    sourcesOperational: operational,
    sourcesTotal: sources.length,
    activeMonitors,
    failingSources: failing,
    sources,
    quotas: [
      { label: "Leitura de encartes (IA)", used: 0, limit: 3, unit: "US$", costUsd: 0 },
      { label: "Instagram da Havan (Apify)", used: 0, limit: 4.5, unit: "US$", costUsd: 0 },
      { label: "Consultas de passagens (SerpApi)", used: 0, limit: 250, unit: "consultas", costUsd: 0 },
      { label: "Minutos do GitHub Actions", used: 0, limit: null, unit: "min", costUsd: 0 },
    ],
    monthCostUsd: 0,
    // estado real hoje: o disparo a cada 15 min pelo banco aguarda o token do GitHub; roda a reserva de hora em hora
    schedulerDescription: "GitHub Actions de hora em hora (reserva). O disparo a cada 15 minutos aguarda configuração.",
  };
}

export const SCHEMA_KIND = SCHEMA_TO_CRITERIA_KIND;
export type { RootCategoryId };
