/**
 * Havan (havan.com.br, Magento): a busca traz os preços nos atributos data-price-* do HTML.
 * O JSON-LD da busca só tem nome/URL e o GraphQL é bloqueado; a Cloudflare às vezes bloqueia tudo.
 */
import type { OfferInput } from "@achados/shared";
import { fetchText } from "../http.ts";
import { searchText, type SourceAdapter } from "./types.ts";

const SEARCH = (q: string, p: number) => `https://www.havan.com.br/catalogsearch/result/?q=${encodeURIComponent(q).replace(/%20/g, "+")}&p=${p}`;

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;| /g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();

export function parseHavanSearch(html: string): OfferInput[] {
  const out: OfferInput[] = [];
  for (const block of html.split("product-item-info").slice(1)) {
    const link = block.match(/href="([^"]+)"\s+class="product-item-link"[^>]*>\s*([^<]+)/);
    if (!link?.[1] || !link[2]) continue;
    const prices: Record<string, number> = {};
    for (const m of block.matchAll(/data-price-amount="([0-9.]+)"\s*data-price-type="(\w+)"/g)) prices[m[2]!] = Number(m[1]);
    const price = prices.finalPrice;
    if (!price || price <= 0) continue;
    const inst = block.match(/class="installments">\s*(\d+)x\s*<\/span>\s*<span class="price">([^<]+)/);
    const img = block.match(/<img[^>]+class="img-default"[^>]+src="([^"]+)"/) ?? block.match(/<img[^>]+src="(https:[^"]+)"/);
    const pid = block.match(/data-product-id="(\d+)"/)?.[1];
    const url = link[1].split("?")[0]!;
    const unavailable = /esgotad|indispon[ií]vel|out-of-stock/i.test(block);
    out.push({
      source: "havan_site",
      external_id: pid ?? url.replace(/^https?:\/\/[^/]+\//, ""),
      title: decode(link[2]),
      store: "Havan",
      seller: "Havan",
      seller_official: true,
      url,
      image_url: img?.[1] ?? null,
      price,
      list_price: prices.oldPrice && prices.oldPrice > price ? prices.oldPrice : null,
      installments: inst ? Number(inst[1]) : null,
      installments_interest_free: inst ? true : null, // a Havan anuncia "sem juros" na vitrine
      in_stock: !unavailable,
      store_pickup: true, // retirada na loja de Marília disponível no site
      condition: "new",
      attributes: {},
      local_store: false,
      flash: false,
    });
  }
  return out;
}

export const havanSite: SourceAdapter = {
  id: "havan_site",
  name: "Havan (site)",
  capabilities: {
    categories: ["casa", "eletronicos", "moda", "outros", "cozinha", "eletrodomesticos", "moveis", "limpeza-organizacao", "decoracao", "celulares", "computadores", "acessorios", "roupas", "calcados", "outros-itens"],
    criteria: ["max_total_price", "min_real_discount_pct", "below_lowest_seen", "store_pickup_marilia", "official_store_only", "min_interest_free_installments", "condition"],
    cost: {},
    minCadenceMinutes: 120,
    modes: ["search"],
  },

  async search(watch, ctx) {
    const q = searchText(watch);
    if (!q) return [];
    const maxPages = ctx.depth === "backfill" ? 4 : 2;
    const byId = new Map<string, OfferInput>();
    for (let p = 1; p <= maxPages; p++) {
      const html = await fetchText(SEARCH(q, p), { minIntervalMs: 2000 });
      const found = parseHavanSearch(html);
      const fresh = found.filter((o) => !byId.has(o.external_id));
      for (const o of fresh) byId.set(o.external_id, o);
      if (!found.length || !fresh.length) break;
    }
    return [...byId.values()];
  },

  async health() {
    const html = await fetchText(SEARCH("panela", 1));
    const n = parseHavanSearch(html).length;
    return { ok: n > 0, detail: n ? `${n} produtos na busca de teste` : "busca sem produtos (layout mudou ou bloqueio)" };
  },
};
