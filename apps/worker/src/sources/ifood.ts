/**
 * iFood (parcial): o app não tem API pública e o site bloqueia acesso automatizado (403). Cobrimos as promoções
 * do iFood publicadas por Promobit (lista da loja) e Pelando (busca), filtradas pela loja.
 * As ofertas mantêm a fonte original (promobit/pelando), então não duplicam com as dessas fontes.
 */
import type { OfferInput } from "@achados/shared";
import { log } from "../log.ts";
import { pelandoSearch } from "./pelando.ts";
import { promobitStoreOffers } from "./promobit.ts";
import type { SourceAdapter } from "./types.ts";

export const isIfoodOffer = (o: OfferInput) => /\bi\s?food\b/i.test(`${o.store ?? ""} ${(o.attributes as Record<string, unknown> | undefined)?.store_domain ?? ""} ${(o.attributes as Record<string, unknown> | undefined)?.store_slug ?? ""}`);

export const ifood: SourceAdapter = {
  id: "ifood",
  name: "iFood (via Promobit e Pelando)",
  capabilities: {
    categories: ["comida", "delivery", "mercado"],
    criteria: ["max_order_total", "free_delivery", "min_discount_pct"],
    cost: {},
    minCadenceMinutes: 60,
    modes: ["feed"],
  },

  async feed() {
    const out: OfferInput[] = [];
    const errors: string[] = [];
    for (const [name, run] of [["promobit", () => promobitStoreOffers("ifood")], ["pelando", () => pelandoSearch("ifood")]] as const) {
      try {
        out.push(...(await run()).filter(isIfoodOffer));
      } catch (e) {
        errors.push(`${name}: ${(e as Error).message}`);
        log("warn", "ifood: agregador falhou", { source: name });
      }
    }
    if (errors.length === 2) throw new Error(errors.join(" | "));
    return out;
  },

  async health() {
    const n = (await promobitStoreOffers("ifood")).length;
    return { ok: true, detail: `${n} promoções ativas do iFood no Promobit` };
  },
};
