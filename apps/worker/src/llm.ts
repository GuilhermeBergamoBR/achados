/**
 * Acesso ao Claude (claude-haiku-5-5) com teto mensal. Usado só onde regra não basta
 * (encartes em imagem, adaptador genérico, casamento ambíguo, texto livre → monitoramento).
 * Sem chave ou sem orçamento → lança LlmUnavailable e o chamador segue degradado.
 */
import Anthropic from "@anthropic-ai/sdk";
import { env } from "./env.ts";
import { db } from "./db.ts";
import { addUsage, assertBudget, BudgetExceeded } from "./quota.ts";
import { getLimits } from "./db.ts";
import { log } from "./log.ts";

/** US$ por milhão de tokens, prompts < 100k (Haiku 5.5). */
const PRICE = { input: 0.1, output: 0.5 } as const;

export class LlmUnavailable extends Error {}

let client: Anthropic | null = null;
function anthropic(): Anthropic {
  const key = env().ANTHROPIC_API_KEY;
  if (!key) throw new LlmUnavailable("ANTHROPIC_API_KEY não configurada");
  client ??= new Anthropic({ apiKey: key, maxRetries: 2, timeout: 120_000 });
  return client;
}

export type LlmPurpose = "flyer_vision" | "generic_recipe" | "product_match" | "text_to_watch" | "reason";

export type ContentBlock =
  | { type: "text"; text: string }
  | { type: "image"; source: { type: "base64"; media_type: "image/jpeg" | "image/png" | "image/webp" | "image/gif"; data: string } };

/**
 * Chamada com saída JSON estruturada (output_config.format json_schema). Retorna o objeto já parseado.
 * O chamador valida com Zod.
 */
export async function llmJson(opts: {
  purpose: LlmPurpose;
  content: ContentBlock[];
  schema: Record<string, unknown>;
  maxTokens?: number;
  ref?: string;
}): Promise<unknown> {
  const limits = await getLimits();
  try {
    await assertBudget("anthropic", limits.anthropic_usd_month);
  } catch (e) {
    if (e instanceof BudgetExceeded) throw new LlmUnavailable(e.message);
    throw e;
  }
  const model = env().ANTHROPIC_MODEL;
  const resp = await anthropic().messages.create({
    model,
    max_tokens: opts.maxTokens ?? 8000,
    output_config: { effort: "low", format: { type: "json_schema", schema: opts.schema } },
    messages: [{ role: "user", content: opts.content }],
  } as Anthropic.MessageCreateParamsNonStreaming);

  const cost = (resp.usage.input_tokens * PRICE.input + resp.usage.output_tokens * PRICE.output) / 1_000_000;
  await Promise.all([
    db().from("llm_usage").insert({
      purpose: opts.purpose,
      model,
      input_tokens: resp.usage.input_tokens,
      output_tokens: resp.usage.output_tokens,
      cost_usd: cost,
      ref: opts.ref ?? null,
    }),
    addUsage("anthropic", { units: 1, cost_usd: cost }, { limit_usd: limits.anthropic_usd_month }),
  ]);
  log("info", "llm", { purpose: opts.purpose, in: resp.usage.input_tokens, out: resp.usage.output_tokens, usd: cost.toFixed(5) });

  if (resp.stop_reason === "refusal" || resp.stop_reason === "max_tokens")
    throw new Error(`LLM interrompido: ${resp.stop_reason}`);
  const text = resp.content.find((b) => b.type === "text");
  if (!text || text.type !== "text") throw new Error("LLM sem texto");
  return JSON.parse(text.text);
}
