import { promobit } from "./promobit.ts";
import { havanSite } from "./havan-site.ts";
import { havanInstagram } from "./havan-instagram.ts";
import type { SourceAdapter } from "./types.ts";
import type { WatchRow } from "../db.ts";

/** Fontes implementadas (Fase 1). As demais entram nas fases 2 e 3. */
export const ADAPTERS: SourceAdapter[] = [promobit, havanSite, havanInstagram];

export const adapterById = (id: string) => ADAPTERS.find((a) => a.id === id);

/** Fontes que atendem a um monitoramento: categoria compatível e (se houver) sites escolhidos. */
export function adaptersForWatch(w: WatchRow, siteAdapterById: Map<string, string>): SourceAdapter[] {
  const chosen = new Set(w.site_ids.map((id) => siteAdapterById.get(id)).filter(Boolean));
  return ADAPTERS.filter((a) => {
    if (chosen.size && !chosen.has(a.id)) return false;
    if (!w.category_slugs.length) return true;
    return w.category_slugs.some((s) => a.capabilities.categories.includes(s));
  });
}
