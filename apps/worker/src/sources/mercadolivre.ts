/**
 * Mercado Livre: a API pública de busca passou a exigir autenticação (403) e a busca do site pede verificação.
 * Usamos o ator de busca da Apify (riseandcode~apify-mercadolivre-search): 1 busca por monitoramento por dia,
 * 48 resultados (mínimo do ator), ~US$ 0,05 por busca, com teto mensal em quota.ts.
 */
import type { OfferInput } from "@achados/shared";
import { runActor } from "./apify.ts";
import { searchText, type SourceAdapter } from "./types.ts";

const ACTOR = "riseandcode~apify-mercadolivre-search";
const USD_PER_ITEM = 0.001;
const USD_PER_RUN = 0.005;
const MAX_ITEMS = 48;

export interface MlItem {
  productId?: string | null;
  itemId?: string | null;
  title?: string;
  url?: string;
  thumbnail?: string | null;
  seller?: string | null;
  isOfficialStore?: boolean | null;
  brand?: string | null;
  condition?: string | null;
  price?: number | null;
  originalPrice?: number | null;
  currency?: string | null;
  installments?: string | null;
  coupon?: string | null;
  rating?: number | null;
  ratingCount?: number | null;
  shipping?: string | null;
  isFreeShipping?: boolean | null;
  isFull?: boolean | null;
  isSponsored?: boolean | null;
  isInternational?: boolean | null;
  category?: string | null;
}

export function mapMercadoLivre(i: MlItem): OfferInput | null {
  const id = i.itemId ?? i.productId;
  if (!id || !i.title || !i.url?.startsWith("http") || !(typeof i.price === "number" && i.price > 0)) return null;
  if (i.currency && i.currency !== "BRL") return null;
  const inst = i.installments?.match(/(\d+)x\s*R\$\s*([\d.]+,\d{2})\s*(sem juros)?/i);
  const cond = i.condition === "new" ? "new" : i.condition === "used" ? "used" : i.condition === "refurbished" ? "refurbished" : "unknown";
  const tomorrow = /amanh[ãa]/i.test(i.shipping ?? "") ? 1 : /hoje/i.test(i.shipping ?? "") ? 0 : null;
  return {
    source: "mercadolivre",
    external_id: id,
    title: i.title.trim(),
    store: "Mercado Livre",
    seller: i.seller ?? null,
    seller_official: i.isOfficialStore ?? null,
    url: i.url.split("#")[0]!,
    image_url: i.thumbnail?.startsWith("http") ? i.thumbnail : null,
    price: i.price,
    list_price: i.originalPrice && i.originalPrice > i.price ? i.originalPrice : null,
    shipping_cost: i.isFreeShipping ? 0 : null,
    delivery_days: tomorrow,
    coupon_code: i.coupon || null,
    installments: inst ? Number(inst[1]) : null,
    installments_interest_free: inst ? !!inst[3] : null,
    installment_price: inst ? Number(inst[2]!.replace(/\./g, "").replace(",", ".")) : null,
    rating: typeof i.rating === "number" ? i.rating : null,
    review_count: typeof i.ratingCount === "number" ? i.ratingCount : null,
    brand: i.brand ?? null,
    condition: cond,
    attributes: { product_id: i.productId ?? null, full: i.isFull ?? null, sponsored: i.isSponsored ?? null, international: i.isInternational ?? null, category: i.category ?? null },
    local_store: false,
    flash: false,
  };
}

export const mercadolivre: SourceAdapter = {
  id: "mercadolivre",
  name: "Mercado Livre",
  capabilities: {
    categories: ["casa", "eletronicos", "moda", "lazer", "saude", "outros"],
    criteria: ["max_total_price", "min_real_discount_pct", "below_lowest_seen", "free_shipping", "max_delivery_days", "min_rating", "min_reviews", "official_store_only", "condition", "min_interest_free_installments", "require_coupon"],
    cost: { provider: "apify", usdPerCall: MAX_ITEMS * USD_PER_ITEM + USD_PER_RUN },
    minCadenceMinutes: 24 * 60,
    modes: ["search"],
    requiresEnv: ["APIFY_TOKEN"],
  },

  async search(watch) {
    const q = searchText(watch);
    if (!q) return [];
    const items = await runActor<MlItem>({
      actor: ACTOR,
      input: { searchTerms: [q], country: "BR", maxItems: MAX_ITEMS },
      maxItems: MAX_ITEMS,
      usdPerItem: USD_PER_ITEM,
      usdPerRun: USD_PER_RUN,
      maxChargeUsd: 0.1,
    });
    return items.map(mapMercadoLivre).filter((x): x is OfferInput => !!x);
  },

  async health() {
    // sem chamada paga: a saúde vem das buscas reais (source_health)
    return { ok: true, detail: "via Apify (verificado nas buscas)" };
  },
};
