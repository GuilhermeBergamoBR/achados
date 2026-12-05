/**
 * Regras puras do assistente de monitoramento (screens §8). O formulário de critérios é GERADO a partir
 * dos schemas Zod de packages/shared (JSON Schema + metadados pt-BR: label, help, unit, group, widget,
 * adapters, can_be_required); aqui só decidimos visibilidade, suporte pelas lojas e validação por etapa.
 */
import { criteriaJsonSchema, parseCriteria } from "@achados/shared";
import { findSubcategory, type CategoryDef } from "./categories";
import type { CategorySchema, MonitorDraft, Store } from "./types";
import { SCHEMA_TO_CRITERIA_KIND } from "./types";

export const WIZARD_STEPS = ["Categoria", "Subcategoria", "Busca", "Lojas", "Critérios", "Destinatários", "Revisão"] as const;
export type WizardStep = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export function emptyDraft(): MonitorDraft {
  return {
    id: null,
    name: "",
    categoryId: "casa",
    subcategoryId: "",
    schema: "product",
    query: "",
    description: "",
    storeIds: [],
    criteria: {},
    required: [],
    recipient: "both",
    frequency: { mode: "instant", intervalHours: null, dailyTime: null, dailyLimit: null },
  };
}

/** Modelos do onboarding (screens §4): preenchem um rascunho revisável, nunca ativam sozinhos. */
export const TEMPLATES = {
  panelas: {
    title: "Panelas para casa",
    description: "Jogos de panelas com preço abaixo do normal e até R$ 350.",
    draft: { name: "Panelas para casa", categoryId: "casa", subcategoryId: "cozinha", schema: "product", query: "Jogo de panelas", storeIds: ["havan", "havan-marilia", "promobit"], criteria: { max_total_price: 350, min_real_discount_pct: 20 }, required: ["max_total_price"] },
  },
  viagem: {
    title: "Uma viagem a dois",
    description: "Passagens para viajar pagando menos.",
    draft: { name: "Uma viagem a dois", categoryId: "viagens", subcategoryId: "passagens", schema: "flight", query: "Passagens", storeIds: ["promobit"], criteria: { origins: ["GRU", "CGH"], adults: 2, date_mode: "flexible", round_trip: true }, required: ["max_price_per_person"] },
  },
  delivery: {
    title: "Delivery que compensa",
    description: "Ofertas com entrega grátis.",
    draft: { name: "Delivery que compensa", categoryId: "comida", subcategoryId: "delivery", schema: "delivery", query: "Delivery com entrega grátis", storeIds: ["promobit"], criteria: { free_delivery: true, city: "Marília – SP", cep: "17500-000" }, required: ["free_delivery"] },
  },
} as const satisfies Record<string, { title: string; description: string; draft: Partial<MonitorDraft> }>;
export type TemplateId = keyof typeof TEMPLATES;

export function draftFromTemplate(id: TemplateId): MonitorDraft {
  const t = TEMPLATES[id].draft;
  return { ...emptyDraft(), ...t, storeIds: [...t.storeIds], criteria: { ...t.criteria }, required: [...t.required] } as MonitorDraft;
}

// ---------------------------------------------------------------- campos dinâmicos
export interface FieldDef {
  key: string;
  label: string;
  help?: string;
  unit?: string;
  group: string;
  widget?: string;
  canBeRequired: boolean;
  /** "*" = qualquer fonte */
  adapters: string[];
  kind: "money" | "percent" | "number" | "boolean" | "enum" | "tags" | "date" | "text";
  min?: number;
  max?: number;
  integer?: boolean;
  options?: string[];
  defaultValue?: unknown;
}

interface JsonProp {
  type?: string | string[];
  enum?: string[];
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  items?: { type?: string };
  default?: unknown;
  pattern?: string;
  label?: string;
  help?: string;
  unit?: string;
  group?: string;
  widget?: string;
  can_be_required?: boolean;
  adapters?: string[];
}

/** Campos que não aparecem como controle (internos ou tratados em outra etapa). */
const HIDDEN = new Set(["required"]);

export function fieldsFor(schema: CategorySchema): FieldDef[] {
  const js = criteriaJsonSchema(SCHEMA_TO_CRITERIA_KIND[schema]) as { properties: Record<string, JsonProp> };
  return Object.entries(js.properties)
    .filter(([k]) => !HIDDEN.has(k))
    .map(([key, p]) => {
      const t = Array.isArray(p.type) ? p.type.find((x) => x !== "null") : p.type;
      const kind: FieldDef["kind"] =
        p.widget === "money" ? "money" : p.widget === "percent" ? "percent" : p.enum ? "enum" : t === "boolean" ? "boolean" : t === "array" ? "tags" : p.widget === "date" || p.pattern?.includes("\\d{4}-") ? "date" : t === "number" || t === "integer" ? "number" : "text";
      return {
        key,
        label: p.label ?? key,
        help: p.help,
        unit: p.unit,
        group: p.group ?? "Outros",
        widget: p.widget,
        canBeRequired: !!p.can_be_required,
        adapters: p.adapters ?? ["*"],
        kind,
        min: p.minimum ?? p.exclusiveMinimum,
        max: p.maximum,
        integer: t === "integer",
        options: p.enum,
        defaultValue: p.default,
      };
    });
}

/** Opções de enum em pt-BR. */
export const ENUM_LABELS: Record<string, Record<string, string>> = {
  condition: { new: "Novo", used: "Usado", any: "Tanto faz" },
  cabin: { economy: "Econômica", premium_economy: "Econômica premium", business: "Executiva", first: "Primeira classe" },
  date_mode: { fixed: "Datas exatas", flexible: "Datas flexíveis" },
  board: { room_only: "Só hospedagem", breakfast: "Café da manhã", half_board: "Meia pensão", full_board: "Pensão completa", all_inclusive: "All inclusive" },
};

/** Campos que só fazem sentido conforme outros valores (sem campos irrelevantes, screens §8.5). */
export function isVisible(f: FieldDef, values: Record<string, unknown>): boolean {
  const flexible = (values.date_mode ?? "flexible") === "flexible";
  const roundTrip = values.round_trip !== false;
  switch (f.key) {
    case "depart_date":
      return !flexible;
    case "return_date":
      return !flexible && roundTrip;
    case "window_start":
    case "window_end":
    case "nights_min":
    case "nights_max":
      return flexible;
    // orçamento total é avançado: o design usa preço por pessoa
    case "budget_total":
      return false;
    default:
      return true;
  }
}

export interface Support {
  /** quantas fontes escolhidas (utilizáveis) verificam o critério */
  supported: number;
  total: number;
  names: string[];
}

/** Quantas das lojas escolhidas conseguem verificar cada critério (vem do backend: store.supportedCriteria). */
export function supportFor(f: FieldDef, stores: Store[]): Support {
  const usable = stores.filter((s) => s.supportStatus !== "unavailable");
  const ok = usable.filter((s) => f.adapters.includes("*") || s.supportedCriteria.includes(f.key));
  return { supported: ok.length, total: usable.length, names: ok.map((s) => s.name) };
}

export function supportMessage(f: FieldDef, s: Support, required: boolean): string | null {
  if (s.total === 0) return null;
  if (s.supported === 0) return `Nenhuma das lojas selecionadas permite verificar ${f.label.toLowerCase()}.`;
  if (s.supported < s.total) {
    const base = `Disponível em ${s.supported} das ${s.total} lojas selecionadas.`;
    return required ? `${base} Ofertas das demais lojas não poderão atender a esse critério.` : base;
  }
  return null;
}

export const hasValue = (v: unknown) => v !== undefined && v !== null && v !== "" && v !== false && !(Array.isArray(v) && v.length === 0);

/** Validação por etapa: mensagem pt-BR do primeiro problema, ou null. */
export function validateStep(step: WizardStep, d: MonitorDraft, stores: Store[], tree?: CategoryDef[]): string | null {
  switch (step) {
    case 1:
      return d.categoryId ? null : "Escolha uma categoria.";
    case 2:
      return findSubcategory(d.subcategoryId, tree) ? null : "Escolha uma subcategoria.";
    case 3:
      if (!d.name.trim()) return "Preencha o nome do monitoramento.";
      if (d.name.trim().length > 60) return "O nome pode ter até 60 caracteres.";
      if (!d.query.trim()) return "Conte o que devemos procurar.";
      return null;
    case 4:
      return stores.some((s) => d.storeIds.includes(s.id) && s.supportStatus !== "unavailable") ? null : "Selecione pelo menos uma fonte disponível.";
    case 5: {
      const r = criteriaErrors(d);
      return Object.keys(r).length ? "Confira os critérios destacados." : null;
    }
    default:
      return null;
  }
}

/** Erros por campo vindos do Zod (mensagens em pt-BR). */
export function criteriaErrors(d: MonitorDraft): Record<string, string> {
  const clean = Object.fromEntries(Object.entries(d.criteria).filter(([, v]) => v !== "" && v !== null && v !== undefined));
  const r = parseCriteria(SCHEMA_TO_CRITERIA_KIND[d.schema], { ...clean, required: d.required });
  if (r.success) return {};
  const out: Record<string, string> = {};
  for (const i of r.error.issues) {
    const key = String(i.path[0] ?? "_");
    if (out[key]) continue;
    out[key] = i.code === "too_small" ? "Valor abaixo do mínimo." : i.code === "too_big" ? "Valor acima do máximo." : i.code === "invalid_format" || i.code === "invalid_type" ? "Formato inválido." : i.message;
  }
  return out;
}

/** Ao trocar de subcategoria/esquema, mantém só o que é compatível com o novo formulário. */
export function adaptToSchema(d: MonitorDraft, schema: CategorySchema): MonitorDraft {
  if (d.schema === schema) return d;
  const keys = new Set(fieldsFor(schema).map((f) => f.key));
  return {
    ...d,
    schema,
    criteria: Object.fromEntries(Object.entries(d.criteria).filter(([k]) => keys.has(k))),
    required: d.required.filter((k) => keys.has(k)),
  };
}

/** Critérios configurados que nem todas as lojas verificam (aviso da revisão). */
export function partialSupportWarnings(d: MonitorDraft, stores: Store[]): string[] {
  const chosen = stores.filter((s) => d.storeIds.includes(s.id));
  return fieldsFor(d.schema)
    .filter((f) => hasValue(d.criteria[f.key]))
    .map((f) => ({ f, s: supportFor(f, chosen) }))
    .filter(({ s }) => s.supported < s.total)
    .map(({ f, s }) => (s.supported === 0 ? `${f.label}: nenhuma loja selecionada verifica.` : `${f.label}: só ${s.names.join(", ")}.`));
}

export const draftKey = (memberId: string, monitorId: string | null) => `achados-rascunho-${memberId}-${monitorId ?? "novo"}`;
