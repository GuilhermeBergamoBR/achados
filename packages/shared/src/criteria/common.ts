import { z } from "zod";
import { field, ALL_RETAIL } from "./meta.ts";

const money = (label: string, help?: string) =>
  field(z.number().positive().max(1_000_000).optional(), {
    label,
    help,
    unit: "R$",
    widget: "money",
    adapters: "all",
    can_be_required: true,
    group: "Preço e economia",
  });

/** Critérios válidos para qualquer categoria de compra. */
export const commonCriteriaShape = {
  max_total_price: money("Preço máximo total", "Preço + frete − cupom aplicável. Cashback não entra."),
  min_real_discount_pct: field(z.number().min(0).max(95).optional(), {
    label: "Desconto real mínimo",
    help: "Comparado com a mediana de 30 dias do nosso histórico (não com o preço \"de\" anunciado).",
    unit: "%",
    widget: "percent",
    adapters: "all",
    can_be_required: true,
    group: "Preço e economia",
  }),
  below_lowest_seen: field(z.boolean().optional(), {
    label: "Só abaixo do menor preço já visto",
    help: "Considera os últimos 90 dias e todas as lojas do mesmo produto.",
    adapters: "all",
    can_be_required: true,
    group: "Preço e economia",
  }),
  free_shipping: field(z.boolean().optional(), {
    label: "Frete grátis",
    adapters: ["promobit", "pelando", "mercadolivre", "amazon", "generic"],
    can_be_required: true,
    group: "Entrega",
  }),
  max_delivery_days: field(z.number().int().min(0).max(60).optional(), {
    label: "Prazo máximo de entrega",
    help: "Para o CEP da casa (17500-000).",
    unit: "dias",
    adapters: ["mercadolivre", "amazon", "generic"],
    can_be_required: true,
    group: "Entrega",
  }),
  store_pickup_marilia: field(z.boolean().optional(), {
    label: "Retirada na loja em Marília",
    adapters: ["havan_site", "havan_instagram"],
    can_be_required: true,
    group: "Entrega",
  }),
  min_rating: field(z.number().min(0).max(5).optional(), {
    label: "Avaliação mínima",
    unit: "★",
    widget: "stars",
    adapters: ["mercadolivre", "amazon", "generic"],
    can_be_required: true,
    group: "Qualidade e confiança",
  }),
  min_reviews: field(z.number().int().min(0).max(100_000).optional(), {
    label: "Nº mínimo de avaliações",
    adapters: ["mercadolivre", "amazon", "generic"],
    can_be_required: true,
    group: "Qualidade e confiança",
  }),
  official_store_only: field(z.boolean().optional(), {
    label: "Só loja oficial / vendedor bem avaliado",
    adapters: ["mercadolivre", "amazon", "havan_site", "havan_instagram"],
    can_be_required: true,
    group: "Qualidade e confiança",
  }),
  condition: field(z.enum(["new", "used", "any"]).default("new"), {
    label: "Condição",
    help: "Novo, usado ou tanto faz.",
    adapters: ["mercadolivre", "amazon", "generic"],
    can_be_required: true,
    group: "Qualidade e confiança",
  }),
  require_coupon: field(z.boolean().optional(), {
    label: "Só com cupom",
    adapters: ["promobit", "pelando"],
    group: "Condições da oferta",
  }),
  require_cashback: field(z.boolean().optional(), {
    label: "Só com cashback",
    adapters: ["pelando"],
    group: "Condições da oferta",
  }),
  min_interest_free_installments: field(z.number().int().min(1).max(24).optional(), {
    label: "Parcelas sem juros (mínimo)",
    unit: "x",
    adapters: ["havan_site", "mercadolivre", "amazon", "generic"],
    group: "Condições da oferta",
  }),
  preferred_brands: field(z.array(z.string().min(1).max(40)).max(20).optional(), {
    label: "Marcas de preferência",
    help: "Ofertas dessas marcas ganham pontos; as outras continuam aparecendo.",
    widget: "chips",
    adapters: "all",
    can_be_required: true,
    group: "Condições da oferta",
  }),
  avoid_brands: field(z.array(z.string().min(1).max(40)).max(20).optional(), {
    label: "Marcas que quero evitar",
    help: "Ofertas dessas marcas nunca são avisadas.",
    widget: "chips",
    adapters: "all",
    group: "Condições da oferta",
  }),
  /** chaves de critérios que funcionam como filtro (reprovam) em vez de peso */
  required: field(z.array(z.string()).default(["max_total_price", "condition"]), {
    label: "Critérios obrigatórios",
    help: "Os marcados aqui eliminam a oferta; os demais só influenciam a nota.",
    widget: "chips",
    adapters: "all",
  }),
} as const;

export const CommonCriteria = z.object(commonCriteriaShape);
export type CommonCriteria = z.infer<typeof CommonCriteria>;

export const RETAIL_ADAPTERS = ALL_RETAIL;
