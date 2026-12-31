import { describe, expect, it } from "vitest";
import { quotaText, quotaTone } from "@/domain/health";
import {
  dailyLimitChoice,
  dayGroupLabel,
  digestHeadline,
  digestPeriodLabel,
  digestSubtitle,
  groupDigest,
  groupHistoryByDay,
  notificationPreview,
  quietHoursSummary,
  validateSettings,
} from "@/domain/notifications";
import { filterStores, stepStates, storeInitials } from "@/domain/stores";
import type { NotificationHistoryItem, OfferSummary, PersonalNotificationSettings } from "@/domain/types";
import { detectPlatform, pushSupport } from "@/lib/platform";
import { clearPrivateData } from "@/lib/private-data";
import { createMockServices } from "@/services/mock/mock-services";
import { DEFAULT_SETTINGS } from "@/services/mock/fixtures";
import { ServiceError } from "@/services/types";

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}
const NOW = new Date("2026-12-03T17:35:00Z"); // 14h35 em Brasília
const make = (storage = memoryStorage()) => createMockServices({ latencyMs: 0, now: () => NOW, storage, simulation: () => "normal" });

describe("catálogo de lojas", () => {
  it("busca sem acento por nome ou domínio, filtra por categoria e ordena por suporte", async () => {
    const all = await make().stores.list();
    expect(filterStores(all, "havan", "all").map((s) => s.id)).toEqual(["havan", "havan-marilia"]);
    expect(filterStores(all, "VOEAZUL", "all").map((s) => s.id)).toEqual(["azul"]);
    expect(filterStores(all, "marilia", "all").map((s) => s.id)).toEqual(["havan-marilia"]);
    const travel = filterStores(all, "", "viagens");
    expect(travel.every((s) => s.categoryIds.includes("viagens"))).toBe(true);
    const ranks = travel.map((s) => ["supported", "partial", "experimental", "unavailable"].indexOf(s.supportStatus));
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    expect(filterStores(all, "loja que não existe", "all")).toEqual([]);
  });
  it("iniciais no lugar de logos", () => {
    expect(storeInitials("Mercado Livre")).toBe("ML");
    expect(storeInitials("Havan Marília (Instagram)")).toBe("HM");
    expect(storeInitials("iFood")).toBe("IF");
  });
  it("etapas reais do teste de site", () => {
    expect(stepStates("validating_url")).toEqual(["current", "todo", "todo", "todo"]);
    expect(stepStates("detecting_offers")).toEqual(["done", "done", "current", "todo"]);
    expect(stepStates("complete")).toEqual(["done", "done", "done", "done"]);
  });
});

describe("preferências de notificação", () => {
  const s = (over: Partial<PersonalNotificationSettings> = {}): PersonalNotificationSettings => ({ ...DEFAULT_SETTINGS, ...over });
  it("padrões das decisões: limite 5, silêncio 22–08, urgente desligado", () => {
    expect(DEFAULT_SETTINGS).toMatchObject({ dailyLimit: 5, quietHours: { enabled: true, start: "22:00", end: "08:00", allowUrgent: false } });
    expect(validateSettings(DEFAULT_SETTINGS)).toEqual({});
  });
  it("valida horários e limite", () => {
    expect(validateSettings(s({ quietHours: { enabled: true, start: "22:00", end: "22:00", allowUrgent: false } }))).toEqual({ quietEnd: "O fim precisa ser diferente do início." });
    expect(validateSettings(s({ dailyLimit: 0 }))).toEqual({ dailyLimit: "Use um número de 1 a 50." });
    expect(validateSettings(s({ maxFrequency: "daily_digest", digestTime: "" }))).toEqual({ digestTime: "Informe o horário do resumo." });
    // silêncio desligado não valida horários
    expect(validateSettings(s({ quietHours: { enabled: false, start: "", end: "", allowUrgent: false } }))).toEqual({});
  });
  it("limite diário ↔ opções", () => {
    expect(dailyLimitChoice(null)).toBe("none");
    expect(dailyLimitChoice(5)).toBe("5");
    expect(dailyLimitChoice(7)).toBe("custom");
  });
  it("horário silencioso que atravessa a meia-noite", () => {
    expect(quietHoursSummary("22:00", "08:00")).toBe("Das 22h às 8h (atravessa a meia-noite)");
    expect(quietHoursSummary("13:30", "15:00")).toBe("Das 13h30 às 15h");
  });
  it("prévia respeita a privacidade da tela de bloqueio", () => {
    expect(notificationPreview("individual", true)).toEqual({ title: "Panelas Tramontina por R$ 289,90", body: "23% abaixo do normal na Havan Marília." });
    expect(notificationPreview("digest", true).title).toBe("3 achados para vocês");
    for (const v of ["individual", "urgent", "digest"] as const) expect(notificationPreview(v, false)).toEqual({ title: "Você tem um novo achado", body: "Abra o Achados para ver os detalhes." });
  });
});

describe("histórico e resumo", () => {
  it("agrupa por dia no fuso de Brasília", async () => {
    const items = await make().notifications.history("all");
    const groups = groupHistoryByDay(items, NOW);
    expect(groups[0]!.label).toBe("Hoje, 03 de dezembro");
    // o resumo das 18h ainda não aconteceu: o exemplo o põe minutos antes de agora, para "Hoje" nunca ficar vazio
    expect(groups[0]!.items.map((i) => i.id)).toEqual(["n1", "n2", "n3"]);
    const yesterday: NotificationHistoryItem = { ...items[0]!, id: "y", sentAt: new Date("2026-12-02T21:00:00Z") };
    expect(groupHistoryByDay([yesterday], NOW)[0]!.label).toBe("Ontem, 02 de dezembro");
    expect(dayGroupLabel(new Date("2026-11-28T15:00:00Z"), NOW)).toBe("28 de novembro");
    // 02h UTC do dia 4 ainda é dia 3 em Brasília
    const late: NotificationHistoryItem = { ...items[0]!, id: "x", sentAt: new Date("2026-12-04T02:00:00Z") };
    expect(groupHistoryByDay([late], new Date("2026-12-04T02:30:00Z"))[0]!.label).toBe("Hoje, 03 de dezembro");
  });
  it("abrir marca como lido; marcar todas", async () => {
    const svc = make();
    expect((await svc.notifications.history("all")).find((h) => h.id === "n3")!.read).toBe(false);
    await svc.notifications.markRead("n3");
    expect((await svc.notifications.history("urgent")).map((h) => h.read)).toEqual([true]);
    await svc.notifications.markAllRead();
    expect((await svc.notifications.history("all")).every((h) => h.read)).toBe(true);
  });
  it("resumo: título, período, categorias, sem soma de economia", async () => {
    const d = await make().notifications.digest("digest-001");
    expect(digestHeadline(d.offers.length)).toBe("3 achados que valem a pena");
    expect(digestHeadline(1)).toBe("1 achado que vale a pena");
    expect(groupDigest(d.offers).map((g) => g.label)).toEqual(["Casa", "Viagens", "Comida"]);
    expect(digestSubtitle(d.offers)).toEqual(["Encontramos oportunidades em 3 categorias.", "2 são para vocês dois."]);
    expect(digestPeriodLabel(new Date("2026-12-03T11:00:00Z"), new Date("2026-12-03T21:00:00Z"), NOW)).toBe("Hoje · 8h às 18h");
    expect(digestSubtitle([{ categoryId: "casa", recipient: "self" } as OfferSummary])).toEqual(["Encontramos oportunidades em 1 categoria."]);
  });
});

describe("categorias (mock)", () => {
  it("cria, move, reordena; o tipo é escolhido, não deduzido", async () => {
    const svc = make();
    const sub = await svc.categories.create({ name: "Pets", icon: "PawPrint", parentId: "casa", schema: "product" });
    let tree = await svc.categories.tree();
    expect(tree.find((c) => c.id === "casa")!.children.at(-1)).toMatchObject({ id: sub.id, name: "Pets", schema: "product" });
    await svc.categories.update(sub.id, { parentId: "outros" });
    tree = await svc.categories.tree();
    expect(tree.find((c) => c.id === "outros")!.children.map((c) => c.name)).toContain("Pets");
    expect(tree.find((c) => c.id === "casa")!.children.map((c) => c.name)).not.toContain("Pets");
    await svc.categories.reorder("viagens", "up");
    expect((await svc.categories.tree()).slice(0, 2).map((c) => c.id)).toEqual(["viagens", "casa"]);
    await expect(svc.categories.create({ name: "pets", icon: "PawPrint", parentId: "outros", schema: "product" })).rejects.toThrow("Já existe");
  });
  it("excluir com monitoramentos exige mover antes; nada fica órfão", async () => {
    const svc = make();
    const err = await svc.categories.remove("cozinha").catch((e) => e);
    expect(err).toBeInstanceOf(ServiceError);
    expect(err.message).toBe("Esta categoria tem 1 monitoramento.");
    await svc.categories.remove("cozinha", "moveis");
    const m1 = await svc.monitors.get("m1");
    expect(m1).toMatchObject({ subcategoryId: "moveis", subcategoryLabel: "Móveis", categoryId: "casa" });
    const casa = (await svc.categories.tree()).find((c) => c.id === "casa")!;
    expect(casa.children.find((c) => c.id === "moveis")!.monitorCount).toBe(1);
    // raiz: os monitoramentos de todas as subcategorias precisam de destino fora dela
    await expect(svc.categories.remove("viagens", "pacotes")).rejects.toThrow("Escolha outra subcategoria");
  });
  it("renomear atualiza os rótulos dos monitoramentos", async () => {
    const svc = make();
    await svc.categories.update("cozinha", { name: "Cozinha e mesa" });
    expect((await svc.monitors.get("m1")).subcategoryLabel).toBe("Cozinha e mesa");
  });
});

describe("casa, aparelhos e saúde (mock)", () => {
  it("convite e nome da casa", async () => {
    const svc = make();
    await expect(svc.household.invite("nao-e-email")).rejects.toThrow("Confira o e-mail.");
    await expect(svc.household.invite("ela@exemplo.com")).rejects.toThrow("A casa já tem duas pessoas.");
    await svc.household.renameHousehold("Casa da Rua 7");
    expect((await svc.session.current()).household.name).toBe("Casa da Rua 7");
    await expect(svc.household.renameHousehold("  ")).rejects.toThrow("Informe o nome da casa.");
  });
  it("teste só em aparelho conectado; da outra pessoa, só a contagem", async () => {
    const svc = make();
    await expect(svc.household.sendTest("d2")).rejects.toThrow("não está conectado");
    await expect(svc.household.sendTest("d1")).resolves.toBeUndefined();
    expect(await svc.household.partnerDevices()).toEqual({ connected: 1 });
    const d = await svc.household.connectCurrentDevice();
    expect(d).toMatchObject({ isCurrent: true, subscriptionStatus: "connected" });
  });
  it("saúde reflete o estado real e não finge estar tudo bem", async () => {
    const h = await make().health.overview();
    expect(h.overall).toBe("degraded"); // Havan Marília ainda sem chaves
    expect(h.sources.find((s) => s.storeId === "havan-marilia")).toMatchObject({ status: "unknown" });
    expect(h.sources.some((s) => s.storeId === "loja-do-centro")).toBe(false); // indisponível não é "monitorada"
    expect(JSON.stringify(h)).not.toMatch(/https?:\/\/|token|key=|secret/i);
  });
  it("verificar novamente respeita o limite", async () => {
    const svc = make();
    await svc.health.recheck("promobit");
    await expect(svc.health.recheck("promobit")).rejects.toThrow("verificada há pouco");
  });
  it("cotas: faixas de cor e texto", () => {
    expect(quotaTone({ used: 79, limit: 100 })).toBe("primary");
    expect(quotaTone({ used: 80, limit: 100 })).toBe("warning");
    expect(quotaTone({ used: 100, limit: 100 })).toBe("danger");
    expect(quotaTone({ used: 5, limit: null })).toBe("unknown");
    expect(quotaText({ label: "x", used: 320, limit: 500, unit: "consultas", costUsd: null })).toBe("320 de 500 consultas neste mês");
    expect(quotaText({ label: "x", used: 1.5, limit: 3, unit: "US$", costUsd: null })).toMatch(/^US\$\s1,50 de US\$\s3,00 neste mês$/);
  });
});

describe("aparelho e saída", () => {
  it("plataforma e suporte a push", () => {
    const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15";
    const oldIphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 16_1 like Mac OS X)";
    expect(detectPlatform(iphone)).toBe("ios");
    expect(detectPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe("ios"); // iPad
    expect(detectPlatform("Mozilla/5.0 (Linux; Android 14; Pixel 7)")).toBe("android");
    const base = { hasNotification: true, hasPushManager: true };
    expect(pushSupport({ ...base, platform: "ios", ua: iphone, standalone: false })).toBe("needs_install");
    expect(pushSupport({ ...base, platform: "ios", ua: iphone, standalone: true })).toBe("supported");
    expect(pushSupport({ ...base, platform: "ios", ua: oldIphone, standalone: true })).toBe("unsupported");
    expect(pushSupport({ platform: "other", ua: "", standalone: false, hasNotification: false, hasPushManager: false })).toBe("unsupported");
  });
  it("sair apaga os dados da casa, mas mantém o tema", () => {
    const m = new Map([["achados-query-cache", "x"], ["achados-mock-v1", "y"], ["achados-theme", "dark"], ["outra-coisa", "z"]]);
    const storage = {
      get length() {
        return m.size;
      },
      key: (i: number) => [...m.keys()][i] ?? null,
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
      clear: () => m.clear(),
    } as Storage;
    expect(clearPrivateData(storage).sort()).toEqual(["achados-mock-v1", "achados-query-cache"]);
    expect([...m.keys()].sort()).toEqual(["achados-theme", "outra-coisa"]);
  });
});
