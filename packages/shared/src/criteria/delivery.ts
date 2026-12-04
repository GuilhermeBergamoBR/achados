import { z } from "zod";
import { field } from "./meta.ts";
import { commonCriteriaShape } from "./common.ts";

const DELIVERY = ["ifood", "promobit", "pelando"] as const;

export const deliveryCriteriaShape = {
  city: field(z.string().min(2).max(60).default("Marília – SP"), {
    label: "Cidade",
    adapters: ["ifood", "promobit", "pelando"],
    group: "Onde entregar",
  }),
  cep: field(z.string().regex(/^\d{5}-?\d{3}$/).default("17500-000"), {
    label: "CEP de entrega",
    widget: "cep",
    adapters: ["ifood"],
    group: "Onde entregar",
  }),
  cuisines: field(z.array(z.string()).default([]), {
    label: "Tipos de cozinha",
    help: "Ex.: japonesa, pizza, hambúrguer.",
    widget: "chips",
    adapters: DELIVERY,
    group: "Preferências",
  }),
  restaurants: field(z.array(z.string()).default([]), {
    label: "Restaurantes",
    widget: "chips",
    adapters: ["ifood"],
    group: "Preferências",
  }),
  free_delivery: field(z.boolean().optional(), {
    label: "Entrega grátis",
    adapters: ["ifood", "promobit", "pelando"],
    can_be_required: true,
    group: "Preço e economia",
  }),
  min_discount_pct: field(z.number().min(0).max(95).optional(), {
    label: "Desconto mínimo",
    unit: "%",
    widget: "percent",
    adapters: DELIVERY,
    can_be_required: true,
    group: "Preço e economia",
  }),
  max_order_total: field(z.number().positive().max(10_000).optional(), {
    label: "Valor máximo do pedido",
    help: "Incluindo taxas e entrega.",
    unit: "R$",
    widget: "money",
    adapters: ["ifood", "promobit", "pelando"],
    can_be_required: true,
    group: "Preço e economia",
  }),
  max_min_order: field(z.number().min(0).optional(), {
    label: "Pedido mínimo até",
    unit: "R$",
    widget: "money",
    adapters: ["ifood", "promobit", "pelando"],
    can_be_required: true,
    group: "Preferências",
  }),
  max_delivery_minutes: field(z.number().int().min(10).max(180).optional(), {
    label: "Tempo máximo de entrega",
    unit: "min",
    adapters: ["ifood"],
    can_be_required: true,
    group: "Preferências",
  }),
  min_restaurant_rating: field(z.number().min(0).max(5).optional(), {
    label: "Avaliação do restaurante (mín.)",
    widget: "stars",
    adapters: ["ifood"],
    can_be_required: true,
    group: "Preferências",
  }),
  required: field(z.array(z.string()).default([]), { label: "Critérios obrigatórios", widget: "chips", adapters: "all" }),
} as const;
export const DeliveryCriteria = z.object(deliveryCriteriaShape);
export type DeliveryCriteria = z.infer<typeof DeliveryCriteria>;

/** Mercado: critérios comuns (preço, desconto real) bastam. */
export const GroceryCriteria = z.object(commonCriteriaShape);
export type GroceryCriteria = z.infer<typeof GroceryCriteria>;
