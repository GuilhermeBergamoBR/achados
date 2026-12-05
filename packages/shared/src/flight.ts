/**
 * Viagens e delivery: dados estruturados de voo nas ofertas (attributes.flight), vínculo oferta × monitoramento
 * pela rota e avaliação dos critérios de voo/delivery. Puro e determinístico.
 */

import { checkQuery, type QueryCheck, type QueryLike } from "./normalize.ts";

/** Voo cotado (Google Flights). O preço da oferta é o TOTAL para todos os passageiros. */
export interface FlightInfo {
  origin: string;
  destination: string;
  depart_date: string; // AAAA-MM-DD
  return_date: string | null;
  passengers: number;
  adults?: number | null;
  cabin?: string | null;
  stops?: number | null;
  duration_min?: number | null;
  max_layover_min?: number | null;
  airlines?: string[];
  airline_codes?: string[];
}

type Attrs = Record<string, unknown> | null | undefined;

export function flightOf(attributes: Attrs): FlightInfo | null {
  const f = attributes?.flight as FlightInfo | undefined;
  return f && typeof f.origin === "string" && typeof f.destination === "string" ? f : null;
}

/** Ofertas editoriais (Melhores Destinos): "a partir de R$ X" já é por pessoa. */
export const pricePerPersonBasis = (attributes: Attrs) => attributes?.price_basis === "per_person";

export const FLIGHT_KINDS = ["flight", "package"] as const;
export const isFlightKind = (k: string | null | undefined) => k === "flight" || k === "package";

const upper = (xs: unknown) => (Array.isArray(xs) ? xs.map((x) => String(x).toUpperCase()) : []);

/** Voo cotado só interessa ao monitoramento de voo da mesma rota. */
export function flightRouteMatch(criteria: Record<string, unknown>, f: FlightInfo): boolean {
  const origins = upper(criteria.origins);
  const dests = upper(criteria.destinations);
  if (!dests.length) return false;
  return (!origins.length || origins.includes(f.origin.toUpperCase())) && dests.includes(f.destination.toUpperCase());
}

/** Companhias: nome ("Azul") ou código IATA ("AD"). */
const AIRLINE_CODES: Record<string, string> = { azul: "AD", gol: "G3", latam: "LA", tam: "LA", "voepass": "2Z", "copa": "CM", "tap": "TP", "american": "AA", "aerolineas": "AR", "avianca": "AV", "jetsmart": "JA", "sky": "H2", "emirates": "EK", "qatar": "QR", "united": "UA", "delta": "DL", "air france": "AF", "klm": "KL", "iberia": "IB" };
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
export function airlineCode(name: string): string | null {
  const n = norm(name);
  if (/^[a-z0-9]{2}$/.test(n)) return n.toUpperCase();
  for (const [k, v] of Object.entries(AIRLINE_CODES)) if (n === k || n.startsWith(`${k} `) || n.includes(k)) return v;
  return null;
}
function airlineHit(list: unknown, f: FlightInfo): boolean | null {
  const wanted = (Array.isArray(list) ? list : []).map(String).filter(Boolean);
  if (!wanted.length) return null;
  const codes = new Set((f.airline_codes ?? []).map((c) => c.toUpperCase()));
  const names = (f.airlines ?? []).map(norm);
  if (!codes.size && !names.length) return null;
  return wanted.some((w) => {
    const c = airlineCode(w);
    return (c && codes.has(c)) || names.some((n) => n.includes(norm(w)));
  });
}

type CheckResult = "met" | "failed" | "unknown";
const known = <T>(v: T | null | undefined): v is T => v !== null && v !== undefined;
const has = (c: Record<string, unknown>, k: string) => c[k] !== undefined && c[k] !== null && c[k] !== false && !(Array.isArray(c[k]) && !(c[k] as unknown[]).length);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export function paxFromCriteria(c: Record<string, unknown>): number {
  return Math.max(1, Number(c.adults ?? 1) + Number(c.children ?? 0) + Number(c.infants ?? 0));
}

/** Preço por pessoa observado (null = não dá para saber). */
export function perPersonPrice(total: number, attributes: Attrs): number | null {
  const f = flightOf(attributes);
  if (f) return Math.round((total / Math.max(f.passengers, 1)) * 100) / 100;
  return pricePerPersonBasis(attributes) ? total : null;
}

/** Critérios de voo/pacote. Sem dados estruturados do voo, o que depende deles fica "unknown". */
export function checkFlightCriteria(offer: { attributes?: Attrs }, total: number, c: Record<string, unknown>): Record<string, CheckResult> {
  const out: Record<string, CheckResult> = {};
  const f = flightOf(offer.attributes);
  const pp = perPersonPrice(total, offer.attributes);
  const pax = paxFromCriteria(c);

  if (has(c, "max_price_per_person")) out.max_price_per_person = pp == null ? "unknown" : pp <= Number(c.max_price_per_person) ? "met" : "failed";
  if (has(c, "budget_total")) {
    const all = f ? total : pp != null ? pp * pax : null;
    out.budget_total = all == null ? "unknown" : all <= Number(c.budget_total) ? "met" : "failed";
  }
  const ctx = ["origins", "destinations", "round_trip", "date_mode", "depart_date", "return_date", "window_start", "window_end", "nights_min", "nights_max", "adults", "children", "infants", "cabin", "max_stops", "max_duration_hours", "max_layover_hours", "carry_on_bag", "airlines_include", "airlines_exclude"];
  if (!f) {
    for (const k of ctx) if (has(c, k) && k !== "date_mode") out[k] = "unknown";
    return out;
  }
  const inList = (list: unknown, v: string) => upper(list).includes(v.toUpperCase());
  if (has(c, "origins")) out.origins = inList(c.origins, f.origin) ? "met" : "failed";
  if (has(c, "destinations")) out.destinations = inList(c.destinations, f.destination) ? "met" : "failed";
  if (c.round_trip !== undefined) out.round_trip = (f.return_date != null) === Boolean(c.round_trip) ? "met" : "failed";
  if (has(c, "date_mode")) out.date_mode = "met";
  if (has(c, "depart_date")) out.depart_date = f.depart_date === c.depart_date ? "met" : "failed";
  if (has(c, "return_date")) out.return_date = f.return_date ? (f.return_date === c.return_date ? "met" : "failed") : "unknown";
  if (has(c, "window_start")) out.window_start = f.depart_date >= String(c.window_start) ? "met" : "failed";
  if (has(c, "window_end")) out.window_end = f.depart_date <= String(c.window_end) ? "met" : "failed";
  const nights = f.return_date ? daysBetween(f.depart_date, f.return_date) : null;
  if (has(c, "nights_min")) out.nights_min = nights == null ? "unknown" : nights >= Number(c.nights_min) ? "met" : "failed";
  if (has(c, "nights_max")) out.nights_max = nights == null ? "unknown" : nights <= Number(c.nights_max) ? "met" : "failed";
  if (has(c, "adults")) out.adults = known(f.adults) ? (f.adults === Number(c.adults) ? "met" : "failed") : f.passengers === pax ? "met" : "unknown";
  if (has(c, "children")) out.children = f.passengers === pax ? "met" : "unknown";
  if (has(c, "infants")) out.infants = f.passengers === pax ? "met" : "unknown";
  if (has(c, "cabin")) out.cabin = f.cabin ? (f.cabin === c.cabin ? "met" : "failed") : "unknown";
  if (c.max_stops !== undefined && c.max_stops !== null) out.max_stops = known(f.stops) ? (f.stops <= Number(c.max_stops) ? "met" : "failed") : "unknown";
  if (has(c, "max_duration_hours"))
    out.max_duration_hours = known(f.duration_min) ? (f.duration_min <= Number(c.max_duration_hours) * 60 ? "met" : "failed") : "unknown";
  if (has(c, "max_layover_hours"))
    out.max_layover_hours = known(f.max_layover_min) ? (f.max_layover_min <= Number(c.max_layover_hours) * 60 ? "met" : "failed") : known(f.stops) && f.stops === 0 ? "met" : "unknown";
  if (has(c, "carry_on_bag")) out.carry_on_bag = "unknown";
  if (has(c, "airlines_include")) {
    const h = airlineHit(c.airlines_include, f);
    out.airlines_include = h === true ? "met" : h === false ? "failed" : "unknown";
  }
  if (has(c, "airlines_exclude")) out.airlines_exclude = airlineHit(c.airlines_exclude, f) === true ? "failed" : "met";
  return out;
}

/** Delivery/mercado: valor do pedido, entrega grátis e desconto anunciado. */
export function checkDeliveryCriteria(
  offer: { price: number; list_price?: number | null; shipping_cost?: number | null },
  total: number,
  c: Record<string, unknown>,
): Record<string, CheckResult> {
  const out: Record<string, CheckResult> = {};
  if (has(c, "max_order_total")) out.max_order_total = total <= Number(c.max_order_total) ? "met" : "failed";
  if (has(c, "free_delivery")) out.free_delivery = known(offer.shipping_cost) ? (offer.shipping_cost === 0 ? "met" : "failed") : "unknown";
  if (has(c, "min_discount_pct")) {
    const lp = offer.list_price;
    out.min_discount_pct = lp && lp > offer.price ? ((lp - offer.price) / lp >= Number(c.min_discount_pct) / 100 ? "met" : "failed") : "unknown";
  }
  return out;
}

/** Relevância: voo cotado → pela rota (só monitoramentos de voo); demais ofertas → pela consulta. */
export function matchWatch(
  w: QueryLike & { criteria?: Record<string, unknown> | null; criteria_kind?: string | null },
  offer: Parameters<typeof checkQuery>[1] & { attributes?: Attrs },
): QueryCheck {
  const f = flightOf(offer.attributes);
  if (f) {
    return isFlightKind(w.criteria_kind) && flightRouteMatch(w.criteria ?? {}, f)
      ? { ok: true, relevance: 1, why: "mesma rota" }
      : { ok: false, relevance: 0, why: "outra rota" };
  }
  return checkQuery(w, offer);
}
