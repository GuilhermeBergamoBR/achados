/**
 * Pelando: as páginas (Astro) trazem as ofertas nas props serializadas do componente do feed.
 * - feed: /recentes (ofertas recentes de todas as lojas)
 * - search: /busca/<termo>
 * Sinal da comunidade: temperatura e comentários. Sem login e sem API privada.
 */
import type { OfferInput } from "@achados/shared";
import { fetchText } from "../http.ts";
import { searchText, type SourceAdapter } from "./types.ts";

const SITE = "https://www.pelando.com.br";

export interface PelandoDeal {
  id: string;
  slug: string;
  title: string;
  temperature?: number | null;
  commentCount?: number | null;
  price?: number | null;
  discountPercentage?: number | null;
  discountFixed?: number | null;
  freeShipping?: boolean | null;
  status?: string | null;
  kind?: string | null;
  createdAt?: string | null;
  store?: { name?: string | null; slug?: string | null } | null;
  imageUrl?: string | null;
  sourceUrl?: string | null;
}

const decodeEntities = (s: string) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

/** Desserialização das props do Astro: [0, valor] | [1, lista] | outros tipos (datas, mapas) ignorados. */
export function astroValue(v: unknown): unknown {
  if (!Array.isArray(v) || v.length !== 2 || typeof v[0] !== "number") return v;
  const [t, x] = v as [number, unknown];
  if (t === 0) {
    if (x && typeof x === "object" && !Array.isArray(x)) return Object.fromEntries(Object.entries(x).map(([k, w]) => [k, astroValue(w)]));
    return x;
  }
  if (t === 1 && Array.isArray(x)) return x.map(astroValue);
  return null;
}

/** Extrai as ofertas das ilhas Astro da página (feed de recentes ou resultado de busca). */
export function parsePelandoDeals(html: string): PelandoDeal[] {
  for (const m of html.matchAll(/<astro-island\b[^>]*>/g)) {
    const tag = m[0];
    if (!/(RecentsFeedContent|SearchFeedContent|FeedContent)/.test(tag)) continue;
    const raw = tag.match(/\sprops="([^"]*)"/)?.[1];
    if (!raw) continue;
    const props = Object.fromEntries(Object.entries(JSON.parse(decodeEntities(raw)) as Record<string, unknown>).map(([k, v]) => [k, astroValue(v)])) as Record<string, unknown>;
    const deals =
      (props.initialDeals as PelandoDeal[] | undefined) ??
      ((props.initialData as { deals?: { deals?: PelandoDeal[] } } | undefined)?.deals?.deals ?? undefined);
    if (Array.isArray(deals)) return deals;
  }
  throw new Error("Pelando: formato inesperado (sem lista de ofertas)");
}

export function mapPelando(d: PelandoDeal): OfferInput | null {
  if (!d?.id || !d.title || !d.slug) return null;
  if (d.kind && d.kind !== "promotion") return null; // discussões e cupons sem preço de produto
  if (d.status && d.status !== "active") return null;
  if (!(typeof d.price === "number" && d.price > 0)) return null;
  const list = d.discountPercentage && d.discountPercentage > 0 && d.discountPercentage < 95 ? Math.round((d.price / (1 - d.discountPercentage / 100)) * 100) / 100 : null;
  const created = d.createdAt && !Number.isNaN(Date.parse(d.createdAt)) ? new Date(d.createdAt).toISOString() : null;
  return {
    source: "pelando",
    external_id: d.id,
    title: d.title.trim(),
    store: d.store?.name ?? null,
    url: `${SITE}/d/${d.slug}`,
    image_url: d.imageUrl?.startsWith("http") ? d.imageUrl : null,
    price: d.price,
    list_price: list,
    shipping_cost: d.freeShipping ? 0 : null,
    condition: "unknown",
    attributes: { store_slug: d.store?.slug ?? null, source_url: d.sourceUrl ?? null },
    community: { temperature: d.temperature ?? null, comments: d.commentCount ?? null },
    local_store: false,
    flash: false,
    published_at: created,
  };
}

const mapAll = (deals: PelandoDeal[]) => deals.map(mapPelando).filter((x): x is OfferInput => !!x);

export async function pelandoSearch(q: string): Promise<OfferInput[]> {
  const slug = encodeURIComponent(q.trim().toLowerCase().replace(/\s+/g, " "));
  return mapAll(parsePelandoDeals(await fetchText(`${SITE}/busca/${slug}`, { minIntervalMs: 2500 })));
}

export const pelando: SourceAdapter = {
  id: "pelando",
  name: "Pelando",
  capabilities: {
    categories: ["casa", "eletronicos", "comida", "moda", "lazer", "saude", "outros", "viagens"],
    criteria: ["max_total_price", "min_real_discount_pct", "below_lowest_seen", "free_shipping"],
    cost: {},
    minCadenceMinutes: 15,
    modes: ["feed", "search"],
  },

  async feed() {
    return mapAll(parsePelandoDeals(await fetchText(`${SITE}/recentes`, { minIntervalMs: 2500 })));
  },

  async search(watch) {
    const q = searchText(watch);
    return q ? pelandoSearch(q) : [];
  },

  async health() {
    const n = parsePelandoDeals(await fetchText(`${SITE}/recentes`, { minIntervalMs: 2500 })).length;
    return { ok: n > 0, detail: `${n} ofertas recentes` };
  },
};
