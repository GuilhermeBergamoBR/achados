import { parseCriteria } from "@achados/shared";
import { describe, expect, it } from "vitest";
import { createMockServices } from "@/services/mock/mock-services";
import { SCHEMA_TO_CRITERIA_KIND, type Store } from "@/domain/types";
import {
  adaptToSchema,
  criteriaErrors,
  draftFromTemplate,
  emptyDraft,
  fieldsFor,
  isVisible,
  partialSupportWarnings,
  supportFor,
  supportMessage,
  TEMPLATES,
  validateStep,
  type TemplateId,
} from "@/domain/wizard";

const stores = async (): Promise<Store[]> =>
  createMockServices({ latencyMs: 0, storage: null, simulation: () => "normal", now: () => new Date("2026-12-03T17:00:00Z") }).stores.list();

describe("campos gerados dos schemas Zod", () => {
  it("produto: tipos e metadados pt-BR", () => {
    const f = Object.fromEntries(fieldsFor("product").map((x) => [x.key, x]));
    expect(f.max_total_price).toMatchObject({ kind: "money", label: "Preço máximo total", group: "Preço e economia", canBeRequired: true });
    expect(f.min_real_discount_pct?.kind).toBe("percent");
    expect(f.free_shipping?.kind).toBe("boolean");
    expect(f.condition).toMatchObject({ kind: "enum", options: ["new", "used", "any"] });
    expect(f.preferred_brands?.kind).toBe("tags");
    expect(f.required).toBeUndefined();
  });
  it("viagem: datas, aeroportos e visibilidade condicional", () => {
    const f = Object.fromEntries(fieldsFor("flight").map((x) => [x.key, x]));
    expect(f.origins).toMatchObject({ kind: "tags", widget: "airport-list" });
    expect(f.depart_date?.kind).toBe("date");
    expect(f.max_price_per_person?.kind).toBe("money");
    expect(isVisible(f.depart_date!, { date_mode: "flexible" })).toBe(false);
    expect(isVisible(f.window_start!, { date_mode: "flexible" })).toBe(true);
    expect(isVisible(f.return_date!, { date_mode: "fixed", round_trip: false })).toBe(false);
    expect(isVisible(f.budget_total!, {})).toBe(false);
  });
});

describe("suporte pelas lojas escolhidas", () => {
  it("cashback: nenhuma loja verifica; frete: só parte", async () => {
    const all = await stores();
    const chosen = all.filter((s) => ["havan", "promobit"].includes(s.id));
    const f = Object.fromEntries(fieldsFor("product").map((x) => [x.key, x]));
    const cash = supportFor(f.require_cashback!, chosen);
    expect(cash.supported).toBe(0);
    expect(supportMessage(f.require_cashback!, cash, false)).toBe("Nenhuma das lojas selecionadas permite verificar só com cashback.");
    const ship = supportFor(f.free_shipping!, chosen);
    expect(ship).toMatchObject({ supported: 1, total: 2 });
    expect(supportMessage(f.free_shipping!, ship, true)).toContain("Ofertas das demais lojas não poderão atender");
    expect(supportFor(f.max_total_price!, chosen).supported).toBe(2);
  });
  it("aviso na revisão para critério parcial", async () => {
    const d = { ...draftFromTemplate("panelas"), criteria: { max_total_price: 350, free_shipping: true } };
    expect(partialSupportWarnings(d, await stores()).join(" ")).toMatch(/Frete grátis: só/);
  });
});

describe("validação por etapa", () => {
  it("bloqueia o que falta e aceita o modelo completo", async () => {
    const all = await stores();
    const d = emptyDraft();
    expect(validateStep(2, d, all)).toBe("Escolha uma subcategoria.");
    expect(validateStep(3, { ...d, subcategoryId: "cozinha" }, all)).toBe("Preencha o nome do monitoramento.");
    expect(validateStep(4, { ...d, storeIds: ["loja-do-centro"] }, all)).toBe("Selecione pelo menos uma fonte disponível.");
    const t = draftFromTemplate("panelas");
    for (const s of [1, 2, 3, 4, 5, 6, 7] as const) expect(validateStep(s, t, all), `etapa ${s}`).toBeNull();
  });
  it("erros do Zod por campo", () => {
    const d = { ...draftFromTemplate("panelas"), criteria: { max_total_price: -5 } };
    expect(criteriaErrors(d)).toEqual({ max_total_price: "Valor abaixo do mínimo." });
  });
});

describe("modelos e troca de esquema", () => {
  it("modelos válidos no schema do motor; o de viagem só pede o que a pessoa precisa preencher", () => {
    for (const id of ["panelas", "delivery"] as TemplateId[]) {
      const d = draftFromTemplate(id);
      expect(parseCriteria(SCHEMA_TO_CRITERIA_KIND[d.schema], { ...d.criteria, required: d.required }).success, id).toBe(true);
    }
    const v = draftFromTemplate("viagem");
    expect(Object.keys(criteriaErrors(v))).toEqual(["destinations"]);
    // com o destino preenchido, o Zod passa a cobrar a janela de datas (regra de refinamento)
    expect(Object.keys(criteriaErrors({ ...v, criteria: { ...v.criteria, destinations: ["REC"] } }))).toEqual(["window_start"]);
  });
  it("trocar para um esquema diferente mantém só o compatível", () => {
    const d = { ...draftFromTemplate("panelas"), criteria: { max_total_price: 350, min_real_discount_pct: 20, preferred_brands: ["Tramontina"] }, required: ["max_total_price", "min_real_discount_pct"] };
    const r = adaptToSchema(d, "delivery");
    expect(r.schema).toBe("delivery");
    expect(Object.keys(r.criteria).sort()).toEqual(["max_total_price", "min_real_discount_pct", "preferred_brands"].filter((k) => fieldsFor("delivery").some((f) => f.key === k)).sort());
    expect(adaptToSchema(d, "product")).toBe(d);
  });
});
