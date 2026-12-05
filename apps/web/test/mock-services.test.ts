import { afterEach, describe, expect, it, vi } from "vitest";
import { createMockServices } from "@/services/mock/mock-services";
import type { SimulationState } from "@/services/simulation";
import { NotAvailableError, NotFoundError, OfflineError, ServiceError } from "@/services/types";
import { DEFAULT_FEED_FILTERS, type MonitorDraft } from "@/domain/types";

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}
const NOW = new Date("2026-12-03T17:35:00Z");
const make = (sim: SimulationState = "normal", storage = memoryStorage()) => createMockServices({ latencyMs: 0, now: () => NOW, storage, simulation: () => sim });

const draft = (over: Partial<MonitorDraft> = {}): MonitorDraft => ({
  id: null, name: "Air fryer nova", categoryId: "casa", subcategoryId: "eletrodomesticos", schema: "product", query: "air fryer",
  description: "", storeIds: ["havan"], criteria: { max_total_price: 400 }, required: ["max_total_price"], recipient: "both",
  frequency: { mode: "instant", intervalHours: null, dailyTime: null, dailyLimit: null }, ...over,
});

afterEach(() => vi.useRealTimers());

describe("mock: dados do screens.md", () => {
  it("feed com os achados de demonstração, mais recentes primeiro", async () => {
    const page = await make().offers.feed(DEFAULT_FEED_FILTERS);
    expect(page.items[0]!.id).toBe("offer-001");
    expect(page.items.find((o) => o.id === "offer-001")).toMatchObject({ priceCents: 28990, normalPriceCents: 37650, realDiscountPct: 23, announcedDiscountPct: 36, score: 92 });
    expect(page.items.find((o) => o.id === "offer-004")!.realDiscountPct).toBeNull();
    expect(page.items.find((o) => o.id === "offer-005")!.status).toBe("expired");
  });
  it("detalhe com histórico real do exemplo e critérios", async () => {
    const d = await make().offers.get("offer-001");
    expect(d.history).toHaveLength(8);
    expect(d.criteria.filter((c) => c.result === "passed")).toHaveLength(4);
    await expect(make().offers.get("nao-existe")).rejects.toBeInstanceOf(NotFoundError);
  });
  it("catálogo espelha o estado real das integrações (não o ilustrativo do design)", async () => {
    const stores = await make().stores.list();
    const by = (id: string) => stores.find((s) => s.id === id)!;
    expect(by("promobit").supportStatus).toBe("supported");
    expect(by("havan").supportStatus).toBe("supported");
    expect(by("loja-do-centro").supportStatus).toBe("unavailable");
    expect(by("ifood").supportStatus).toBe("partial");
    // capacidades lidas dos metadados dos schemas Zod do motor
    expect(by("promobit").supportedCriteria).toEqual(expect.arrayContaining(["max_total_price", "free_shipping", "require_coupon"]));
    expect(by("promobit").supportedCriteria).not.toContain("min_rating");
    expect(by("havan").monitorsUsing.map((m) => m.id)).toEqual(expect.arrayContaining(["m1", "m5"]));
  });
});

describe("mock: mutações persistem no aparelho", () => {
  it("feedback: like, limpar (null) e sobrevive a recarregar", async () => {
    const storage = memoryStorage();
    const a = make("normal", storage);
    await a.offers.setFeedback("offer-001", "like");
    expect((await make("normal", storage).offers.get("offer-001")).myFeedback).toBe("like");
    await a.offers.setFeedback("offer-001", null);
    expect((await make("normal", storage).offers.get("offer-001")).myFeedback).toBeNull();
  });
  it("criar, pausar e arquivar monitoramento", async () => {
    const s = make();
    const m = await s.monitors.create(draft());
    expect(m).toMatchObject({ status: "active", categoryLabel: "Casa", subcategoryLabel: "Eletrodomésticos", criteriaSummary: "Até R$ 400" });
    expect((await s.monitors.setPaused(m.id, true)).status).toBe("paused");
    await s.monitors.archive(m.id);
    expect((await s.monitors.list()).some((x) => x.id === m.id)).toBe(false);
  });
  it("não cria sem fonte utilizável nem sem nome", async () => {
    await expect(make().monitors.create(draft({ storeIds: ["loja-do-centro"] }))).rejects.toThrow("pelo menos uma fonte");
    await expect(make().monitors.create(draft({ name: " " }))).rejects.toBeInstanceOf(ServiceError);
  });
  it("monitor com fonte indisponível fica 'Com atenção'", async () => {
    const m = await make().monitors.create(draft({ storeIds: ["havan", "loja-do-centro"] }));
    expect(m.status).toBe("degraded");
  });
  it("interpretação usa as regras; sem nada reconhecível → indisponível", async () => {
    const s = make();
    expect((await s.monitors.interpret("panelas Tramontina até R$ 350", "product")).length).toBeGreaterThan(0);
    await expect(s.monitors.interpret("algo bonito", "product")).rejects.toBeInstanceOf(NotAvailableError);
  });
});

describe("mock: teste de site com etapas reais", () => {
  it("avança pelas etapas e termina com prévia", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const s = make();
    const t = await s.stores.startSiteTest("https://loja.com.br/ofertas");
    expect((await s.stores.getSiteTest(t.id)).stage).toBe("validating_url");
    vi.advanceTimersByTime(1000);
    expect((await s.stores.getSiteTest(t.id)).stage).toBe("connecting");
    vi.advanceTimersByTime(5000);
    const done = await s.stores.getSiteTest(t.id);
    expect(done.stage).toBe("complete");
    expect(done.preview.length).toBeGreaterThan(0);
    const store = await s.stores.saveSite(t.id);
    expect(store).toMatchObject({ supportStatus: "experimental", custom: true });
  });
  it("falha com motivo contextual e recusa endereço inseguro", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const s = make();
    const t = await s.stores.startSiteTest("https://loja.com.br/minha-conta");
    vi.advanceTimersByTime(10_000);
    expect(await s.stores.getSiteTest(t.id)).toMatchObject({ stage: "failed", failureReason: "Este endereço exige login." });
    await expect(s.stores.startSiteTest("http://localhost")).rejects.toThrow("endereço público");
  });
});

describe("mock: simulação de estados", () => {
  it("erro, offline e vazio", async () => {
    await expect(make("erro").monitors.list()).rejects.toBeInstanceOf(ServiceError);
    await expect(make("offline").monitors.list()).rejects.toBeInstanceOf(OfflineError);
    expect(await make("vazio").monitors.list()).toEqual([]);
    expect(await make("vazio").offers.feed(DEFAULT_FEED_FILTERS)).toEqual({ items: [], nextCursor: null });
  });
  it("carregando nunca resolve", async () => {
    const r = await Promise.race([make("carregando").stores.list().then(() => "resolveu"), new Promise((ok) => setTimeout(() => ok("pendente"), 30))]);
    expect(r).toBe("pendente");
  });
});

describe("mock: ajustes pessoais e casa", () => {
  it("padrões das decisões: limite 5, silêncio 22–08, urgente opt-in", async () => {
    expect(await make().notifications.getSettings()).toMatchObject({ dailyLimit: 5, quietHours: { enabled: true, start: "22:00", end: "08:00", allowUrgent: false } });
  });
  it("convite valida e-mail e respeita o limite de 2 pessoas", async () => {
    await expect(make().household.invite("nao-é-email")).rejects.toThrow("e-mail");
    await expect(make().household.invite("ela@email.com")).rejects.toThrow("duas pessoas");
  });
  it("teste de push só para aparelho conectado", async () => {
    const s = make();
    await expect(s.household.sendTest("d1")).resolves.toBeUndefined();
    await expect(s.household.sendTest("d2")).rejects.toThrow("não está conectado");
  });
});
