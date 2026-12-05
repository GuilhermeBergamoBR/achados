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

// ------------------------------------------------------------------ fontes da fase 2 (fixtures de 2026-12-05)
import { parsePelandoDeals, mapPelando } from "../src/sources/pelando.ts";
import { parseMelhoresDestinos, parseBRL } from "../src/sources/melhores-destinos.ts";
import { parseAmazonSearch, isAmazonCaptcha } from "../src/sources/amazon.ts";
import { mapMercadoLivre, type MlItem } from "../src/sources/mercadolivre.ts";
import { mapFlightRow, flightSearches, googleFlights, type GfRow } from "../src/sources/google-flights.ts";
import { isIfoodOffer } from "../src/sources/ifood.ts";
import { flightOf, matchWatch } from "@achados/shared";
import type { WatchRow } from "../src/db.ts";

const valid = (xs: unknown[]) => xs.every((o) => OfferInput.safeParse(o).success);

describe("Pelando", () => {
  it("lê o feed de recentes (props do Astro)", () => {
    const deals = parsePelandoDeals(fx("pelando-recentes.html"));
    expect(deals.length).toBe(20);
    const offers = deals.map(mapPelando).filter(Boolean);
    expect(offers.length).toBeGreaterThanOrEqual(10);
    expect(valid(offers)).toBe(true);
    const o = offers[0]!;
    expect(o.url).toMatch(/^https:\/\/www\.pelando\.com\.br\/d\/.+/);
    expect(o.community?.temperature).toBeTypeOf("number");
    expect(o.store).toBeTruthy();
  });

  it("lê a busca e ignora discussões e ofertas expiradas", () => {
    const deals = parsePelandoDeals(fx("pelando-busca.html"));
    expect(deals.length).toBe(20);
    const discussion = deals.find((d) => d.kind === "discussion");
    if (discussion) expect(mapPelando(discussion)).toBeNull();
    expect(mapPelando({ ...deals[0]!, status: "expired" })).toBeNull();
    expect(valid(deals.map(mapPelando).filter(Boolean))).toBe(true);
  });

  it("falha com página sem ofertas (para a saúde da fonte)", () => {
    expect(() => parsePelandoDeals("<html></html>")).toThrow(/formato inesperado/);
  });
});

describe("Melhores Destinos", () => {
  const offers = parseMelhoresDestinos(fx("melhoresdestinos-feed.xml"));
  it("só posts com preço viram oferta, por pessoa", () => {
    expect(offers.length).toBeGreaterThanOrEqual(4);
    expect(valid(offers)).toBe(true);
    for (const o of offers) expect((o.attributes as Record<string, unknown>).price_basis).toBe("per_person");
    const ssa = offers.find((o) => /Salvador/.test(o.title))!;
    expect(ssa.price).toBe(583);
    expect((ssa.attributes as Record<string, unknown>).round_trip).toBe(true);
    expect(offers.some((o) => /cancela/i.test(o.title))).toBe(false);
  });
  it("preço com milhar e centavos", () => {
    expect(parseBRL("a partir de R$ 4.708 ida e volta")).toBe(4708);
    expect(parseBRL("R$ 1.093,50")).toBe(1093.5);
    expect(parseBRL("sem preço")).toBeNull();
  });
});

describe("Amazon", () => {
  const offers = parseAmazonSearch(fx("amazon-busca.html"));
  it("lê resultados da busca com preço, preço de e avaliação", () => {
    expect(offers.length).toBeGreaterThanOrEqual(5);
    expect(valid(offers)).toBe(true);
    for (const o of offers) {
      expect(o.url).toMatch(/^https:\/\/www\.amazon\.com\.br\/dp\/[A-Z0-9]{10}$/);
      expect(o.title).not.toMatch(/patrocinado/i);
    }
    expect(offers.some((o) => o.list_price && o.list_price > o.price)).toBe(true);
    expect(offers.some((o) => o.rating && o.rating >= 1 && o.rating <= 5)).toBe(true);
  });
  it("reconhece a verificação de robô", () => {
    expect(isAmazonCaptcha('<form action="/errors/validateCaptcha">')).toBe(true);
    expect(isAmazonCaptcha('<meta http-equiv="refresh" content="5; URL=/s?k=x&bm-verify=AAQ">')).toBe(true);
    expect(isAmazonCaptcha(fx("amazon-busca.html"))).toBe(false);
  });
});

describe("Mercado Livre (Apify)", () => {
  const items = JSON.parse(fx("mercadolivre-search.json")) as MlItem[];
  const offers = items.map(mapMercadoLivre).filter(Boolean);
  it("mapeia frete, parcelas, loja oficial e avaliação", () => {
    expect(offers.length).toBe(items.length);
    expect(valid(offers)).toBe(true);
    const o = offers[0]!;
    expect(o.shipping_cost).toBe(0);
    expect(o.installments).toBe(9);
    expect(o.installments_interest_free).toBe(true);
    expect(o.seller_official).toBe(true);
    expect(o.list_price).toBeGreaterThan(o.price);
    expect(o.brand).toBe("Mondial");
  });
});

describe("Google Flights (Apify)", () => {
  const rows = JSON.parse(fx("google-flights.json")) as GfRow[];
  const offers = rows.map(mapFlightRow).filter((o): o is NonNullable<typeof o> => !!o);
  it("voos e dias do calendário viram ofertas com dados do voo", () => {
    expect(offers.length).toBe(rows.filter((r) => r.price).length);
    expect(valid(offers)).toBe(true);
    const f = flightOf(offers[0]!.attributes as Record<string, unknown>)!;
    expect(f).toMatchObject({ origin: "GRU", destination: "SSA", passengers: 2, stops: 0 });
    expect(f.airline_codes).toContain("LA");
    const cal = offers.find((o) => (o.attributes as Record<string, unknown>).calendar)!;
    expect(flightOf(cal.attributes as Record<string, unknown>)!.return_date).toBe("2027-02-08");
  });

  const now = new Date("2026-12-05T12:00:00Z");
  it("datas fixas: uma busca por rota (máx. 3)", () => {
    const s = flightSearches({ origins: ["GRU", "CGH", "VCP"], destinations: ["SSA", "REC"], date_mode: "fixed", depart_date: "2027-02-10", return_date: "2027-02-17", round_trip: true, adults: 2, max_stops: 0 }, now);
    expect(s.length).toBe(3);
    expect(s[0]!.input).toMatchObject({ origin: "GRU", destination: "SSA", departureDate: "2027-02-10", returnDate: "2027-02-17", adults: 2, maxStops: "0", currency: "BRL" });
  });
  it("datas flexíveis: calendário dentro da janela e das noites", () => {
    const [s] = flightSearches({ origins: ["GRU"], destinations: ["SSA"], date_mode: "flexible", window_start: "2027-02-01", window_end: "2027-02-28", nights_min: 7, nights_max: 7, round_trip: true }, now);
    expect(s!.input).toMatchObject({ departureDate: "2027-02-01", returnDate: "2027-02-08", calendarDays: 28, calendarOnly: true });
    const cal = offers.filter((o) => (o.attributes as Record<string, unknown>).calendar);
    expect(cal.filter(s!.keep).length).toBe(1); // só a viagem de 7 noites
  });
  it("data no passado ou sem destino: nenhuma busca", () => {
    expect(flightSearches({ destinations: ["SSA"], date_mode: "fixed", depart_date: "2026-01-01" }, now)).toEqual([]);
    expect(flightSearches({ destinations: [] }, now)).toEqual([]);
  });
  it("atende só monitoramentos de voo com destino", () => {
    const w = (kind: string, criteria: Record<string, unknown>) => ({ criteria_kind: kind, criteria }) as unknown as WatchRow;
    expect(googleFlights.accepts!(w("flight", { destinations: ["SSA"] }))).toBe(true);
    expect(googleFlights.accepts!(w("flight", {}))).toBe(false);
    expect(googleFlights.accepts!(w("common", { destinations: ["SSA"] }))).toBe(false);
  });
  it("voo só é relevante para o monitoramento da mesma rota", () => {
    const o = offers[0]!;
    const base = { query_text: null, keywords: [] };
    expect(matchWatch({ ...base, criteria_kind: "flight", criteria: { origins: ["GRU"], destinations: ["SSA"] } }, o as never).ok).toBe(true);
    expect(matchWatch({ ...base, criteria_kind: "flight", criteria: { origins: ["GRU"], destinations: ["REC"] } }, o as never).ok).toBe(false);
    expect(matchWatch({ query_text: "Voo GRU SSA", keywords: [], criteria_kind: "common", criteria: {} }, o as never).ok).toBe(false);
  });
});

describe("iFood (via agregadores)", () => {
  it("filtra pela loja iFood", () => {
    const base = { source: "promobit", external_id: "1", title: "x", url: "https://x.com", price: 10 };
    expect(isIfoodOffer({ ...base, store: "iFood" })).toBe(true);
    expect(isIfoodOffer({ ...base, store: "Amazon", attributes: { store_domain: "ifood.com.br" } })).toBe(true);
    expect(isIfoodOffer({ ...base, store: "Amazon" })).toBe(false);
  });
});
