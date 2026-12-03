import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { OfferInput } from "@achados/shared";
import { mapPromobit, type PromobitOffer } from "../src/sources/promobit.ts";
import { parseHavanSearch } from "../src/sources/havan-site.ts";
import { extractionToOffers, toPost } from "../src/sources/havan-instagram.ts";

const fx = (f: string) => readFileSync(new URL(`./fixtures/${f}`, import.meta.url), "utf8");

describe("Promobit (fixture gravada em 2026-12-03)", () => {
  const latest = JSON.parse(fx("promobit-api-latest.json")) as { offers: PromobitOffer[] };
  const search = JSON.parse(fx("promobit-api-search.json")) as { active_offers: PromobitOffer[] };

  it("mapeia o feed para ofertas válidas", () => {
    const offers = latest.offers.map(mapPromobit).filter(Boolean);
    // 30 das 50 são cupons (offer_price_type COUPON): não são preço de produto e ficam de fora na Fase 1
    expect(offers.length).toBeGreaterThanOrEqual(15);
    for (const o of offers) expect(OfferInput.safeParse(o).success).toBe(true);
  });

  it("descarta preço \"a partir de\"", () => {
    const starting = latest.offers.find((o) => o.offer_price_type === "STARTING_AT");
    expect(starting).toBeDefined();
    expect(mapPromobit(starting!)).toBeNull();
  });

  it("campos de comunidade, cupom, frete e URL", () => {
    const o = mapPromobit(search.active_offers.find((x) => x.offer_coupon)!)!;
    expect(o.coupon_code).toBeTruthy();
    expect(o.url).toMatch(/^https:\/\/www\.promobit\.com\.br\/oferta\/.+\/$/);
    expect(o.image_url).toMatch(/^https:\/\/i\.promobit\.com\.br\/180\//);
    expect(o.community?.likes).toBeTypeOf("number");
    expect(o.published_at).toMatch(/Z$/);
    const free = search.active_offers.find((x) => (x.offer_tags ?? []).some((t) => /frete gr/i.test(t.name)));
    if (free) expect(mapPromobit(free)!.shipping_cost).toBe(0);
  });
});

describe("Havan site (fixture gravada em 2026-12-03)", () => {
  const offers = parseHavanSearch(fx("havan-busca.html"));
  it("extrai produtos com preço", () => {
    expect(offers.length).toBeGreaterThanOrEqual(20);
    for (const o of offers) {
      expect(OfferInput.safeParse(o).success).toBe(true);
      expect(o.price).toBeGreaterThan(0);
      expect(o.url).toMatch(/^https:\/\/www\.havan\.com\.br\//);
    }
  });
  it("preço \"de\" só quando maior", () => {
    for (const o of offers) if (o.list_price) expect(o.list_price).toBeGreaterThan(o.price);
  });
  it("ids únicos", () => expect(new Set(offers.map((o) => o.external_id)).size).toBe(offers.length));
});

describe("Havan Instagram", () => {
  it("post do Apify (carrossel)", () => {
    const p = toPost({ id: "1", shortCode: "ABC", caption: "Oferta!", timestamp: "2026-12-03T12:00:00.000Z", displayUrl: "https://x/1.jpg", childPosts: [{ displayUrl: "https://x/2.jpg" }, { displayUrl: "https://x/1.jpg" }] });
    expect(p?.images).toEqual(["https://x/1.jpg", "https://x/2.jpg"]);
    expect(p?.url).toBe("https://www.instagram.com/p/ABC/");
    expect(toPost({ error: "no_items" })).toBeNull();
  });
  it("extração → ofertas da loja física", () => {
    const post = { id: "99", url: "https://www.instagram.com/p/X/", caption: "", timestamp: "2026-12-03T12:00:00.000Z", images: ["https://cdn/1.jpg"] };
    const offers = extractionToOffers(
      {
        produtos: [
          { produto: "Jogo de panelas Tramontina 5 peças", categoria: "casa", marca: "Tramontina", modelo: null, preco_por: 299.9, preco_de: 499.9, parcelas: 10, validade: null, so_hoje_relampago: true },
          { produto: "Sem preço", categoria: "outros", marca: null, modelo: null, preco_por: null, preco_de: null, parcelas: null, validade: null, so_hoje_relampago: false },
        ],
      },
      post,
    );
    expect(offers).toHaveLength(1);
    const o = OfferInput.parse(offers[0]);
    expect(o).toMatchObject({ local_store: true, flash: true, external_id: "99#0", list_price: 499.9 });
    expect(o.expires_at).toBe("2026-12-04T06:00:00.000Z");
  });
});
