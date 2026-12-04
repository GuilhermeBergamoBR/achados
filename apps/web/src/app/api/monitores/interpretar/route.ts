import Anthropic from "@anthropic-ai/sdk";
import { criteriaJsonSchema, parseCriteria, type CriteriaKind } from "@achados/shared";
import { SCHEMA_TO_CRITERIA_KIND, type CategorySchema } from "@/domain/types";
import { admin, asUser, json, rateLimited } from "@/lib/server/supabase";

/**
 * Texto livre → sugestões de critérios (screens §8, etapa 3). O LLM só EXTRAI valores para as chaves do
 * schema Zod do tipo de categoria; tudo é validado aqui e a pessoa revisa antes de usar (nada é ativado).
 * Sem ANTHROPIC_API_KEY ou com o orçamento do mês estourado → 501, e o app usa a interpretação por regras.
 */
const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-haiku-5-5";
const PRICE = { input: 1, output: 5 } as const; // US$ por milhão de tokens (Haiku), estimativa para o teto
const monthKey = () => new Date().toISOString().slice(0, 7);

interface Prop {
  label?: string;
  type?: string | string[];
  enum?: unknown[];
  items?: { type?: string; enum?: unknown[] };
  description?: string;
}

export async function POST(req: Request) {
  const me = await asUser(req);
  if (!me) return json({ error: "Sua sessão expirou." }, 401);
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return json({ error: "A interpretação por IA" }, 501);
  if (rateLimited(`interpret:${me.user.id}`, 10, 10 * 60_000)) return json({ error: "Muitos pedidos seguidos. Aguarde um pouco." }, 429);

  const b = (await req.json().catch(() => ({}))) as { text?: unknown; schema?: unknown };
  const text = typeof b.text === "string" ? b.text.trim().slice(0, 600) : "";
  const schema = (typeof b.schema === "string" && b.schema in SCHEMA_TO_CRITERIA_KIND ? b.schema : "product") as CategorySchema;
  if (!text) return json({ suggestions: [] });
  const kind: CriteriaKind = SCHEMA_TO_CRITERIA_KIND[schema];

  // teto mensal (mesmo controle do motor: quota_usage + app_config.limits)
  const db = admin();
  if (db) {
    const [{ data: usage }, { data: limits }] = await Promise.all([
      db.from("quota_usage").select("cost_usd, units").eq("provider", "anthropic").eq("period", monthKey()).maybeSingle(),
      db.from("app_config").select("value").eq("key", "limits").maybeSingle(),
    ]);
    const max = Number((limits?.value as { anthropic_usd_month?: number } | null)?.anthropic_usd_month ?? NaN);
    if (Number.isFinite(max) && Number(usage?.cost_usd ?? 0) >= max) return json({ error: "A interpretação por IA" }, 501);
  }

  const props = (criteriaJsonSchema(kind) as { properties: Record<string, Prop> }).properties;
  const keys = Object.keys(props).filter((k) => k !== "required");
  const catalog = keys.map((k) => {
    const p = props[k]!;
    const t = Array.isArray(p.type) ? p.type.join("|") : (p.type ?? "string");
    const en = p.enum ?? p.items?.enum;
    return `- ${k} (${t}${en ? `: ${en.join(", ")}` : ""}): ${p.label ?? k}`;
  });

  const client = new Anthropic({ apiKey: key });
  let resp: Anthropic.Message;
  try {
    resp = await client.messages.create({
      model: MODEL,
      max_tokens: 600,
      system:
        "Você extrai critérios de busca de ofertas a partir do texto de uma pessoa no Brasil. Use SOMENTE as chaves listadas, com valores do tipo indicado. Valores em reais são números (ex.: 450). Não invente: se o texto não menciona algo, não sugira. Responda chamando a ferramenta.",
      messages: [{ role: "user", content: `Chaves disponíveis:\n${catalog.join("\n")}\n\nTexto: """${text}"""` }],
      tools: [
        {
          name: "sugerir_criterios",
          description: "Critérios extraídos do texto.",
          input_schema: {
            type: "object",
            properties: { sugestoes: { type: "array", items: { type: "object", properties: { key: { type: "string", enum: keys }, value: {} }, required: ["key", "value"] } } },
            required: ["sugestoes"],
          },
        },
      ],
      tool_choice: { type: "tool", name: "sugerir_criterios" },
    });
  } catch {
    return json({ error: "A interpretação por IA" }, 501);
  }

  const cost = (resp.usage.input_tokens * PRICE.input + resp.usage.output_tokens * PRICE.output) / 1_000_000;
  if (db) {
    const { data: cur } = await db.from("quota_usage").select("units, cost_usd").eq("provider", "anthropic").eq("period", monthKey()).maybeSingle();
    await Promise.all([
      db.from("llm_usage").insert({ model: MODEL, purpose: "interpret", input_tokens: resp.usage.input_tokens, output_tokens: resp.usage.output_tokens, cost_usd: cost }),
      db.from("quota_usage").upsert({ provider: "anthropic", period: monthKey(), units: Number(cur?.units ?? 0) + 1, cost_usd: Math.round((Number(cur?.cost_usd ?? 0) + cost) * 10_000) / 10_000, updated_at: new Date().toISOString() }),
    ]);
  }

  const tool = resp.content.find((c) => c.type === "tool_use");
  const raw = ((tool?.type === "tool_use" ? tool.input : {}) as { sugestoes?: { key: string; value: unknown }[] }).sugestoes ?? [];
  // cada valor precisa passar no schema Zod sozinho; o que não passa é descartado
  const suggestions = raw
    .filter((s) => keys.includes(s.key))
    .filter((s) => parseCriteria(kind, { [s.key]: s.value }).success)
    .map((s) => ({ key: s.key, label: props[s.key]?.label ?? s.key, value: s.value }));
  return json({ suggestions });
}
