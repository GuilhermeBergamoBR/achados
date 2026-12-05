import { describe, expect, it } from "vitest";
import { findSubcategory, CATEGORY_TREE } from "@/domain/categories";
import { idsFromRecipient, recipientFromIds, feedSubtitle } from "@/domain/household";
import { interpretText } from "@/domain/interpret";
import { criteriaSummary, deriveMonitorStatus, frequencyLabel, storesSummary } from "@/domain/monitors";
import { announcedDiscountLabel, filterOffers, matchesPerson, rankComparisons, realDiscountLabel, sortOffers } from "@/domain/offers";
import { groupScore, scoreLabel } from "@/domain/score";
import { DEFAULT_FEED_FILTERS, type Household, type OfferSummary } from "@/domain/types";
import { checkSiteUrl } from "@/domain/urls";

const H: Household = {
  id: "h",
  name: "Casa",
  maxMembers: 2,
  pendingInvite: null,
  members: [
    { id: "me", name: "Gui", isSelf: true, role: "admin" },
    { id: "she", name: "Ana", isSelf: false, role: "admin" },
  ],
};

const offer = (o: Partial<OfferSummary>): OfferSummary => ({
  id: "x", title: "t", imageUrl: null, categoryId: "casa", categoryLabel: "Casa", subcategoryLabel: null, storeId: "s", storeName: "S",
  priceCents: 100, priceUnit: null, normalPriceCents: null, realDiscountPct: null, announcedDiscountPct: null, score: null, reason: "",
  conditions: [], recipient: "both", monitorId: "m", monitorName: "M", discoveredAt: new Date(0), verifiedAt: new Date(0),
  urgentReason: null, status: "available", unread: false, ...o,
});

describe("filtro de pessoa (screens §5)", () => {
  it("Para mim inclui os meus e os de ambos; Para ambos só os compartilhados", () => {
    expect(matchesPerson("both", "self")).toBe(true);
    expect(matchesPerson("partner", "self")).toBe(false);
    expect(matchesPerson("self", "both")).toBe(false);
    expect(matchesPerson("partner", "partner")).toBe(true);
  });
  it("filtra por categoria, loja e monitoramento", () => {
    const list = [offer({ id: "a", categoryId: "casa", storeId: "havan" }), offer({ id: "b", categoryId: "viagens", storeId: "azul", monitorId: "m2" })];
    expect(filterOffers(list, { ...DEFAULT_FEED_FILTERS, category: "casa" }).map((o) => o.id)).toEqual(["a"]);
    expect(filterOffers(list, { ...DEFAULT_FEED_FILTERS, storeIds: ["azul"] }).map((o) => o.id)).toEqual(["b"]);
    expect(filterOffers(list, { ...DEFAULT_FEED_FILTERS, monitorId: "m2" }).map((o) => o.id)).toEqual(["b"]);
  });
});

describe("ordenação e rótulos de desconto", () => {
  const list = [
    offer({ id: "old", discoveredAt: new Date(1000), realDiscountPct: 40, score: 50 }),
    offer({ id: "new", discoveredAt: new Date(3000), realDiscountPct: null, score: null }),
    offer({ id: "mid", discoveredAt: new Date(2000), realDiscountPct: 20, score: 90 }),
  ];
  it("recentes primeiro", () => expect(sortOffers(list, "recent").map((o) => o.id)).toEqual(["new", "mid", "old"]));
  it("desconto desconhecido vai para o fim (não é 0%)", () => expect(sortOffers(list, "discount").map((o) => o.id)).toEqual(["old", "mid", "new"]));
  it("score desconhecido vai para o fim", () => expect(sortOffers(list, "score").map((o) => o.id)).toEqual(["mid", "old", "new"]));
  it("textos", () => {
    expect(realDiscountLabel(23.4)).toBe("23% abaixo do normal");
    expect(realDiscountLabel(null)).toBe("Estamos conhecendo o preço deste produto.");
    expect(announcedDiscountLabel(36)).toBe("A loja anuncia 36% de desconto");
    expect(announcedDiscountLabel(null)).toBeNull();
  });
});

describe("comparação entre lojas", () => {
  it("ordena por total comparável e separa frete não verificado", () => {
    const now = new Date();
    const r = rankComparisons([
      { storeId: "ml", storeName: "ML", priceCents: 32990, shippingCents: 1990, condition: "", verifiedAt: now, url: null, comparable: true },
      { storeId: "hv", storeName: "Havan", priceCents: 28990, shippingCents: 0, condition: "", verifiedAt: now, url: null, comparable: true },
      { storeId: "x", storeName: "X", priceCents: 20000, shippingCents: null, condition: "", verifiedAt: now, url: null, comparable: true },
    ]);
    expect(r.ranked.map((i) => [i.storeId, i.totalCents])).toEqual([["hv", 28990], ["ml", 34980]]);
    expect(r.unranked.map((i) => i.storeId)).toEqual(["x"]);
  });
});

describe("destinatário relativo ↔ IDs", () => {
  it("vazio = ambos; ida e volta", () => {
    expect(recipientFromIds([], H)).toBe("both");
    expect(recipientFromIds(["me"], H)).toBe("self");
    expect(recipientFromIds(["she"], H)).toBe("partner");
    expect(recipientFromIds(["me", "she"], H)).toBe("both");
    expect(idsFromRecipient("both", H)).toEqual([]);
    expect(idsFromRecipient("partner", H)).toEqual(["she"]);
  });
  it("casa de uma pessoa: subtítulo no singular", () => {
    expect(feedSubtitle(H)).toBe("Boas oportunidades para vocês.");
    expect(feedSubtitle({ ...H, members: [H.members[0]!] })).toBe("Boas oportunidades para você.");
    expect(() => idsFromRecipient("partner", { ...H, members: [H.members[0]!] })).toThrow();
  });
});

describe("monitoramentos", () => {
  it("status derivado da saúde das fontes", () => {
    const ok = { health: "healthy" as const, supportStatus: "supported" as const, name: "A" };
    const bad = { health: "failing" as const, supportStatus: "supported" as const, name: "B" };
    expect(deriveMonitorStatus(true, [bad]).status).toBe("paused");
    expect(deriveMonitorStatus(false, [ok]).status).toBe("active");
    expect(deriveMonitorStatus(false, [ok, bad])).toEqual({ status: "degraded", reason: "Uma fonte está indisponível." });
    expect(deriveMonitorStatus(false, [bad]).status).toBe("error");
  });
  it("frequência e resumos", () => {
    expect(frequencyLabel({ mode: "daily", intervalHours: null, dailyTime: "18:00", dailyLimit: null })).toBe("Resumo diário · 18h");
    expect(frequencyLabel({ mode: "interval", intervalHours: 6, dailyTime: null, dailyLimit: null })).toBe("Resumo a cada 6h");
    expect(criteriaSummary({ schema: "product", criteria: { max_total_price: 350, min_real_discount_pct: 20 } })).toBe("Até R$ 350 · Economia ≥ 20%");
    expect(criteriaSummary({ schema: "flight", criteria: { max_price_per_person: 1200 } })).toBe("Até R$ 1.200 por pessoa");
    expect(criteriaSummary({ schema: "delivery", criteria: { free_delivery: true, max_order_total: 70 } })).toBe("Entrega grátis · Até R$ 70");
    expect(storesSummary(["Havan", "Amazon", "Mercado Livre"])).toBe("Havan, Amazon e mais 1");
  });
});

describe("score em 4 grupos", () => {
  it("soma componentes do motor com os máximos certos (total 100)", () => {
    const g = groupScore({ real_discount: 23, historic_low: 15, cross_store: 10, community: 9, seller: 9, reviews: 10, urgency: 0, criteria_fit: 8 });
    expect(g).toEqual([
      { label: "Economia", points: 48, max: 50 },
      { label: "Preferências", points: 8, max: 10 },
      { label: "Confiabilidade", points: 28, max: 35 },
      { label: "Atualidade", points: 0, max: 5 },
    ]);
    expect(g.reduce((a, x) => a + x.max, 0)).toBe(100);
    expect(scoreLabel(null)).toBe("Sem score");
  });
});

describe("categorias do design", () => {
  it("8 raízes; subcategoria encontra a raiz e o esquema", () => {
    expect(CATEGORY_TREE).toHaveLength(8);
    expect(findSubcategory("passagens")?.root.id).toBe("viagens");
    expect(findSubcategory("passagens")?.sub.schema).toBe("flight");
    expect(findSubcategory("nao-existe")).toBeNull();
  });
});

describe("URL de site (flows §8)", () => {
  it.each([
    ["www.loja.com.br/ofertas", true],
    ["https://loja.com.br/p/123#x", true],
    ["ftp://loja.com.br", false],
    ["http://localhost:3000", false],
    ["http://192.168.0.10/ofertas", false],
    ["http://10.0.0.1", false],
    ["https://user:pw@loja.com.br", false],
    ["intranet", false],
    ["", false],
  ])("%s → %s", (u, ok) => expect(checkSiteUrl(u).ok).toBe(ok));
  it("normaliza e remove o fragmento", () => {
    const r = checkSiteUrl("loja.com.br/ofertas#topo");
    expect(r.ok && r.normalized).toBe("https://loja.com.br/ofertas");
  });
});

describe("interpretação por regras (fallback sem IA)", () => {
  it("produto: preço, marca, característica e frete", () => {
    const s = interpretText("Quero um jogo de panelas antiaderentes, de preferência Tramontina, por até R$ 350 com frete grátis", "product");
    expect(s.find((x) => x.key === "max_total_price")?.value).toBe(350);
    expect(s.find((x) => x.key === "preferred_brands")?.value).toEqual(["Tramontina"]);
    expect(s.some((x) => x.label === "Antiaderente")).toBe(true);
    expect(s.some((x) => x.key === "free_shipping")).toBe(true);
  });
  it("viagem: destino, adultos e preço por pessoa", () => {
    const s = interpretText("Passagem para Recife em março, nós dois, até 1.200 por pessoa, voo direto", "flight");
    expect(s.find((x) => x.key === "destinations")?.value).toEqual(["REC"]);
    expect(s.find((x) => x.key === "adults")?.value).toBe(2);
    expect(s.find((x) => x.key === "max_price_per_person")?.value).toBe(1200);
    expect(s.find((x) => x.key === "max_stops")?.value).toBe(0);
  });
  it("delivery: entrega grátis e cozinha; texto vazio não sugere nada", () => {
    const s = interpretText("hambúrguer com entrega grátis até 70 reais", "delivery");
    expect(s.map((x) => x.key)).toEqual(expect.arrayContaining(["free_delivery", "cuisines", "max_order_total"]));
    expect(interpretText("   ", "product")).toEqual([]);
  });
});

describe("árvore de categorias da casa", () => {
  it("usa as subcategorias do banco na ordem do design e cai no design sem dados", async () => {
    const { treeFromNodes, findSubcategory, CATEGORY_TREE } = await import("@/domain/categories");
    expect(treeFromNodes(undefined)).toBe(CATEGORY_TREE);
    const nodes = [
      { id: "viagens", name: "Viagens", icon: "Plane", parentId: null, schema: "flight" as const, monitorCount: 0, custom: false, children: [] },
      { id: "casa", name: "Casa", icon: "House", parentId: null, schema: "product" as const, monitorCount: 0, custom: false, children: [{ id: "pets", name: "Pets", icon: "PawPrint", parentId: "casa", schema: "product" as const, monitorCount: 0, custom: true, children: [] }] },
    ];
    const tree = treeFromNodes(nodes);
    expect(tree.map((c) => c.id)).toEqual(CATEGORY_TREE.map((c) => c.id));
    expect(tree[0]!.subcategories).toEqual([{ id: "pets", name: "Pets", schema: "product" }]);
    expect(findSubcategory("pets", tree)?.root.id).toBe("casa");
    expect(findSubcategory("pets")).toBeNull();
    expect(findSubcategory("cozinha", tree)).toBeNull();
  });
});
