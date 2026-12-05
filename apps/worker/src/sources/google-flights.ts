/**
 * Google Flights via Apify (lergassy~google-flights-scraper, ~US$ 1 por 1.000 linhas, sem taxa por execução).
 * Atende monitoramentos de passagens/pacotes com destino definido. Datas fixas → lista de voos (mais baratos
 * primeiro); datas flexíveis → calendário de menores tarifas por dia de ida. O preço é o TOTAL para todos os
 * passageiros (ida e volta, com taxas). Também cobre Azul, Decolar e Skyscanner (as tarifas são as mesmas).
 */
import { isFlightKind, type FlightInfo, type OfferInput } from "@achados/shared";
import type { WatchRow } from "../db.ts";
import { runActor } from "./apify.ts";
import type { SourceAdapter } from "./types.ts";

const ACTOR = "lergassy~google-flights-scraper";
const USD_PER_ROW = 0.001;
const MAX_ROUTES = 3;
const MAX_ROWS = 30;
const DAY = 86_400_000;

export interface GfRow {
  type?: string;
  origin?: string;
  destination?: string;
  departureDate?: string;
  returnDate?: string | null;
  date?: string;
  tripLengthDays?: number | null;
  cabinClass?: string | null;
  passengers?: { adults?: number; children?: number; infantsOnLap?: number; infantsInSeat?: number } | null;
  currency?: string | null;
  price?: number | null;
  airline?: string | null;
  airlineCodes?: string[] | null;
  flightNumbers?: string[] | null;
  stops?: number | null;
  layovers?: { durationMinutes?: number | null }[] | null;
  totalDurationMinutes?: number | null;
  departAt?: string | null;
  googleFlightsUrl?: string | null;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const br = (d: string) => d.slice(8, 10) + "/" + d.slice(5, 7);
const addDays = (d: string, n: number) => iso(new Date(Date.parse(`${d}T12:00:00Z`) + n * DAY));

export function mapFlightRow(r: GfRow): OfferInput | null {
  if (!r.origin || !r.destination || !(typeof r.price === "number" && r.price > 0) || !r.googleFlightsUrl) return null;
  if (r.currency && r.currency !== "BRL") return null;
  const cal = r.type === "calendar_day";
  if (r.type !== "flight" && !cal) return null;
  const depart = (cal ? r.date : r.departureDate) ?? r.departureDate;
  if (!depart) return null;
  const ret = cal && r.tripLengthDays != null ? addDays(depart, r.tripLengthDays) : (r.returnDate ?? null);
  const p = r.passengers ?? {};
  const pax = Math.max(1, (p.adults ?? 1) + (p.children ?? 0) + (p.infantsOnLap ?? 0) + (p.infantsInSeat ?? 0));
  const layovers = (r.layovers ?? []).map((l) => l.durationMinutes).filter((x): x is number => typeof x === "number");
  const flight: FlightInfo = {
    origin: r.origin,
    destination: r.destination,
    depart_date: depart,
    return_date: ret,
    passengers: pax,
    adults: p.adults ?? null,
    cabin: r.cabinClass ?? null,
    stops: cal ? null : (r.stops ?? null),
    duration_min: cal ? null : (r.totalDurationMinutes ?? null),
    max_layover_min: cal ? null : layovers.length ? Math.max(...layovers) : r.stops === 0 ? 0 : null,
    airlines: !cal && r.airline ? [r.airline] : [],
    airline_codes: !cal ? (r.airlineCodes ?? []) : [],
  };
  const when = `ida ${br(depart)}${ret ? ` · volta ${br(ret)}` : " · só ida"}`;
  const how = cal ? "menor tarifa do dia" : `${r.airline ?? "voo"} · ${r.stops === 0 ? "direto" : r.stops ? `${r.stops} escala${r.stops > 1 ? "s" : ""}` : ""}`.replace(/ · $/, "");
  const key = cal ? "cal" : (r.flightNumbers ?? []).join("+") || (r.departAt ?? "");
  return {
    source: "google_flights",
    external_id: `${r.origin}-${r.destination}-${depart}-${ret ?? "ow"}-${pax}-${key}`,
    title: `Voo ${r.origin} → ${r.destination} · ${when} · ${how} · ${pax} pessoa${pax > 1 ? "s" : ""}`,
    store: "Google Flights",
    seller: cal ? null : (r.airline ?? null),
    url: r.googleFlightsUrl,
    price: r.price,
    condition: "new",
    attributes: { flight, kind: "flight", calendar: cal },
    local_store: false,
    flash: false,
  };
}

interface Search {
  input: Record<string, unknown>;
  keep: (o: OfferInput) => boolean;
}

/** Monta as buscas (uma por rota) a partir dos critérios do monitoramento. */
export function flightSearches(c: Record<string, unknown>, now: Date): Search[] {
  const origins = (Array.isArray(c.origins) && c.origins.length ? c.origins : ["GRU"]).map(String);
  const dests = (Array.isArray(c.destinations) ? c.destinations : []).map(String);
  if (!dests.length) return [];
  const roundTrip = c.round_trip !== false;
  const tomorrow = iso(new Date(now.getTime() + DAY));
  const base: Record<string, unknown> = {
    adults: Number(c.adults ?? 2),
    children: Number(c.children ?? 0),
    infantsOnLap: Number(c.infants ?? 0),
    cabinClass: typeof c.cabin === "string" ? c.cabin : "economy",
    currency: "BRL",
    market: "BR",
    language: "pt-BR",
  };
  if (c.max_stops != null) base.maxStops = String(Math.min(Number(c.max_stops), 2));

  let make: (o: string, d: string) => Search | null;
  if (c.date_mode === "fixed") {
    const dep = typeof c.depart_date === "string" ? c.depart_date : null;
    if (!dep || dep < tomorrow) return [];
    const ret = roundTrip && typeof c.return_date === "string" ? c.return_date : null;
    make = (o, d) => ({ input: { ...base, origin: o, destination: d, departureDate: dep, ...(ret ? { returnDate: ret } : {}), sortBy: "price", maxResults: 10 }, keep: () => true });
  } else {
    const ws = typeof c.window_start === "string" ? c.window_start : tomorrow;
    const we = typeof c.window_end === "string" ? c.window_end : addDays(ws, 30);
    const start = ws < tomorrow ? tomorrow : ws;
    if (we < start) return [];
    const days = Math.min(Math.round((Date.parse(we) - Date.parse(start)) / DAY) + 1, 60);
    const nMin = Number(c.nights_min ?? c.nights_max ?? 7);
    const nMax = Number(c.nights_max ?? c.nights_min ?? 7);
    make = (o, d) => ({
      input: { ...base, origin: o, destination: d, departureDate: start, ...(roundTrip ? { returnDate: addDays(start, nMin) } : {}), calendarDays: days, calendarOnly: true },
      keep: (x) => {
        const f = (x.attributes as { flight: FlightInfo }).flight;
        if (f.depart_date < start || f.depart_date > we) return false;
        if (!roundTrip || !f.return_date) return true;
        const n = Math.round((Date.parse(f.return_date) - Date.parse(f.depart_date)) / DAY);
        return n >= nMin && n <= nMax;
      },
    });
  }
  const out: Search[] = [];
  for (const o of origins) for (const d of dests) if (out.length < MAX_ROUTES && o !== d) out.push(make(o, d)!);
  return out;
}

export const googleFlights: SourceAdapter = {
  id: "google_flights",
  name: "Google Flights",
  capabilities: {
    categories: ["viagens", "passagens", "pacotes"],
    criteria: ["max_price_per_person", "budget_total", "max_stops", "max_duration_hours", "max_layover_hours", "airlines_include", "airlines_exclude", "cabin"],
    cost: { provider: "apify", usdPerCall: MAX_ROWS * USD_PER_ROW },
    minCadenceMinutes: 12 * 60,
    modes: ["search"],
    requiresEnv: ["APIFY_TOKEN"],
  },

  accepts(w: WatchRow) {
    return isFlightKind(w.criteria_kind) && Array.isArray(w.criteria?.destinations) && (w.criteria.destinations as unknown[]).length > 0;
  },

  async search(watch, ctx) {
    const out: OfferInput[] = [];
    for (const s of flightSearches(watch.criteria ?? {}, ctx.now)) {
      const rows = await runActor<GfRow>({ actor: ACTOR, input: s.input, maxItems: MAX_ROWS, usdPerItem: USD_PER_ROW, timeoutSecs: 180 });
      for (const r of rows) {
        const o = mapFlightRow(r);
        if (o && s.keep(o)) out.push(o);
      }
    }
    return out;
  },

  async health() {
    return { ok: true, detail: "via Apify (verificado nas buscas)" };
  },
};
