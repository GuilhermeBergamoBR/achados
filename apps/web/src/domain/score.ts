/**
 * Score em 4 grupos para a sheet "Como avaliamos este achado" (contrato v2, B7).
 * O motor calcula 8 componentes (packages/shared/score.ts); aqui só agrupamos para apresentar.
 * Pesos são os do motor (propostos, revisáveis), não os ilustrativos do design.
 */
import type { ScoreGroup } from "./types";

/** máximos por componente no motor (evaluateOffer) */
const MAX = { real_discount: 25, historic_low: 15, cross_store: 10, community: 15, seller: 10, reviews: 10, urgency: 5, criteria_fit: 10 } as const;
type Component = keyof typeof MAX;

const GROUPS: Record<ScoreGroup["label"], Component[]> = {
  Economia: ["real_discount", "historic_low", "cross_store"],
  Preferências: ["criteria_fit"],
  Confiabilidade: ["seller", "reviews", "community"],
  Atualidade: ["urgency"],
};

export function groupScore(breakdown: Partial<Record<Component, number>>): ScoreGroup[] {
  return (Object.keys(GROUPS) as ScoreGroup["label"][]).map((label) => {
    const comps = GROUPS[label];
    return {
      label,
      points: Math.round(comps.reduce((a, c) => a + (breakdown[c] ?? 0), 0)),
      max: comps.reduce((a, c) => a + MAX[c], 0),
    };
  });
}

export function scoreLabel(score: number | null): string {
  return score === null ? "Sem score" : `Score ${score}`;
}
