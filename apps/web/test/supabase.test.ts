import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/auth";
import {
  announcedDiscount,
  dailyHistory,
  fromSettings,
  indexCategories,
  internalPath,
  offerConditions,
  offerStatus,
  storeIdOf,
  toHistoryItem,
  toOfferSummary,
  toSettings,
  type CategoryRow,
  type MatchRow,
  type OfferRow,
  type PrefsRow,
  type WatchRow,
} from "@/services/supabase/mappers";
import type { Household } from "@/domain/types";

const now = new Date("2026-12-04T15:00:00Z");
const cats: CategoryRow[] = [
  { id: "r1", slug: "casa", name: "Casa", icon: "House", parent_id: null, criteria_kind: "common", sort: 1, household_id: "h" },
  { id: "s1", slug: "cozinha", name: "Cozinha", icon: "House", parent_id: "r1", criteria_kind: "common", sort: 1, household_id: "h" },
];
const idx = indexCategories(cats);
const household: Household = {
  id: "h",
  name: "Casa",
  maxMembers: 2,
  pendingInvite: null,
  members: [
    { id: "p1", name: "Gui", isSelf: true, role: "admin" },
    { id: "p2", name: "Ana", isSelf: false, role: "admin" },
  ],
};
const offer: OfferRow = {
  id: "o1", title: "Jogo de panelas", url: "https://loja/x", image_url: null, source: "promobit", store: "Amazon", price: "289.90",
  list_price: "449.90", shipping_cost: "0", local_store: false, store_pickup: null, rating: "4.8", review_count: 312,
  installments: 10, installments_interest_free: true, coupon_code: null, expires_at: null, last_seen_at: "2026-12-04T14:00:00Z",
  product_group_id: null, in_stock: true,
};
const watch: WatchRow = {
  id: "w1", title: "Panelas", category_id: "r1", subcategory_id: "s1", recipient_profile_ids: [], active: true, paused_until: null,
  query_text: "panelas", description: null, site_ids: [], criteria: {}, frequency: "instant", interval_hours: null, daily_time: null,
  daily_limit: null, archived_at: null, last_checked_at: null, owner_profile_id: null,
};
const match = (b: MatchRow["breakdown"]): MatchRow => ({
  id: "m1", watch_id: "w1", offer_id: "o1", score: "82.4", urgent: false, reason: "R$ 289,90 · −23%", total_cost: "289.90", breakdown: b, criteria_results: [], created_at: "2026-12-04T13:00:00Z",
});
const ctx = { household, categories: idx, storeIdBySource: new Map([["promobit", { id: "promobit", name: "Promobit" }]]), unreadMatchIds: new Set(["m1"]), now };

describe("achado do banco → card", () => {
  it("centavos, categoria, loja via agregador, destinatário e não lido", () => {
    const s = toOfferSummary(match({ real_discount_pct: 23.4, refs: { median30: 376.5, samples30: 5 } }), offer, watch, ctx);
    expect(s).toMatchObject({ priceCents: 28990, normalPriceCents: 37650, realDiscountPct: 23, announcedDiscountPct: 36, score: 82, categoryId: "casa", subcategoryLabel: "Cozinha", storeId: "promobit", storeName: "Amazon (via Promobit)", recipient: "both", unread: true, status: "available" });
  });
  it("desconto desconhecido continua null (nunca 0%) e mediana com poucas amostras não vira 'normal'", () => {
    const s = toOfferSummary(match({ real_discount_pct: null, refs: { median30: 300, samples30: 2 } }), offer, watch, ctx);
    expect(s.realDiscountPct).toBeNull();
    expect(s.normalPriceCents).toBeNull();
  });
  it("condições e situação da oferta", () => {
    expect(offerConditions(offer)).toEqual(["Frete grátis", "4,8/5 · 312 avaliações", "10x sem juros"]);
    expect(offerStatus({ ...offer, last_seen_at: "2026-12-01T00:00:00Z" }, now)).toBe("unverified");
    expect(offerStatus({ ...offer, expires_at: "2026-12-04T10:00:00Z" }, now)).toBe("expired");
    expect(announcedDiscount(100, 90)).toBeNull();
  });
  it("histórico diário: menor preço do dia, lacuna sem observação", () => {
    const { history, since } = dailyHistory([{ price: 300, observed_at: "2026-12-03T12:00:00Z" }, { price: "290", observed_at: "2026-12-03T20:00:00Z" }], now, 3);
    expect(history.map((p) => p.priceCents)).toEqual([null, 29000, null]);
    expect(since?.toISOString()).toBe("2026-12-03T12:00:00.000Z");
  });
});

describe("preferências ⇄ banco", () => {
  const row: PrefsRow = { enabled: true, mode: "digest_hours", digest_every_hours: 2, digest_time: "20:00:00", daily_limit: 5, quiet_enabled: true, quiet_start: "22:00:00", quiet_end: "08:00:00", allow_urgent_in_quiet: false, lockscreen_details: false, muted_category_ids: ["s1"] };
  it("ida e volta sem perder nada", () => {
    const s = toSettings(row, idx);
    expect(s).toMatchObject({ maxFrequency: "every_2h", digestTime: "20:00", quietHours: { start: "22:00", end: "08:00", allowUrgent: false }, lockscreenDetails: false, mutedCategoryIds: ["cozinha"] });
    expect(fromSettings(s, idx)).toMatchObject({ mode: "digest_hours", digest_every_hours: 2, muted_category_ids: ["s1"], daily_limit: 5 });
  });
  it("sem limite = null", () => expect(fromSettings({ ...toSettings(row, idx), dailyLimit: null }, idx).daily_limit).toBeNull());
});

describe("segurança de navegação", () => {
  it("safeNext só aceita caminhos internos", () => {
    expect(safeNext("/achados/m1?n=1")).toBe("/achados/m1?n=1");
    expect(safeNext("https://evil.example/x")).toBe("/achados");
    expect(safeNext("//evil.example")).toBe("/achados");
    expect(safeNext("/entrar")).toBe("/achados");
    expect(safeNext(null, "/x")).toBe("/x");
  });
  it("destino de notificação nunca é externo", () => {
    expect(internalPath("/resumos/d1")).toBe("/resumos/d1");
    expect(internalPath("https://evil.example/achados")).toBe("/achados");
    expect(toHistoryItem({ id: "n", kind: "digest", urgent: false, title: "t", body: "b", url: "/resumos/d1", status: "grouped", sent_at: null, created_at: "2026-12-04T10:00:00Z", opened_at: null })).toMatchObject({ type: "digest", deliveryStatus: "queued", read: false, destination: "/resumos/d1" });
  });
  it("ids estáveis das fontes globais (iguais aos dos modelos do assistente)", () => {
    expect(storeIdOf({ id: "uuid", domain: "instagram.com/havanmariliaoficial", household_id: null })).toBe("havan-marilia");
    expect(storeIdOf({ id: "uuid", domain: "havan.com.br", household_id: "h" })).toBe("uuid");
  });
});
