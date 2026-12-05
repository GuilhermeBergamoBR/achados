import { z } from "zod";

/** Ids dos adaptadores (fontes). Mantido em sincronia com apps/worker/src/sources/registry.ts. */
export const ADAPTER_IDS = [
  "promobit",
  "pelando",
  "havan_site",
  "havan_instagram",
  "mercadolivre",
  "amazon",
  "travelpayouts",
  "serpapi_flights",
  "google_flights",
  "serpapi_hotels",
  "melhores_destinos",
  "ifood",
  "generic",
] as const;
export type AdapterId = (typeof ADAPTER_IDS)[number];

/** Metadados de formulário (pt-BR) que a UI usa para gerar campos. */
export interface FieldMeta {
  label: string;
  help?: string;
  unit?: string;
  /** adaptadores capazes de avaliar este critério com dados reais */
  adapters: readonly AdapterId[] | "all";
  /** agrupamento visual no formulário */
  group?: string;
  /** widget sugerido quando o tipo não basta */
  widget?: "airport-list" | "date" | "date-range" | "time" | "chips" | "cep" | "money" | "percent" | "stars";
  /** pode ser marcado como obrigatório (filtro) em vez de preferência (peso) */
  can_be_required?: boolean;
}

export const criteriaRegistry = z.registry<FieldMeta>();

/** Anexa metadados ao campo (e os expõe também no JSON Schema). */
export function field<T extends z.ZodType>(schema: T, meta: FieldMeta): T {
  const withMeta = schema.meta({ ...meta, adapters: meta.adapters === "all" ? ["*"] : [...meta.adapters] }) as T;
  criteriaRegistry.add(withMeta, meta);
  return withMeta;
}

export const ALL_RETAIL: readonly AdapterId[] = [
  "promobit",
  "pelando",
  "havan_site",
  "havan_instagram",
  "mercadolivre",
  "amazon",
  "generic",
];
