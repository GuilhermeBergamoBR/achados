import { promobit } from "./promobit.ts";
import { havanSite } from "./havan-site.ts";
import { havanInstagram } from "./havan-instagram.ts";
import { pelando } from "./pelando.ts";
import { melhoresDestinos } from "./melhores-destinos.ts";
import { amazon } from "./amazon.ts";
import { mercadolivre } from "./mercadolivre.ts";
import { googleFlights } from "./google-flights.ts";
import { ifood } from "./ifood.ts";
import type { SourceAdapter } from "./types.ts";
import type { WatchRow } from "../db.ts";

/** Fontes implementadas. Sites sem adaptador próprio (Azul, Decolar, Skyscanner) usam o do Google Flights. */
export const ADAPTERS: SourceAdapter[] = [promobit, pelando, havanSite, havanInstagram, amazon, mercadolivre, melhoresDestinos, googleFlights, ifood];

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
