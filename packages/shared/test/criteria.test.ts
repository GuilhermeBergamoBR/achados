import { describe, expect, it } from "vitest";
import { CRITERIA_KINDS, criteriaJsonSchema, parseCriteria, PushPayload, PUSH_PAYLOAD_MAX_BYTES, DeepLinks } from "../src/index.ts";

describe("critérios", () => {
  it("todo tipo gera JSON Schema com metadados pt-BR", () => {
    for (const k of CRITERIA_KINDS) {
      const js = criteriaJsonSchema(k) as { properties: Record<string, { label?: string; adapters?: string[] }> };
      const props = Object.values(js.properties);
      expect(props.length).toBeGreaterThan(3);
      for (const p of props) {
        expect(p.label, k).toBeTruthy();
        expect(Array.isArray(p.adapters)).toBe(true);
      }
    }
  });

  it("comum: defaults e validação", () => {
    const r = parseCriteria("common", { max_total_price: 300 });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toMatchObject({ condition: "new", required: ["max_total_price", "condition"] });
    expect(parseCriteria("common", { max_total_price: -1 }).success).toBe(false);
  });

  it("voo: padrão GRU+CGH, 2 adultos; datas flexíveis exigem janela", () => {
    const ok = parseCriteria("flight", { destinations: ["LIS"], window_start: "2027-03-01", window_end: "2027-04-30", nights_min: 7, nights_max: 12 });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data).toMatchObject({ origins: ["GRU", "CGH"], adults: 2 });
    expect(parseCriteria("flight", { destinations: ["LIS"] }).success).toBe(false);
    expect(parseCriteria("flight", { destinations: ["lisboa"], date_mode: "fixed", depart_date: "2027-03-01" }).success).toBe(false);
  });

  it("delivery: CEP padrão de Marília", () => {
    const r = parseCriteria("delivery", {});
    expect(r.success && r.data).toMatchObject({ cep: "17500-000" });
  });

  it("tipo desconhecido cai no comum", () => expect(parseCriteria("xyz", {}).success).toBe(true));
});

describe("payload do push", () => {
  it("cabe no limite e valida", () => {
    const p = PushPayload.parse({
      v: 1,
      title: "Air fryer Mondial 4L por R$ 299",
      body: "R$ 299 · −32% vs mediana 30d · menor preço em 90 dias · 412° no Pelando",
      url: DeepLinks.match("8d1c6c58-1111-4111-8111-111111111111", "8d1c6c58-2222-4222-8222-222222222222"),
      image: "https://i.promobit.com.br/x.jpg",
      tag: "w:abc",
      nid: "8d1c6c58-2222-4222-8222-222222222222",
      kind: "match",
      actions: [
        { action: "up", title: "👍" },
        { action: "down", title: "👎" },
        { action: "open", title: "Abrir" },
      ],
      ts: Date.now(),
    });
    expect(new TextEncoder().encode(JSON.stringify(p)).length).toBeLessThan(PUSH_PAYLOAD_MAX_BYTES);
  });
});
