/**
 * Amazon Brasil: resultado da busca do site (HTML). Uma página por monitoramento, com espaçamento.
 * A Amazon às vezes responde com verificação de robô (captcha): nesse caso a busca falha e a fonte fica
 * degradada. Não contornamos captcha; ofertas da Amazon continuam chegando via Promobit/Pelando.
 */
import type { OfferInput } from "@achados/shared";
import { fetchText, HttpError } from "../http.ts";
import { searchText, type SourceAdapter } from "./types.ts";

const SITE = "https://www.amazon.com.br";

const decode = (s: string) =>
  s
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&#x27;/g, "'")
    .replace(/&nbsp;| /g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** "R$ 1.493,90" → 1493.9 */
const brl = (s: string | undefined): number | null => {
  const m = s?.match(/([\d.]+,\d{2})/);
  if (!m?.[1]) return null;
  const v = Number(m[1].replace(/\./g, "").replace(",", "."));
  return v > 0 ? v : null;
};

export const isAmazonCaptcha = (html: string) =>
  /validateCaptcha|captcha\/|Digite os caracteres|Enter the characters you see|bm-verify=|\/_sec\/verify/i.test(html);

export function parseAmazonSearch(html: string): OfferInput[] {
  const out: OfferInput[] = [];
  const seen = new Set<string>();
  const parts = html.split(/(?=<div[^>]*data-asin="[A-Z0-9]{10}")/);
  for (const block of parts) {
    const head = block.slice(0, 800);
    if (!head.includes('data-component-type="s-search-result"')) continue;
    const asin = head.match(/data-asin="([A-Z0-9]{10})"/)?.[1];
    if (!asin || seen.has(asin)) continue;
    const h2 = block.match(/<h2\b[^>]*aria-label="([^"]+)"/)?.[1] ?? block.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/)?.[1];
    if (!h2) continue;
    const title = decode(h2).replace(/^An[úu]ncio patrocinado\s*[–-]\s*/i, "");
    // preço atual: primeiro a-price que não é o riscado (a-text-price)
    const priceSpan = block.match(/<span class="a-price"(?![^>]*a-text-price)[^>]*>\s*<span class="a-offscreen">([^<]+)<\/span>/)?.[1];
    const price = brl(priceSpan);
    if (!title || !price) continue;
    const list = brl(block.match(/<span class="a-price a-text-price"[^>]*>\s*<span class="a-offscreen">([^<]+)<\/span>/)?.[1]);
    const rating = block.match(/aria-label="(\d,\d) de 5 estrelas/)?.[1];
    const reviews = block.match(/aria-label="([\d.]+) (?:avalia[çc][õo]es|classifica[çc][õo]es)/)?.[1];
    const img = block.match(/<img[^>]+class="s-image"[^>]+src="([^"]+)"/)?.[1] ?? block.match(/class="s-image"[^>]*src="([^"]+)"/)?.[1];
    seen.add(asin);
    out.push({
      source: "amazon",
      external_id: asin,
      title,
      store: "Amazon",
      url: `${SITE}/dp/${asin}`,
      image_url: img?.startsWith("http") ? img : null,
      price,
      list_price: list && list > price ? list : null,
      rating: rating ? Number(rating.replace(",", ".")) : null,
      review_count: reviews ? Number(reviews.replace(/\./g, "")) : null,
      condition: "new",
      attributes: { asin, sponsored: /Patrocinado|patrocinado/.test(block) },
      local_store: false,
      flash: /Oferta Rel[âa]mpago/i.test(block),
    });
  }
  return out;
}

export const amazon: SourceAdapter = {
  id: "amazon",
  name: "Amazon",
  capabilities: {
    categories: ["casa", "eletronicos", "moda", "lazer", "saude", "outros"],
    criteria: ["max_total_price", "min_real_discount_pct", "below_lowest_seen", "min_rating", "min_reviews"],
    cost: {},
    minCadenceMinutes: 60,
    modes: ["search"],
  },

  async search(watch) {
    const q = searchText(watch);
    if (!q) return [];
    const url = `${SITE}/s?k=${encodeURIComponent(q).replace(/%20/g, "+")}`;
    const html = await fetchText(url, { minIntervalMs: 4000, retries: 1 });
    if (isAmazonCaptcha(html)) throw new HttpError(503, url, true);
    return parseAmazonSearch(html);
  },

  async health() {
    const url = `${SITE}/s?k=fone+bluetooth`;
    const html = await fetchText(url, { minIntervalMs: 4000, retries: 1 });
    if (isAmazonCaptcha(html)) return { ok: false, detail: "verificação de robô da Amazon" };
    const n = parseAmazonSearch(html).length;
    return { ok: n > 0, detail: `${n} resultados na busca` };
  },
};
