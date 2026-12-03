/** Regras puras de apresentação e filtragem de achados (sem I/O). */
import type { FeedFilters, OfferSummary, PersonFilter, Recipient, StoreComparisonItem } from "./types";

/**
 * Filtro de pessoa (screens §5): "Para mim" inclui os meus + os de ambos; "Para [nome]" inclui os dela + ambos;
 * "Para ambos" só os compartilhados.
 */
export function matchesPerson(recipient: Recipient, filter: PersonFilter): boolean {
  if (filter === "all") return true;
  if (filter === "both") return recipient === "both";
  return recipient === filter || recipient === "both";
}

export function filterOffers(list: OfferSummary[], f: FeedFilters): OfferSummary[] {
  return list.filter(
    (o) =>
      (f.category === "all" || o.categoryId === f.category) &&
      matchesPerson(o.recipient, f.person) &&
      (f.storeIds.length === 0 || f.storeIds.includes(o.storeId)) &&
      (!f.monitorId || o.monitorId === f.monitorId),
  );
}

/** Ordenação estável; descontos e scores desconhecidos vão para o fim (nunca tratados como 0). */
export function sortOffers(list: OfferSummary[], sort: FeedFilters["sort"]): OfferSummary[] {
  const byRecent = (a: OfferSummary, b: OfferSummary) => b.discoveredAt.getTime() - a.discoveredAt.getTime();
  const nullsLast = (a: number | null, b: number | null) => (a === null && b === null ? 0 : a === null ? 1 : b === null ? -1 : b - a);
  const copy = [...list];
  if (sort === "recent") return copy.sort(byRecent);
  if (sort === "discount") return copy.sort((a, b) => nullsLast(a.realDiscountPct, b.realDiscountPct) || byRecent(a, b));
  return copy.sort((a, b) => nullsLast(a.score, b.score) || byRecent(a, b));
}

/** "23% abaixo do normal" ou, sem histórico, a frase do DESIGN.md. Nunca "0%". */
export function realDiscountLabel(pct: number | null): string {
  if (pct === null) return "Estamos conhecendo o preço deste produto.";
  return `${Math.round(pct)}% abaixo do normal`;
}

export function announcedDiscountLabel(pct: number | null): string | null {
  return pct === null ? null : `A loja anuncia ${Math.round(pct)}% de desconto`;
}

/** Rótulo do filtro de pessoa usando o nome real do outro membro. */
export function personFilterLabel(f: PersonFilter, partnerName: string | null): string {
  switch (f) {
    case "all":
      return "Todos da casa";
    case "self":
      return "Para mim";
    case "partner":
      return `Para ${partnerName ?? "ela"}`;
    case "both":
      return "Para ambos";
  }
}

/**
 * Comparação entre lojas (screens §6.7): ordena pelo total comparável verificado (preço + frete);
 * frete não verificado e itens não comparáveis ficam separados, sem ranking.
 */
export function rankComparisons(items: StoreComparisonItem[]): { ranked: (StoreComparisonItem & { totalCents: number })[]; unranked: StoreComparisonItem[] } {
  const ranked = items
    .filter((i) => i.comparable && i.shippingCents !== null)
    .map((i) => ({ ...i, totalCents: i.priceCents + (i.shippingCents ?? 0) }))
    .sort((a, b) => a.totalCents - b.totalCents);
  const unranked = items.filter((i) => !i.comparable || i.shippingCents === null);
  return { ranked, unranked };
}

/** Conta só os novos desde a última visita (banner "2 novos achados"), sem reordenar a lista atual. */
export function countNewSince(list: OfferSummary[], since: Date): number {
  return list.filter((o) => o.discoveredAt > since).length;
}
