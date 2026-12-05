/**
 * Promobit: API JSON pública usada pelo próprio site (api.promobit.com.br).
 * - feed: /offers?sort=latest&limit=50 (ofertas recentes de todas as lojas)
 * - search: /search?q=… (ofertas ativas que casam com a busca)
 * Sinal da comunidade: curtidas, comentários, "engagement score", avaliações ruins.
 */
import type { OfferInput } from "@achados/shared";
import { fetchJson } from "../http.ts";
import { searchText, type SourceAdapter } from "./types.ts";

const API = "https://api.promobit.com.br";
const SITE = "https://www.promobit.com.br";

export interface PromobitOffer {
  offer_id: number;
  offer_title: string;
  offer_slug: string;
  offer_price: number;
  offer_old_price?: number | null;
  offer_price_type?: string | null; // NORMAL | STARTING_AT | ...
  offer_coupon?: string | null;
  offer_photo?: string | null;
  offer_likes?: number | null;
  offer_comments?: number | null;
  offer_engagement_score?: number | null;
  offer_discont_percentage?: number | null;
  offer_published?: string | null;
  offer_status_name?: string | null;
  offer_tags?: { name: string; type?: string }[] | null;
  store_name?: string | null;
  store_domain?: string | null;
  category_slug?: string | null;
  category_name?: string | null;
  ratings?: { all?: number; bad?: number; good?: number; great?: number; amazing?: number } | null;
}

const DEAD_STATUS = /FINISH|EXPIR|REJECT|DELET|CLOSED|SOLD/i;

/** "2026-12-03T11:59:18-0300" → ISO com offset válido */
function isoOffset(s?: string | null): string | null {
  if (!s) return null;
  const fixed = s.replace(/([+-]\d{2})(\d{2})$/, "$1:$2");
  return Number.isNaN(Date.parse(fixed)) ? null : new Date(fixed).toISOString();
}

export function mapPromobit(o: PromobitOffer): OfferInput | null {
  if (!o?.offer_id || !o.offer_title || !(o.offer_price > 0)) return null;
  // "a partir de" não é preço comparável; ofertas encerradas não interessam
  if (o.offer_price_type && o.offer_price_type !== "NORMAL") return null;
  if (o.offer_status_name && DEAD_STATUS.test(o.offer_status_name)) return null;
  const tags = (o.offer_tags ?? []).map((t) => t.name.toLowerCase());
  const freeShipping = tags.some((t) => t.includes("frete gr"));
  const list = o.offer_old_price && o.offer_old_price > o.offer_price && o.offer_old_price > 1 ? o.offer_old_price : null;
  return {
    source: "promobit",
    external_id: String(o.offer_id),
    title: o.offer_title.trim(),
    store: o.store_name ?? o.store_domain ?? null,
    url: `${SITE}/oferta/${o.offer_slug}/`,
    image_url: o.offer_photo ? `https://i.promobit.com.br/180${o.offer_photo.startsWith("/") ? "" : "/"}${o.offer_photo}` : null,
    price: o.offer_price,
    list_price: list,
    shipping_cost: freeShipping ? 0 : null,
    coupon_code: o.offer_coupon || null,
    condition: "unknown",
    attributes: {
      store_domain: o.store_domain ?? null,
      category: o.category_slug || o.category_name || null,
      promobit_status: o.offer_status_name ?? null,
      announced_discount_pct: o.offer_discont_percentage ?? null,
      tags,
      redirect_url: `${SITE}/Redirect/to/${o.offer_id}/`,
    },
    community: {
      likes: o.offer_likes ?? null,
      comments: o.offer_comments ?? null,
      engagement: o.offer_engagement_score ?? null,
      dislikes: o.ratings?.bad ?? null,
    },
    local_store: false,
    flash: tags.some((t) => /rel[aâ]mpago|s[oó] hoje|[uú]ltimas horas/.test(t)),
    published_at: isoOffset(o.offer_published),
  };
}

export async function promobitSearch(q: string): Promise<OfferInput[]> {
  const r = await fetchJson<{ active_offers?: PromobitOffer[] }>(`${API}/search?q=${encodeURIComponent(q)}`, { minIntervalMs: 1500 });
  if (!r || !Array.isArray(r.active_offers)) throw new Error("Promobit: formato inesperado na busca");
  return r.active_offers.map(mapPromobit).filter((x): x is OfferInput => !!x);
}

/** Ofertas recentes de uma loja (ex.: "ifood"); encerradas ficam de fora no mapeamento. */
export async function promobitStoreOffers(slug: string): Promise<OfferInput[]> {
  const r = await fetchJson<{ offers?: PromobitOffer[] }>(`${API}/stores/${encodeURIComponent(slug)}/offers?limit=50`, { minIntervalMs: 1500 });
  if (!r || !Array.isArray(r.offers)) throw new Error("Promobit: formato inesperado (ofertas da loja)");
  return r.offers.map(mapPromobit).filter((x): x is OfferInput => !!x);
}

export const promobit: SourceAdapter = {
  id: "promobit",
  name: "Promobit",
  capabilities: {
    categories: ["casa", "eletronicos", "comida", "outros", "viagens"],
    criteria: ["max_total_price", "min_real_discount_pct", "below_lowest_seen", "free_shipping", "require_coupon"],
    cost: {},
    minCadenceMinutes: 15,
    modes: ["feed", "search"],
  },

  async feed(ctx) {
    const pages = ctx.depth === "backfill" ? 4 : 2;
    const out: OfferInput[] = [];
    let after: string | null = null;
    for (let i = 0; i < pages; i++) {
      const url: string = `${API}/offers?sort=latest&limit=50${after ? `&after=${encodeURIComponent(after)}` : ""}`;
      const r: { offers?: PromobitOffer[]; after?: string } = await fetchJson<{ offers?: PromobitOffer[]; after?: string }>(url, { minIntervalMs: 1500 });
      if (!Array.isArray(r.offers)) throw new Error("Promobit: formato inesperado (sem offers)");
      for (const o of r.offers) {
        const m = mapPromobit(o);
        if (m) out.push(m);
      }
      after = r.after ?? null;
      if (!after || !r.offers.length) break;
    }
    return out;
  },

  async search(watch) {
    const q = searchText(watch);
    return q ? promobitSearch(q) : [];
  },

  async health() {
    const r = await fetchJson<{ offers?: unknown[] }>(`${API}/offers?sort=latest&limit=5`);
    const n = Array.isArray(r.offers) ? r.offers.length : 0;
    return { ok: n > 0, detail: `${n} ofertas recentes` };
  },
};
