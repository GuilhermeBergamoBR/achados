/** Catálogo de lojas (screens §9): busca, filtro e textos dos níveis de suporte. */
import type { RootCategoryId, SiteTestStage, Store, SupportStatus } from "./types";

export const STORE_CATEGORY_FILTERS: { value: RootCategoryId | "all"; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "casa", label: "Casa" },
  { value: "viagens", label: "Viagens" },
  { value: "comida", label: "Comida" },
  { value: "eletronicos", label: "Eletrônicos" },
];

export const SUPPORT_LEVELS: { status: SupportStatus; description: string }[] = [
  { status: "supported", description: "Fonte com integração estável para os critérios indicados." },
  { status: "partial", description: "Alguns dados ou critérios não estão disponíveis." },
  { status: "experimental", description: "Fonte em testes, sujeita a falhas." },
  { status: "unavailable", description: "Não conseguimos monitorar esta fonte no momento." },
];

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Busca por nome ou domínio, sem acento; ordem: suportadas → parciais → experimentais → indisponíveis, depois nome. */
export function filterStores(list: Store[], query: string, category: RootCategoryId | "all"): Store[] {
  const q = fold(query.trim());
  const rank: Record<SupportStatus, number> = { supported: 0, partial: 1, experimental: 2, unavailable: 3 };
  return list
    .filter((s) => category === "all" || s.categoryIds.includes(category))
    .filter((s) => !q || fold(s.name).includes(q) || fold(s.domain).includes(q))
    .sort((a, b) => rank[a.supportStatus] - rank[b.supportStatus] || a.name.localeCompare(b.name, "pt-BR"));
}

/** Iniciais para o "logo" quando não há imagem (nunca inventamos logos de marcas). */
export function storeInitials(name: string): string {
  const words = name.replace(/\(.*?\)/g, "").trim().split(/\s+/).filter(Boolean);
  return ((words[0]?.[0] ?? "?") + (words.length > 1 ? (words[1]?.[0] ?? "") : (words[0]?.[1] ?? ""))).toUpperCase();
}

/** Etapas reais do teste de site (screens §9D), na ordem. */
export const SITE_TEST_STEPS: { stage: Exclude<SiteTestStage, "complete" | "failed">; label: string }[] = [
  { stage: "validating_url", label: "Verificando o endereço" },
  { stage: "connecting", label: "Acessando a página" },
  { stage: "detecting_offers", label: "Procurando ofertas" },
  { stage: "building_preview", label: "Analisando os dados disponíveis" },
];

export type StepState = "done" | "current" | "todo";
export function stepStates(stage: SiteTestStage): StepState[] {
  if (stage === "complete") return SITE_TEST_STEPS.map(() => "done");
  const idx = SITE_TEST_STEPS.findIndex((s) => s.stage === stage);
  return SITE_TEST_STEPS.map((_, i) => (i < idx ? "done" : i === idx ? "current" : "todo"));
}
