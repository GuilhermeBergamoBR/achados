/** Funções puras de normalização de texto, preço, URL e identificação de produto. */

const STOPWORDS = new Set([
  "de", "da", "do", "das", "dos", "e", "com", "para", "por", "a", "o", "as", "os", "em", "no", "na", "nos", "nas",
  "um", "uma", "the", "and", "with", "for", "kit", "novo", "nova", "original", "oferta", "promo", "promocao",
]);

export function normText(s: string | null | undefined): string {
  return (s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function tokens(s: string | null | undefined, { keepStopwords = false } = {}): string[] {
  const t = normText(s).split(" ").filter(Boolean);
  return keepStopwords ? t : t.filter((w) => !STOPWORDS.has(w));
}

/** "R$ 1.299,90" → 1299.9 · "1299.90" → 1299.9 · "12x de R$ 99,90" → 99.9 (primeiro número). */
export function parseBRL(input: string | number | null | undefined): number | null {
  if (input == null) return null;
  if (typeof input === "number") return Number.isFinite(input) ? input : null;
  const m = input.replace(/\s/g, "").match(/(\d+)\.(\d{1,2})\b|(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/);
  if (!m) return null;
  if (m[1] !== undefined) return Number(`${m[1]}.${m[2]}`);
  const int = (m[3] ?? "").replace(/\./g, "");
  const dec = m[4] ?? "0";
  const v = Number(`${int}.${dec.padEnd(2, "0")}`);
  return Number.isFinite(v) ? v : null;
}

const TRACKING_PARAMS = /^(utm_|fbclid$|gclid$|mc_|ref$|ref_$|tag$|ascsubtag$|smid$|psc$|th$|pf_rd_|pd_rd_|spm$|sourceid$|_gl$|matt_|clickid$|affid$|aff_)/i;

/** Remove parâmetros de rastreio/afiliado e o fragmento, para deduplicar a mesma página. */
export function canonicalUrl(url: string): string {
  try {
    const u = new URL(url);
    u.hash = "";
    u.hostname = u.hostname.toLowerCase().replace(/^m\./, "www.");
    for (const k of [...u.searchParams.keys()]) if (TRACKING_PARAMS.test(k)) u.searchParams.delete(k);
    u.searchParams.sort();
    let s = u.toString();
    if (s.endsWith("?")) s = s.slice(0, -1);
    return s;
  } catch {
    return url;
  }
}

export function extractEAN(text: string | null | undefined): string | null {
  const m = (text ?? "").match(/\b(?:ean|gtin|c[oó]d(?:igo)?\.?\s*de\s*barras)?[:\s#]*(\d{13}|\d{8}|\d{12}|\d{14})\b/i);
  if (!m?.[1]) return null;
  return isValidGTIN(m[1]) ? m[1] : null;
}

export function isValidGTIN(code: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const digits = code.split("").map(Number);
  const check = digits.pop()!;
  const sum = digits
    .reverse()
    .reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/** Marcas frequentes no varejo BR (casa + eletrônicos). Lista curta; a marca também vem da fonte quando existe. */
export const KNOWN_BRANDS = [
  "tramontina", "rochedo", "panelux", "brinox", "le creuset", "mta", "electrolux", "brastemp", "consul", "midea",
  "philco", "britania", "mondial", "arno", "oster", "black decker", "wap", "philips walita", "walita", "cadence",
  "samsung", "lg", "apple", "motorola", "xiaomi", "realme", "sony", "tcl", "semp", "aoc", "multilaser", "jbl",
  "dell", "lenovo", "acer", "asus", "hp", "positivo", "intel", "amd", "nvidia", "kingston", "logitech", "redragon",
  "nespresso", "dolce gusto", "tefal", "rinnai", "fischer", "esmaltec", "suggar", "elgin", "gree", "springer",
  "ortobom", "castor", "buddemeyer", "santista", "karsten", "altenburg", "havan", "oxford", "duda", "ninja",
];

export function guessBrand(title: string, brandHint?: string | null): string | null {
  if (brandHint && normText(brandHint)) return normText(brandHint);
  const t = ` ${normText(title)} `;
  let best: string | null = null;
  for (const b of KNOWN_BRANDS) if (t.includes(` ${b} `) && (!best || b.length > best.length)) best = b;
  return best;
}

/** Códigos de modelo: tokens com letras e dígitos (ex.: 55S62, SM-A155, RTX4060). */
export function extractModel(title: string): string | null {
  const raw = title.toUpperCase().match(/\b(?=[A-Z0-9-]*\d)(?=[A-Z0-9-]*[A-Z])[A-Z0-9][A-Z0-9-]{2,15}\b/g) ?? [];
  const candidates = raw.filter((c) => !/^\d+(GB|TB|MB|W|V|L|ML|MM|CM|HZ|MP|K|P|PCS|PECAS|X)$/.test(c) && !/^(USB|HDMI|4K|8K|5G|4G|WIFI\d?)$/.test(c));
  candidates.sort((a, b) => b.length - a.length);
  return candidates[0] ?? null;
}

export function matchKey(brand: string | null, model: string | null): string | null {
  if (!brand || !model) return null;
  return `${normText(brand)}|${model.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
}

/** Similaridade de Jaccard entre conjuntos de tokens (0..1). */
export function titleSimilarity(a: string, b: string): number {
  const A = new Set(tokens(a));
  const B = new Set(tokens(b));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

export interface QueryLike {
  query_text?: string | null;
  keywords?: string[];
  brands_include?: string[];
  brands_exclude?: string[];
  terms_exclude?: string[];
  ean?: string | null;
  product_url?: string | null;
}

export interface QueryCheck {
  ok: boolean;
  /** 0..1 — fração dos termos da consulta encontrados */
  relevance: number;
  why: string;
}

const hasPhrase = (hay: string, phrase: string) => {
  const p = normText(phrase);
  return p.length > 0 && ` ${hay} `.includes(` ${p} `);
};

/** O título (e marca) da oferta atende à consulta do monitoramento? Filtro barato, antes do score. */
export function checkQuery(q: QueryLike, offer: { title: string; brand?: string | null; ean?: string | null; url?: string; canonical_url?: string | null }): QueryCheck {
  if (q.ean && offer.ean && q.ean === offer.ean) return { ok: true, relevance: 1, why: "EAN igual" };
  if (q.product_url) {
    const a = canonicalUrl(q.product_url);
    if (a === canonicalUrl(offer.canonical_url ?? offer.url ?? "")) return { ok: true, relevance: 1, why: "mesma URL" };
  }
  const hay = normText(`${offer.title} ${offer.brand ?? ""}`);
  for (const t of q.terms_exclude ?? []) if (hasPhrase(hay, t)) return { ok: false, relevance: 0, why: `termo excluído: ${t}` };
  for (const b of q.brands_exclude ?? []) if (hasPhrase(hay, b)) return { ok: false, relevance: 0, why: `marca excluída: ${b}` };
  if ((q.brands_include ?? []).length && !(q.brands_include ?? []).some((b) => hasPhrase(hay, b)))
    return { ok: false, relevance: 0, why: "marca fora da lista" };

  // palavras-chave: todas obrigatórias (cada uma pode ser frase ou "a|b" para alternativas)
  for (const k of q.keywords ?? []) {
    const alts = k.split("|").map((s) => s.trim()).filter(Boolean);
    if (alts.length && !alts.some((a) => hasPhrase(hay, a))) return { ok: false, relevance: 0, why: `falta "${k}"` };
  }
  const qt = tokens(q.query_text);
  if (!qt.length) return { ok: (q.keywords ?? []).length > 0, relevance: (q.keywords ?? []).length ? 1 : 0, why: "palavras-chave" };
  const words = new Set(hay.split(" "));
  // tolera plural simples (panela/panelas)
  const found = qt.filter((w) => words.has(w) || words.has(`${w}s`) || (w.endsWith("s") && words.has(w.slice(0, -1))));
  const relevance = found.length / qt.length;
  const min = qt.length <= 2 ? 1 : qt.length <= 4 ? 0.75 : 0.6;
  return { ok: relevance >= min, relevance, why: `${found.length}/${qt.length} termos` };
}

export interface CostInput {
  price: number;
  shipping_cost?: number | null;
  coupon_value?: number | null;
}

/** Custo real = preço + frete − cupom aplicável. Cashback fica de fora (é incerto). */
export function totalCost(o: CostInput): number {
  const v = o.price + (o.shipping_cost ?? 0) - (o.coupon_value ?? 0);
  return Math.round(Math.max(v, 0) * 100) / 100;
}

export function formatBRL(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
}
