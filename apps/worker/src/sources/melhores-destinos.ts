/**
 * Melhores Destinos: feed RSS público (WordPress). Cada promoção de passagem/pacote vira uma oferta com o preço
 * "a partir de" do título, que é POR PESSOA (convenção do site). Notícias sem preço ficam de fora.
 */
import type { OfferInput } from "@achados/shared";
import { fetchText } from "../http.ts";
import type { SourceAdapter } from "./types.ts";

const FEED = "https://www.melhoresdestinos.com.br/feed";

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#8211;|&#8212;/g, "–")
    .replace(/&#8217;|&#8216;/g, "'")
    .replace(/&#8220;|&#8221;/g, '"')
    .replace(/&#8230;/g, "…")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

const tag = (xml: string, name: string) => xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1];

/** "R$ 4.708" / "R$ 1.093,50" → número */
export function parseBRL(s: string): number | null {
  const m = s.match(/R\$\s*([\d.]+(?:,\d{1,2})?)/);
  if (!m?.[1]) return null;
  const v = Number(m[1].replace(/\./g, "").replace(",", "."));
  return Number.isFinite(v) && v > 0 ? v : null;
}

export function parseMelhoresDestinos(xml: string): OfferInput[] {
  const out: OfferInput[] = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const it = m[1]!;
    const title = decode(tag(it, "title") ?? "");
    const link = decode(tag(it, "link") ?? "");
    const price = parseBRL(title);
    if (!title || !link.startsWith("http") || !price) continue;
    const guid = decode(tag(it, "guid") ?? link);
    const id = guid.match(/[?&]p=(\d+)/)?.[1] ?? link;
    const pub = Date.parse(decode(tag(it, "pubDate") ?? ""));
    const img = it.match(/<img[^>]+src="(https:[^"]+)"/)?.[1] ?? it.match(/<media:content[^>]+url="(https:[^"]+)"/)?.[1] ?? null;
    const pacote = /pacote|hotel|hospedagem|resort|cruzeiro/i.test(title);
    out.push({
      source: "melhores_destinos",
      external_id: id,
      title,
      store: "Melhores Destinos",
      url: link,
      image_url: img,
      price,
      condition: "unknown",
      attributes: {
        price_basis: "per_person",
        round_trip: /ida e volta/i.test(title),
        kind: pacote ? "package" : "flight",
        checked_bag: /bagagem despachada/i.test(title) || null,
      },
      local_store: false,
      flash: /s[oó] hoje|[uú]ltimas horas|rel[aâ]mpago|corre/i.test(title),
      published_at: Number.isFinite(pub) ? new Date(pub).toISOString() : null,
    });
  }
  return out;
}

export const melhoresDestinos: SourceAdapter = {
  id: "melhores_destinos",
  name: "Melhores Destinos",
  capabilities: {
    categories: ["viagens", "passagens", "pacotes", "hoteis"],
    criteria: ["max_price_per_person", "budget_total"],
    cost: {},
    minCadenceMinutes: 30,
    modes: ["feed"],
  },

  async feed() {
    const xml = await fetchText(FEED, { minIntervalMs: 2000 });
    if (!xml.includes("<rss")) throw new Error("Melhores Destinos: feed RSS inesperado");
    return parseMelhoresDestinos(xml);
  },

  async health() {
    const xml = await fetchText(FEED, { minIntervalMs: 2000 });
    const n = (xml.match(/<item>/g) ?? []).length;
    return { ok: n > 0, detail: `${n} posts no feed` };
  },
};
