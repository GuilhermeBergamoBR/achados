import type { OfferInput, AdapterId } from "@achados/shared";
import type { WatchRow } from "../db.ts";

export interface SourceCapabilities {
  /** slugs de categorias (raiz ou sub) que a fonte cobre */
  categories: string[];
  /** chaves de critérios que a fonte consegue avaliar com dados reais */
  criteria: string[];
  /** custo por chamada (para o agendador e a tela de cotas) */
  cost: { provider?: "apify" | "anthropic" | "serpapi"; usdPerCall?: number; unitsPerCall?: number };
  /** cadência mínima entre execuções, em minutos */
  minCadenceMinutes: number;
  /** feed = traz as ofertas recentes de tudo; search = busca por monitoramento */
  modes: ("feed" | "search" | "product")[];
  /** variáveis de ambiente necessárias (sem elas a fonte fica "indisponível: não configurada") */
  requiresEnv?: string[];
}

export interface SourceContext {
  now: Date;
  /** primeira execução bem-sucedida da fonte ainda não aconteceu: só forma linha de base */
  firstRun: boolean;
  /** limite de itens/páginas para esta execução (backfill pode aumentar) */
  depth: "normal" | "backfill";
}

export interface HealthResult {
  ok: boolean;
  detail: string;
}

/** Interface única das fontes. Ordem de preferência: API → dados estruturados → HTML → Playwright → LLM. */
export interface SourceAdapter {
  id: AdapterId;
  name: string;
  capabilities: SourceCapabilities;
  feed?(ctx: SourceContext): Promise<OfferInput[]>;
  search?(watch: WatchRow, ctx: SourceContext): Promise<OfferInput[]>;
  fetchProduct?(url: string, ctx: SourceContext): Promise<OfferInput | null>;
  health(ctx: SourceContext): Promise<HealthResult>;
  /** monitoramentos que a busca atende (padrão: os que têm texto de busca) */
  accepts?(watch: WatchRow): boolean;
}

export const acceptsWatch = (a: SourceAdapter, w: WatchRow) => (a.accepts ? a.accepts(w) : !!searchText(w));

/** Texto de busca de um monitoramento: consulta livre ou palavras-chave (alternativas "a|b" → primeira). */
export function searchText(w: Pick<WatchRow, "query_text" | "keywords">): string | null {
  const q = w.query_text?.trim();
  if (q) return q;
  const k = w.keywords.map((x) => x.split("|")[0]?.trim()).filter(Boolean);
  return k.length ? k.join(" ") : null;
}
