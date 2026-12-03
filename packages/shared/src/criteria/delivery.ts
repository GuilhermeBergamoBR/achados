import { z } from "zod";
import { field } from "./meta.ts";
import { commonCriteriaShape } from "./common.ts";

const DELIVERY = ["ifood", "promobit", "pelando"] as const;

export const deliveryCriteriaShape = {
  cep: field(z.string().regex(/^\d{5}-?\d{3}$/).default("17500-000"), {
    label: "CEP de entrega",
    widget: "cep",
    adapters: ["ifood"],
    group: "Local",
  }),
  cuisines: field(z.array(z.string()).default([]), {
    label: "Tipos de cozinha",
    help: "Ex.: japonesa, pizza, hambúrguer.",
    widget: "chips",
    adapters: DELIVERY,
    group: "O quê",
  }),
  restaurants: field(z.array(z.string()).default([]), {
    label: "Restaurantes",
    widget: "chips",
    adapters: ["ifood"],
    group: "O quê",
  }),
  free_delivery: field(z.boolean().optional(), {
    label: "Entrega grátis",
    adapters: ["ifood"],
    can_be_required: true,
    group: "Condições",
  }),
  min_discount_pct: field(z.number().min(0).max(95).optional(), {
    label: "Desconto mínimo",
    unit: "%",
    widget: "percent",
    adapters: DELIVERY,
    can_be_required: true,
    group: "Condições",
  }),
  max_min_order: field(z.number().min(0).optional(), {
    label: "Pedido mínimo até",
    unit: "R$",
    widget: "money",
    adapters: ["ifood", "promobit", "pelando"],
    can_be_required: true,
    group: "Condições",
  }),
  max_delivery_minutes: field(z.number().int().min(10).max(180).optional(), {
    label: "Tempo máximo de entrega",
    unit: "min",
    adapters: ["ifood"],
    can_be_required: true,
    group: "Condições",
  }),
  min_restaurant_rating: field(z.number().min(0).max(5).optional(), {
    label: "Avaliação do restaurante (mín.)",
    widget: "stars",
    adapters: ["ifood"],
    can_be_required: true,
    group: "Condições",
  }),
  required: field(z.array(z.string()).default([]), { label: "Critérios obrigatórios", widget: "chips", adapters: "all" }),
} as const;
export const DeliveryCriteria = z.object(deliveryCriteriaShape);
export type DeliveryCriteria = z.infer<typeof DeliveryCriteria>;

/** Mercado: critérios comuns (preço, desconto real) bastam. */
export const GroceryCriteria = z.object(commonCriteriaShape);
export type GroceryCriteria = z.infer<typeof GroceryCriteria>;
