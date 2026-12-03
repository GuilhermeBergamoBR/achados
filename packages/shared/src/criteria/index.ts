import { z } from "zod";
import { CommonCriteria } from "./common.ts";
import { FlightCriteria, PackageCriteria, HotelCriteria } from "./travel.ts";
import { DeliveryCriteria, GroceryCriteria } from "./delivery.ts";

export * from "./meta.ts";
export * from "./common.ts";
export * from "./travel.ts";
export * from "./delivery.ts";

/** Chave em categories.criteria_kind → schema dos critérios do monitoramento. */
export const criteriaSchemas = {
  common: CommonCriteria,
  flight: FlightCriteria,
  package: PackageCriteria,
  hotel: HotelCriteria,
  delivery: DeliveryCriteria,
  grocery: GroceryCriteria,
} as const;
export type CriteriaKind = keyof typeof criteriaSchemas;
export const CRITERIA_KINDS = Object.keys(criteriaSchemas) as CriteriaKind[];

export function parseCriteria(kind: string, value: unknown) {
  const schema = criteriaSchemas[(kind as CriteriaKind) in criteriaSchemas ? (kind as CriteriaKind) : "common"];
  return schema.safeParse(value ?? {});
}

/**
 * JSON Schema (draft 2020-12) com os metadados pt-BR em cada propriedade
 * (label, help, unit, adapters, group, widget, can_be_required). A UI gera o formulário daqui.
 */
export function criteriaJsonSchema(kind: CriteriaKind) {
  return z.toJSONSchema(criteriaSchemas[kind], { io: "input", unrepresentable: "any" });
}
