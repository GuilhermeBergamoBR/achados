import { describe, expect, it } from "vitest";
import { alertDecision, computeRefs, evaluateOffer, type PricePoint, type PriceRefs } from "../src/index.ts";

const now = new Date("2026-12-03T15:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString();

const refs = (over: Partial<PriceRefs> = {}): PriceRefs => ({
  median30: 500,
  samples30: 10,
  min90: 450,
  samples90: 20,
  crossStoreMin: 480,
  crossStoreCount: 2,
  max15dBefore: 510,
  ...over,
});

describe("computeRefs", () => {
  it("mediana 30d, mínimo 90d e ignora o preço atual", () => {
    const h: PricePoint[] = [
      { price: 400, observed_at: daysAgo(80) },
      { price: 520, observed_at: daysAgo(20) },
      { price: 500, observed_at: daysAgo(10) },
      { price: 480, observed_at: daysAgo(5) },
      { price: 300, observed_at: daysAgo(0) }, // preço atual
    ];
    const r = computeRefs(h, now, { excludeSince: new Date(daysAgo(0.5)), otherStores: [{ price: 470 }, { price: 490 }] });
    expect(r.median30).toBe(500);
    expect(r.samples30).toBe(3);
    expect(r.min90).toBe(400);
    expect(r.crossStoreMin).toBe(470);
    expect(r.max15dBefore).toBe(500);
  });
});

describe("evaluateOffer", () => {
  const base = { title: "Air fryer Mondial 4L", price: 300, shipping_cost: 0 };

  it("desconto real forte passa e cita a mediana", () => {
    const r = evaluateOffer({ offer: base, refs: refs(), criteria: {}, sensitivity: "balanced", now });
    expect(r.realDiscountPct).toBe(40);
    expect(r.passed).toBe(true);
    expect(r.reason).toContain("−40% vs mediana 30d");
    expect(r.reason).toContain("menor preço em 90 dias");
  });

  it("≥40% abaixo de referência confirmada é urgente", () => {
    const r = evaluateOffer({ offer: base, refs: refs(), criteria: {}, sensitivity: "conservative", now });
    expect(r.urgent).toBe(true);
    expect(r.urgentReason).toBe("≥40% abaixo da referência");
  });

  it("preço normal não passa", () => {
    const r = evaluateOffer({ offer: { ...base, price: 495 }, refs: refs(), criteria: {}, sensitivity: "balanced", now });
    expect(r.passed).toBe(false);
    expect(r.urgent).toBe(false);
  });

  it("obrigatório reprovado é filtro, mesmo com score alto", () => {
    const r = evaluateOffer({ offer: base, refs: refs(), criteria: { max_total_price: 250, required: ["max_total_price"] }, sensitivity: "aggressive", now });
    expect(r.requiredFailed).toEqual(["max_total_price"]);
    expect(r.passed).toBe(false);
    expect(r.urgent).toBe(false);
  });

  it("critério de preferência só pesa", () => {
    const a = evaluateOffer({ offer: { ...base, price: 400 }, refs: refs(), criteria: { free_shipping: true, required: [] }, sensitivity: "balanced", now });
    const b = evaluateOffer({ offer: { ...base, price: 400, shipping_cost: 20 }, refs: refs(), criteria: { free_shipping: true, required: [] }, sensitivity: "balanced", now });
    expect(a.met).toContain("free_shipping");
    expect(b.failed).toContain("free_shipping");
    expect(a.score).toBeGreaterThan(b.score);
  });

  it("detecta preço \"de\" inflado", () => {
    const r = evaluateOffer({ offer: { ...base, price: 480, list_price: 999 }, refs: refs(), criteria: {}, sensitivity: "balanced", now });
    expect(r.flags).toContain("preco_de_inflado");
    expect(r.reason).toContain("inflado");
  });

  it("detecta preço que subiu antes da promoção", () => {
    const r = evaluateOffer({ offer: { ...base, price: 490 }, refs: refs({ max15dBefore: 650 }), criteria: {}, sensitivity: "balanced", now });
    expect(r.flags).toContain("subiu_antes_da_promo");
  });

  it("sem histórico, o \"de\" vale pela metade", () => {
    const noHist = refs({ median30: null, samples30: 0, min90: null, samples90: 0, crossStoreMin: null, crossStoreCount: 0, max15dBefore: null });
    const r = evaluateOffer({ offer: { ...base, price: 300, list_price: 600 }, refs: noHist, criteria: {}, sensitivity: "balanced", now });
    expect(r.breakdown.real_discount).toBe(12.5);
    expect(r.urgent).toBe(false);
  });

  it("sinal da comunidade aumenta a nota", () => {
    const quiet = evaluateOffer({ offer: { ...base, price: 420 }, refs: refs(), criteria: {}, sensitivity: "balanced", now });
    const hot = evaluateOffer({ offer: { ...base, price: 420, community: { temperature: 900 } }, refs: refs(), criteria: {}, sensitivity: "balanced", now });
    expect(hot.score).toBeGreaterThan(quiet.score);
    expect(hot.reason).toContain("900° no Pelando");
  });

  it("relatos de \"preço subiu\" derrubam a nota", () => {
    const r = evaluateOffer({ offer: { ...base, price: 420, community: { temperature: 900, price_up_reports: 3 } }, refs: refs(), criteria: {}, sensitivity: "balanced", now });
    expect(r.flags).toContain("comunidade_preco_subiu");
  });

  it("sensibilidade muda o limiar e o ajuste por feedback soma", () => {
    const args = { offer: { ...base, price: 430 }, refs: refs(), criteria: {}, now };
    const s = evaluateOffer({ ...args, sensitivity: "balanced" }).score;
    expect(evaluateOffer({ ...args, sensitivity: "aggressive" }).threshold).toBe(48);
    expect(evaluateOffer({ ...args, sensitivity: "balanced", thresholdAdjust: 5 }).threshold).toBe(65);
    expect(s).toBeGreaterThan(0);
  });

  it("condição: usado no título reprova quando pede novo", () => {
    const r = evaluateOffer({ offer: { ...base, title: "iPhone 13 usado vitrine" }, refs: refs(), criteria: { condition: "new" }, sensitivity: "balanced", now });
    expect(r.requiredFailed).toContain("condition");
  });
});

describe("alertDecision (anti-spam)", () => {
  const s = {
    passed: true,
    urgent: false,
    total: 100,
    lastAlertPrice: null,
    watchLastAlertAt: null,
    cooldownMinutes: 360,
    baselineUntil: null,
    sourceFirstRun: false,
    now,
  };
  it("alerta normal", () => expect(alertDecision(s).alert).toBe(true));
  it("partida a frio do monitoramento", () => expect(alertDecision({ ...s, baselineUntil: new Date(now.getTime() + 1000) }).alert).toBe(false));
  it("urgente fura a partida a frio do monitoramento", () =>
    expect(alertDecision({ ...s, urgent: true, baselineUntil: new Date(now.getTime() + 1000) }).alert).toBe(true));
  it("partida a frio da fonte é sempre silenciosa", () => expect(alertDecision({ ...s, urgent: true, sourceFirstRun: true }).alert).toBe(false));
  it("só realerta se cair ≥5%", () => {
    expect(alertDecision({ ...s, lastAlertPrice: 104 }).alert).toBe(false);
    expect(alertDecision({ ...s, lastAlertPrice: 106 }).alert).toBe(true);
  });
  it("cool-down por monitoramento", () => {
    expect(alertDecision({ ...s, watchLastAlertAt: new Date(now.getTime() - 60 * 60_000) }).alert).toBe(false);
    expect(alertDecision({ ...s, urgent: true, watchLastAlertAt: new Date(now.getTime() - 60 * 60_000) }).alert).toBe(true);
  });
});

describe("resultado por critério (contrato v2)", () => {
  it("esperado × observado, 5 estados, obrigatórios primeiro", async () => {
    const { evaluateOffer } = await import("../src/index.ts");
    const r = evaluateOffer({
      offer: { title: "Jogo de panelas", price: 289.9, shipping_cost: 0, rating: 4.8, review_count: 312, local_store: true } as never,
      refs: { median30: 376.5, samples30: 5, min90: 349.9, samples90: 8, crossStoreMin: null, crossStoreCount: 0, max15dBefore: null } as never,
      criteria: { max_total_price: 350, min_real_discount_pct: 20, min_interest_free_installments: 6, preferred_brands: ["Tramontina"], required: ["max_total_price", "min_real_discount_pct"] },
      sensitivity: "balanced",
      now: new Date("2026-12-03T17:00:00Z"),
    });
    const byKey = Object.fromEntries(r.criteriaResults.map((c) => [c.key, c]));
    expect(r.criteriaResults.slice(0, 2).map((c) => c.required)).toEqual([true, true]);
    const { formatBRL } = await import("../src/index.ts");
    expect(byKey.max_total_price).toMatchObject({ label: "Preço máximo total", expected: formatBRL(350), observed: formatBRL(289.9), result: "passed", required: true });
    expect(byKey.min_real_discount_pct).toMatchObject({ expected: "20%", result: "passed" });
    expect(byKey.min_interest_free_installments).toMatchObject({ result: "unknown", observed: null });
    // título sem marca e oferta sem campo de marca: não dá para saber
    expect(byKey.preferred_brands).toMatchObject({ result: "unknown", expected: "Tramontina" });
  });

  it("critério que o motor não avalia aparece como não suportado, nunca como cumprido", async () => {
    const { evaluateOffer } = await import("../src/index.ts");
    const r = evaluateOffer({
      offer: { title: "Hotel em Salvador", price: 500 } as never,
      refs: { median30: null, samples30: 0, min90: null, samples90: 0, crossStoreMin: null, crossStoreCount: 0, max15dBefore: null } as never,
      criteria: { min_stars: 4, required: [] },
      criteriaKind: "hotel",
      sensitivity: "balanced",
      now: new Date("2026-12-03T17:00:00Z"),
    });
    expect(r.criteriaResults.find((c) => c.key === "min_stars")).toMatchObject({ result: "unsupported" });
  });
});

describe("critérios de marca", () => {
  const now = new Date("2026-12-05T12:00:00Z");
  const ev = (offer: { title: string; brand?: string | null }, criteria: Record<string, unknown>) =>
    evaluateOffer({ offer: { price: 300, shipping_cost: 0, ...offer }, refs: refs(), criteria: { required: [], ...criteria }, sensitivity: "balanced", now });

  it("marca de preferência: pela marca, pelo título, ou desconhecida", () => {
    expect(ev({ title: "Air fryer 4L", brand: "Philips Walita" }, { preferred_brands: ["philips"] }).met).toContain("preferred_brands");
    expect(ev({ title: "Fritadeira Mondial Família 4L" }, { preferred_brands: ["Mondial"] }).met).toContain("preferred_brands");
    expect(ev({ title: "Air fryer 4L", brand: "Britânia" }, { preferred_brands: ["Mondial"] }).failed).toContain("preferred_brands");
    const unk = ev({ title: "Air fryer 4L" }, { preferred_brands: ["Mondial"] });
    expect(unk.criteriaResults.find((x) => x.key === "preferred_brands")?.result).toBe("unknown");
    // não obrigatória: não bloqueia; obrigatória: bloqueia
    expect(ev({ title: "Air fryer", brand: "Britânia" }, { preferred_brands: ["Mondial"] }).requiredFailed).toEqual([]);
    expect(ev({ title: "Air fryer", brand: "Britânia" }, { preferred_brands: ["Mondial"], required: ["preferred_brands"] }).requiredFailed).toEqual(["preferred_brands"]);
  });

  it("marca evitada nunca é avisada (sem acento/maiúscula), e marca desconhecida não bloqueia", () => {
    const r = ev({ title: "Air fryer Britânia BFR38", brand: null }, { avoid_brands: ["britania"] });
    expect(r.requiredFailed).toEqual(["avoid_brands"]);
    expect(r.passed).toBe(false);
    expect(r.criteriaResults.find((x) => x.key === "avoid_brands")?.result).toBe("failed");
    expect(ev({ title: "Air fryer Mondial", brand: "Mondial" }, { avoid_brands: ["Britânia"] }).met).toContain("avoid_brands");
    expect(ev({ title: "Air fryer 4L" }, { avoid_brands: ["Britânia"] }).requiredFailed).toEqual([]);
    // "LG" não casa com "lgbt" nem com parte de palavra
    expect(ev({ title: "Monitor Algum 24" }, { avoid_brands: ["LG"] }).requiredFailed).toEqual([]);
  });
});

describe("critérios de voo e delivery", () => {
  const flight = {
    title: "Voo GRU → SSA",
    price: 1280, // total, 2 pessoas
    attributes: {
      flight: { origin: "GRU", destination: "SSA", depart_date: "2027-02-10", return_date: "2027-02-17", passengers: 2, adults: 2, cabin: "economy", stops: 0, duration_min: 140, max_layover_min: 0, airlines: ["LATAM"], airline_codes: ["LA"] },
    },
  };
  const crit = { origins: ["GRU", "CGH"], destinations: ["SSA"], round_trip: true, date_mode: "fixed", depart_date: "2027-02-10", return_date: "2027-02-17", adults: 2, children: 0, max_stops: 0, max_price_per_person: 700, airlines_exclude: ["Azul"], required: ["max_price_per_person", "max_stops"] };
  const run = (offer: object, criteria: Record<string, unknown>, kind: "flight" | "delivery" = "flight") =>
    evaluateOffer({ offer: offer as never, refs: refs(), criteria, sensitivity: "aggressive", criteriaKind: kind, now: new Date("2026-12-05T12:00:00Z") });

  it("preço por pessoa = total ÷ passageiros; rota, datas, escalas e companhia avaliadas", () => {
    const r = run(flight, crit);
    expect(r.requiredFailed).toEqual([]);
    const byKey = Object.fromEntries(r.criteriaResults.map((c) => [c.key, c]));
    expect(byKey.max_price_per_person).toMatchObject({ result: "passed", observed: expect.stringMatching(/640/) });
    expect(byKey.max_stops).toMatchObject({ result: "passed", observed: "Direto" });
    expect(byKey.origins?.result).toBe("passed");
    expect(byKey.airlines_exclude?.result).toBe("passed");
    expect(r.criteriaResults.some((c) => c.result === "unsupported")).toBe(false);
  });

  it("acima do preço por pessoa ou com escala: falha o obrigatório", () => {
    expect(run({ ...flight, price: 1600 }, crit).requiredFailed).toContain("max_price_per_person");
    const withStop = { ...flight, attributes: { flight: { ...flight.attributes.flight, stops: 1 } } };
    expect(run(withStop, crit).requiredFailed).toContain("max_stops");
  });

  it("companhia evitada falha", () => {
    const azul = { ...flight, attributes: { flight: { ...flight.attributes.flight, airlines: ["Azul"], airline_codes: ["AD"] } } };
    expect(run(azul, crit).failed).toContain("airlines_exclude");
  });

  it("promoção editorial (por pessoa) sem dados do voo: preço avaliado, resto não dá para saber", () => {
    const md = { title: "Voos para Salvador a partir de R$ 583", price: 583, attributes: { price_basis: "per_person" } };
    const r = run(md, crit);
    const byKey = Object.fromEntries(r.criteriaResults.map((c) => [c.key, c.result]));
    expect(byKey.max_price_per_person).toBe("passed");
    expect(byKey.max_stops).toBe("unknown");
    expect(r.requiredFailed).toEqual(["max_stops"]);
  });

  it("delivery: valor do pedido, entrega grátis e desconto", () => {
    const r = run({ title: "Cupom iFood pizza", price: 40, list_price: 80, shipping_cost: 0 }, { max_order_total: 50, free_delivery: true, min_discount_pct: 30, required: ["max_order_total"] }, "delivery");
    expect(r.requiredFailed).toEqual([]);
    expect(r.met).toEqual(expect.arrayContaining(["max_order_total", "free_delivery", "min_discount_pct"]));
  });
});
