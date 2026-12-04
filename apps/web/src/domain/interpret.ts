/**
 * Interpretação de texto livre por REGRAS (sem IA). É o fallback quando o LLM não está disponível
 * (sem chave, teto de gasto atingido, offline) e também o que o mock usa.
 * Sempre devolve SUGESTÕES editáveis; nada é aplicado sem a pessoa confirmar (components.md: NaturalLanguageField).
 */
import { parseBRLToCents } from "@/lib/money";
import type { CategorySchema, CriteriaSuggestion } from "./types";

const BRANDS = ["Tramontina", "Rochedo", "Brinox", "Panelux", "Mondial", "Philco", "Britânia", "Electrolux", "Brastemp", "Consul", "Samsung", "LG", "Apple", "Motorola", "Xiaomi", "Arno", "Oster", "Walita", "Midea", "Cadence"];
const FEATURES = ["antiaderente", "inox", "cerâmica", "ferro fundido", "fundo triplo", "indução", "4K", "5G", "bivolt", "110V", "220V"];
const AIRPORTS: Record<string, string> = { recife: "REC", maceió: "MCZ", maceio: "MCZ", salvador: "SSA", fortaleza: "FOR", natal: "NAT", "são paulo": "GRU", guarulhos: "GRU", congonhas: "CGH", campinas: "VCP", viracopos: "VCP", marília: "MII", marilia: "MII", lisboa: "LIS", "rio de janeiro": "GIG", florianópolis: "FLN", floripa: "FLN", "porto alegre": "POA", "buenos aires": "EZE", santiago: "SCL" };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** termo como palavra inteira (evita "LG" dentro de "algo") */
const hasWord = (haystack: string, term: string) => new RegExp(`(^|[^a-z0-9])${escapeRe(norm(term))}($|[^a-z0-9])`).test(haystack);

export function interpretText(text: string, schema: CategorySchema): CriteriaSuggestion[] {
  const t = text.trim();
  if (!t) return [];
  const n = norm(t);
  const out: CriteriaSuggestion[] = [];

  // preço: "até R$ 350", "no máximo 350 reais", "por até 1.200"
  const price = t.match(/(?:at[ée]|m[áa]ximo(?: de)?|no m[áa]ximo|por at[ée]|abaixo de)\s*(?:R\$\s*)?([\d.]+(?:,\d{1,2})?)\s*(?:reais)?/i);
  const cents = price?.[1] ? parseBRLToCents(price[1]) : null;
  if (cents !== null && cents > 0) {
    const reais = cents / 100;
    const key = schema === "flight" || schema === "package" ? "max_price_per_person" : schema === "hotel" ? "max_price_per_night" : schema === "delivery" ? "max_order_total" : "max_total_price";
    const label = `Até R$ ${reais.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}${key === "max_price_per_person" ? " por pessoa" : ""}`;
    out.push({ key, label, value: reais });
  }

  const pct = t.match(/(\d{1,2})\s*%\s*(?:de desconto|abaixo|off)?/i);
  if (pct?.[1]) out.push({ key: "min_real_discount_pct", label: `Pelo menos ${pct[1]}% abaixo do normal`, value: Number(pct[1]) });

  if (/frete gr[áa]tis|entrega gr[áa]tis|sem frete/i.test(t)) {
    out.push(schema === "delivery" ? { key: "free_delivery", label: "Entrega grátis", value: true } : { key: "free_shipping", label: "Frete grátis", value: true });
  }
  if (/retirada|retirar na loja/i.test(t)) out.push({ key: "store_pickup_marilia", label: "Retirada grátis em Marília", value: true });

  if (schema === "product" || schema === "grocery") {
    const brands = BRANDS.filter((b) => hasWord(n, b));
    if (brands.length) out.push({ key: "preferred_brands", label: brands.join(", "), value: brands });
    for (const f of FEATURES.filter((f) => hasWord(n, f) || n.includes(norm(f) + "s"))) out.push({ key: `feature:${norm(f)}`, label: f[0]!.toUpperCase() + f.slice(1), value: f });
    if (/\busad[oa]\b|seminov/i.test(t)) out.push({ key: "condition", label: "Aceita usado", value: "any" });
  }

  if (schema === "flight" || schema === "package") {
    const dest = Object.entries(AIRPORTS).filter(([city]) => n.includes(norm(city)) && !/\b(de|saindo de)\s+/.test(n.slice(Math.max(0, n.indexOf(norm(city)) - 11), n.indexOf(norm(city)))));
    const codes = [...new Set(dest.map(([, c]) => c))].filter((c) => !["GRU", "CGH", "VCP", "MII"].includes(c));
    if (codes.length) out.push({ key: "destinations", label: `Para ${codes.join(", ")}`, value: codes });
    if (/direto|sem escala/i.test(t)) out.push({ key: "max_stops", label: "Voo direto", value: 0 });
    const adults = t.match(/(\d)\s*(?:adultos|pessoas)/i) ?? (/\ba dois\b|casal|n[óo]s dois/i.test(t) ? ["", "2"] : null);
    if (adults?.[1]) out.push({ key: "adults", label: `${adults[1]} adultos`, value: Number(adults[1]) });
  }

  if (schema === "delivery") {
    const cuisines = ["hambúrguer", "pizza", "japonesa", "brasileira", "árabe", "italiana"].filter((c) => n.includes(norm(c)) || (c === "hambúrguer" && /burger|hamburg/.test(n)));
    if (cuisines.length) out.push({ key: "cuisines", label: cuisines.join(", "), value: cuisines });
  }
  return out;
}
