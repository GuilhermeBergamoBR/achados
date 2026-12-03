import { describe, expect, it } from "vitest";
import {
  canonicalUrl,
  checkQuery,
  extractModel,
  guessBrand,
  isValidGTIN,
  normText,
  parseBRL,
  titleSimilarity,
  totalCost,
  matchKey,
} from "../src/index.ts";

describe("parseBRL", () => {
  it.each([
    ["R$ 1.299,90", 1299.9],
    ["R$ 89,9", 89.9],
    ["299", 299],
    ["1.234.567,00", 1234567],
    ["12x de R$ 99,90", 12],
    ["1299.90", 1299.9],
    [null, null],
    ["sem preço", null],
  ])("%s → %s", (input, out) => expect(parseBRL(input as string)).toBe(out));
});

describe("normText / tokens", () => {
  it("remove acentos e pontuação", () => expect(normText("Jogo de Panelas Antiaderente — 5 Peças!")).toBe("jogo de panelas antiaderente 5 pecas"));
});

describe("canonicalUrl", () => {
  it("remove rastreio e fragmento", () =>
    expect(canonicalUrl("https://m.amazon.com.br/dp/B0X?tag=abc-20&utm_source=x&th=1#reviews")).toBe("https://www.amazon.com.br/dp/B0X"));
  it("mantém parâmetros relevantes, ordenados", () =>
    expect(canonicalUrl("https://loja.com/p?b=2&a=1&utm_medium=y")).toBe("https://loja.com/p?a=1&b=2"));
});

describe("GTIN", () => {
  it("valida dígito verificador", () => {
    expect(isValidGTIN("7891910000197")).toBe(true);
    expect(isValidGTIN("7891910000198")).toBe(false);
  });
});

describe("marca e modelo", () => {
  it("acha marca conhecida", () => expect(guessBrand("Smart TV Semp 55 polegadas 55S62")).toBe("semp"));
  it("prefere a dica da fonte", () => expect(guessBrand("qualquer", "Tramontina")).toBe("tramontina"));
  it("extrai código de modelo e ignora unidades", () => {
    expect(extractModel("Smart Tv Semp 55 Polegadas Led 4k S62 Wifi 55S62")).toBe("55S62");
    expect(extractModel("Air Fryer 4L 1500W")).toBeNull();
  });
  it("matchKey", () => expect(matchKey("Samsung", "SM-A155")).toBe("samsung|sma155"));
});

describe("checkQuery", () => {
  const title = "Jogo de Panelas Tramontina Turim 5 Peças Antiaderente";
  it("todas as palavras-chave", () => {
    expect(checkQuery({ keywords: ["panelas", "tramontina"] }, { title }).ok).toBe(true);
    expect(checkQuery({ keywords: ["panelas", "rochedo"] }, { title }).ok).toBe(false);
  });
  it("alternativas com |", () => expect(checkQuery({ keywords: ["rochedo|tramontina"] }, { title }).ok).toBe(true));
  it("termos e marcas excluídas", () => {
    expect(checkQuery({ query_text: "jogo de panelas", terms_exclude: ["antiaderente"] }, { title }).ok).toBe(false);
    expect(checkQuery({ query_text: "jogo de panelas", brands_exclude: ["Tramontina"] }, { title }).ok).toBe(false);
  });
  it("texto livre com tolerância a plural", () => {
    const r = checkQuery({ query_text: "jogo panela inox" }, { title: "Jogo de panelas inox 5 peças" });
    expect(r.ok).toBe(true);
    expect(r.relevance).toBe(1);
  });
  it("texto livre sem relação", () => expect(checkQuery({ query_text: "air fryer" }, { title }).ok).toBe(false));
  it("EAN igual vence tudo", () => expect(checkQuery({ ean: "7891910000197", terms_exclude: ["panelas"] }, { title, ean: "7891910000197" }).ok).toBe(true));
});

describe("custos", () => {
  it("preço + frete − cupom", () => expect(totalCost({ price: 100, shipping_cost: 15.5, coupon_value: 20 })).toBe(95.5));
  it("similaridade de títulos", () => expect(titleSimilarity("Jogo de panelas Tramontina 5 peças", "Tramontina jogo panelas 5 pcs")).toBeGreaterThan(0.4));
});
