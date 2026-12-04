/**
 * Havan Marília no Instagram (@havanmariliaoficial): posts via Apify (apify~instagram-scraper);
 * as imagens (encarte, carrossel, capa de reel) + legenda são lidas pela visão do Claude.
 * Cada post é processado UMA vez (seen_items). Sem LLM → a fonte fica degradada (sem ofertas novas).
 */
import { z } from "zod";
import type { OfferInput } from "@achados/shared";
import { env } from "../env.ts";
import { db, getLimits } from "../db.ts";
import { fetchRaw } from "../http.ts";
import { addUsage, assertBudget } from "../quota.ts";
import { llmJson, LlmUnavailable, type ContentBlock } from "../llm.ts";
import { log } from "../log.ts";
import type { SourceAdapter } from "./types.ts";

const PROFILE = "havanmariliaoficial";
const RUN_URL = "https://api.apify.com/v2/acts/apify~instagram-scraper/run-sync-get-dataset-items";
/** estimativa conservadora (plano Free, tabela do ator): US$ 2,70 / 1.000 resultados */
const APIFY_USD_PER_RESULT = 0.0027;
const MAX_IMAGES_PER_POST = 4;

export interface IgPost {
  id: string;
  url: string;
  caption: string;
  timestamp: string;
  images: string[];
}

export function toPost(item: Record<string, unknown>): IgPost | null {
  const id = String(item.id ?? item.shortCode ?? "");
  if (!id || item.error) return null;
  const images: string[] = [];
  const push = (u: unknown) => typeof u === "string" && u && !images.includes(u) && images.push(u);
  push(item.displayUrl);
  for (const c of (item.childPosts as Record<string, unknown>[] | undefined) ?? []) push(c.displayUrl);
  for (const u of (item.images as unknown[] | undefined) ?? []) push(u);
  return {
    id,
    url: (item.url as string) || `https://www.instagram.com/p/${String(item.shortCode)}/`,
    caption: String(item.caption ?? ""),
    timestamp: String(item.timestamp ?? ""),
    images,
  };
}

const Extraction = z.object({
  produtos: z.array(
    z.object({
      produto: z.string(),
      categoria: z.enum(["casa", "eletronicos", "outros"]),
      marca: z.string().nullable(),
      modelo: z.string().nullable(),
      preco_por: z.number().nullable(),
      preco_de: z.number().nullable(),
      parcelas: z.number().int().nullable(),
      validade: z.string().nullable(),
      so_hoje_relampago: z.boolean(),
    }),
  ),
});
type Extraction = z.infer<typeof Extraction>;

const SCHEMA = {
  type: "object",
  properties: {
    produtos: {
      type: "array",
      items: {
        type: "object",
        properties: {
          produto: { type: "string" },
          categoria: { type: "string", enum: ["casa", "eletronicos", "outros"] },
          marca: { type: ["string", "null"] },
          modelo: { type: ["string", "null"] },
          preco_por: { type: ["number", "null"] },
          preco_de: { type: ["number", "null"] },
          parcelas: { type: ["integer", "null"] },
          validade: { type: ["string", "null"] },
          so_hoje_relampago: { type: "boolean" },
        },
        required: ["produto", "categoria", "marca", "modelo", "preco_por", "preco_de", "parcelas", "validade", "so_hoje_relampago"],
        additionalProperties: false,
      },
    },
  },
  required: ["produtos"],
  additionalProperties: false,
};

const PROMPT = (caption: string) => `Você recebe um post da Havan de Marília-SP (loja física) no Instagram: imagens (encarte, carrossel ou capa de reel) e a legenda.
Liste TODOS os produtos com preço visível.
Regras:
- produto: nome curto e descritivo, como estaria numa loja (ex.: "Jogo de panelas Tramontina Turim 5 peças antiaderente").
- categoria: casa (cozinha, cama/mesa/banho, móveis, decoração, eletroportáteis, eletrodomésticos), eletronicos (celular, TV, áudio, informática) ou outros.
- preco_por = preço à vista em reais (ex.: 299.9). Se só houver parcela, calcule o total (10x 29,99 → 299.9).
- preco_de = preço "de" riscado, se existir. parcelas = nº de parcelas sem juros, se houver.
- so_hoje_relampago = true se disser "só hoje", "relâmpago", "últimas horas" ou prazo curto parecido.
- validade: período da oferta, se aparecer.
- Não invente. Campo ilegível = null. Sem produtos com preço → lista vazia.
Legenda:
<<<${caption.slice(0, 3000)}>>>`;

async function fetchPosts(token: string, limit: number, newerThanDays: number): Promise<IgPost[]> {
  const since = new Date(Date.now() - newerThanDays * 86_400_000).toISOString().slice(0, 10);
  const res = await fetchRaw(`${RUN_URL}?timeout=240`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      directUrls: [`https://www.instagram.com/${PROFILE}/`],
      resultsType: "posts",
      resultsLimit: limit,
      addParentData: false,
      onlyPostsNewerThan: since,
    }),
    timeoutMs: 300_000,
    retries: 1,
    minIntervalMs: 0,
  });
  const items = (await res.json()) as Record<string, unknown>[] | { error?: unknown };
  if (!Array.isArray(items)) throw new Error(`Apify: resposta inesperada`);
  await addUsage("apify", { units: items.length, cost_usd: items.length * APIFY_USD_PER_RESULT });
  const posts = items.map(toPost).filter((p): p is IgPost => !!p);
  const errors = items.filter((i) => i.error);
  if (!posts.length && errors.length) throw new Error(`Apify devolveu só erros: ${String(errors[0]?.error)}`);
  return posts;
}

async function downloadImage(url: string): Promise<ContentBlock | null> {
  try {
    const res = await fetchRaw(url, { retries: 1, minIntervalMs: 200, timeoutMs: 30_000 });
    const type = (res.headers.get("content-type") ?? "image/jpeg").split(";")[0]!;
    const mt = (["image/jpeg", "image/png", "image/webp", "image/gif"].includes(type) ? type : "image/jpeg") as "image/jpeg";
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 4_500_000) return null; // limite de imagem da API
    return { type: "image", source: { type: "base64", media_type: mt, data: buf.toString("base64") } };
  } catch {
    return null;
  }
}

export function extractionToOffers(x: Extraction, post: IgPost): OfferInput[] {
  const published = Date.parse(post.timestamp);
  return x.produtos
    .filter((p) => p.preco_por && p.preco_por > 0)
    .map((p, i) => ({
      source: "havan_instagram",
      external_id: `${post.id}#${i}`,
      title: p.produto,
      store: "Havan Marília",
      seller: "Havan",
      seller_official: true,
      url: post.url,
      image_url: post.images[0] ?? null,
      price: p.preco_por!,
      list_price: p.preco_de && p.preco_de > p.preco_por! ? p.preco_de : null,
      installments: p.parcelas,
      installments_interest_free: p.parcelas ? true : null,
      brand: p.marca,
      model: p.modelo,
      store_pickup: true,
      condition: "new" as const,
      attributes: { categoria: p.categoria, validade: p.validade, post_id: post.id },
      local_store: true,
      flash: p.so_hoje_relampago,
      // relâmpago na loja física: vale até o fim do dia do post
      expires_at: p.so_hoje_relampago && Number.isFinite(published) ? new Date(published + 18 * 3_600_000).toISOString() : null,
      published_at: Number.isFinite(published) ? new Date(published).toISOString() : null,
    }));
}

export const havanInstagram: SourceAdapter = {
  id: "havan_instagram",
  name: "Havan Marília (Instagram)",
  capabilities: {
    categories: ["casa", "eletronicos", "moda", "outros", "cozinha", "eletrodomesticos", "moveis", "limpeza-organizacao", "decoracao", "celulares", "computadores", "acessorios", "roupas", "calcados", "outros-itens"],
    criteria: ["max_total_price", "min_real_discount_pct", "below_lowest_seen", "store_pickup_marilia", "official_store_only", "min_interest_free_installments"],
    cost: { provider: "apify", usdPerCall: 12 * APIFY_USD_PER_RESULT },
    minCadenceMinutes: 240,
    modes: ["feed"],
    requiresEnv: ["APIFY_TOKEN", "ANTHROPIC_API_KEY"],
  },

  async feed(ctx) {
    const token = env().APIFY_TOKEN;
    if (!token) throw new Error("APIFY_TOKEN não configurado");
    const limits = await getLimits();
    await assertBudget("apify", limits.apify_usd_month);

    const backfill = ctx.depth === "backfill" || ctx.firstRun;
    const posts = await fetchPosts(token, backfill ? 40 : 12, backfill ? 45 : 4);
    const ids = posts.map((p) => p.id);
    const seen = await db().from("seen_items").select("external_id").eq("source", "havan_instagram").in("external_id", ids);
    if (seen.error) throw new Error(seen.error.message);
    const seenIds = new Set((seen.data ?? []).map((r) => r.external_id as string));
    const fresh = posts.filter((p) => !seenIds.has(p.id));
    log("info", "instagram posts", { total: posts.length, novos: fresh.length });

    const out: OfferInput[] = [];
    for (const post of fresh) {
      const imgs = (await Promise.all(post.images.slice(0, MAX_IMAGES_PER_POST).map(downloadImage))).filter((x): x is ContentBlock => !!x);
      if (!imgs.length && post.caption.length < 20) continue;
      let extraction: Extraction;
      try {
        const raw = await llmJson({ purpose: "flyer_vision", content: [...imgs, { type: "text", text: PROMPT(post.caption) }], schema: SCHEMA, ref: post.id });
        extraction = Extraction.parse(raw);
      } catch (e) {
        if (e instanceof LlmUnavailable) throw e; // sem LLM, para aqui (posts não ficam marcados como vistos)
        log("warn", "instagram: extração falhou", { post: post.id, error: (e as Error).message });
        continue;
      }
      const offers = extractionToOffers(extraction, post);
      out.push(...offers);
      await db().from("seen_items").upsert({ source: "havan_instagram", external_id: post.id, data: { offers: offers.length } });
    }
    return out;
  },

  async health() {
    const ok = !!env().APIFY_TOKEN && !!env().ANTHROPIC_API_KEY;
    return { ok, detail: ok ? "configurado" : "faltam APIFY_TOKEN/ANTHROPIC_API_KEY" };
  },
};
