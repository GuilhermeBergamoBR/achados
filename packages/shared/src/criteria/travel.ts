import { z } from "zod";
import { field } from "./meta.ts";

const FLIGHT_ADAPTERS = ["travelpayouts", "serpapi_flights", "google_flights", "melhores_destinos", "promobit", "pelando"] as const;
const LIVE_FLIGHT = ["serpapi_flights", "google_flights"] as const;
const IATA = z.string().regex(/^[A-Z]{3}$/, "Código IATA de 3 letras");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data AAAA-MM-DD");

export const flightCriteriaShape = {
  origins: field(z.array(IATA).min(1).default(["GRU", "CGH"]), {
    label: "Origens",
    help: "Padrão: Guarulhos e Congonhas. Inclua VCP (Viracopos) se quiser.",
    widget: "airport-list",
    adapters: FLIGHT_ADAPTERS,
    group: "Origem e destino",
  }),
  destinations: field(z.array(IATA).min(1), {
    label: "Destinos",
    widget: "airport-list",
    adapters: FLIGHT_ADAPTERS,
    group: "Origem e destino",
  }),
  round_trip: field(z.boolean().default(true), { label: "Ida e volta", adapters: FLIGHT_ADAPTERS, group: "Quando viajar" }),
  date_mode: field(z.enum(["fixed", "flexible"]).default("flexible"), {
    label: "Datas",
    help: "Fixas ou flexíveis (janela + nº de noites).",
    adapters: FLIGHT_ADAPTERS,
    group: "Quando viajar",
  }),
  depart_date: field(isoDate.optional(), { label: "Ida", widget: "date", adapters: FLIGHT_ADAPTERS, group: "Quando viajar" }),
  return_date: field(isoDate.optional(), { label: "Volta", widget: "date", adapters: FLIGHT_ADAPTERS, group: "Quando viajar" }),
  window_start: field(isoDate.optional(), { label: "Janela: de", widget: "date", adapters: FLIGHT_ADAPTERS, group: "Quando viajar" }),
  window_end: field(isoDate.optional(), { label: "Janela: até", widget: "date", adapters: FLIGHT_ADAPTERS, group: "Quando viajar" }),
  nights_min: field(z.number().int().min(1).max(60).optional(), { label: "Noites (mín.)", adapters: FLIGHT_ADAPTERS, group: "Quando viajar" }),
  nights_max: field(z.number().int().min(1).max(60).optional(), { label: "Noites (máx.)", adapters: FLIGHT_ADAPTERS, group: "Quando viajar" }),
  adults: field(z.number().int().min(1).max(9).default(2), { label: "Adultos", adapters: FLIGHT_ADAPTERS, group: "Passageiros" }),
  children: field(z.number().int().min(0).max(8).default(0), { label: "Crianças", adapters: FLIGHT_ADAPTERS, group: "Passageiros" }),
  infants: field(z.number().int().min(0).max(4).default(0), { label: "Bebês", help: "Até 2 anos, no colo.", adapters: LIVE_FLIGHT, group: "Passageiros" }),
  cabin: field(z.enum(["economy", "premium_economy", "business", "first"]).default("economy"), {
    label: "Cabine",
    adapters: LIVE_FLIGHT,
    can_be_required: true,
    group: "Preço e condições",
  }),
  max_stops: field(z.number().int().min(0).max(3).optional(), {
    label: "Escalas (máx.)",
    adapters: ["travelpayouts", "serpapi_flights", "google_flights"],
    can_be_required: true,
    group: "Preço e condições",
  }),
  max_duration_hours: field(z.number().min(1).max(60).optional(), {
    label: "Duração máxima",
    unit: "h",
    adapters: LIVE_FLIGHT,
    can_be_required: true,
    group: "Preço e condições",
  }),
  max_layover_hours: field(z.number().min(0.5).max(24).optional(), {
    label: "Conexão máxima",
    unit: "h",
    adapters: LIVE_FLIGHT,
    can_be_required: true,
    group: "Preço e condições",
  }),
  carry_on_bag: field(z.boolean().default(true), {
    label: "Bagagem de mão incluída",
    adapters: LIVE_FLIGHT,
    can_be_required: true,
    group: "Preço e condições",
  }),
  checked_bag: field(z.boolean().default(false), {
    label: "Com bagagem despachada",
    help: "Quando a tarifa não inclui, somamos uma estimativa da bagagem ao preço.",
    adapters: LIVE_FLIGHT,
    can_be_required: true,
    group: "Preço e condições",
  }),
  airlines_include: field(z.array(z.string()).default([]), { label: "Só estas companhias", widget: "chips", adapters: LIVE_FLIGHT, group: "Preço e condições" }),
  airlines_exclude: field(z.array(z.string()).default([]), { label: "Evitar companhias", widget: "chips", adapters: LIVE_FLIGHT, group: "Preço e condições" }),
  max_price_per_person: field(z.number().positive().max(100_000).optional(), {
    label: "Preço máximo por pessoa",
    help: "Ida e volta, com as taxas obrigatórias.",
    unit: "R$",
    widget: "money",
    adapters: FLIGHT_ADAPTERS,
    can_be_required: true,
    group: "Preço e condições",
  }),
  budget_total: field(z.number().positive().optional(), {
    label: "Orçamento total",
    help: "Para todos os passageiros, ida e volta, com taxas.",
    unit: "R$",
    widget: "money",
    adapters: FLIGHT_ADAPTERS,
    can_be_required: true,
    group: "Preço e condições",
  }),
  required: field(z.array(z.string()).default(["max_price_per_person"]), {
    label: "Critérios obrigatórios",
    widget: "chips",
    adapters: "all",
  }),
} as const;

export const FlightCriteria = z.object(flightCriteriaShape).superRefine((v, ctx) => {
  if (v.date_mode === "fixed" && !v.depart_date) ctx.addIssue({ code: "custom", path: ["depart_date"], message: "Informe a data de ida" });
  if (v.date_mode === "flexible" && (!v.window_start || !v.window_end))
    ctx.addIssue({ code: "custom", path: ["window_start"], message: "Informe a janela de datas" });
  if (v.nights_min && v.nights_max && v.nights_min > v.nights_max)
    ctx.addIssue({ code: "custom", path: ["nights_max"], message: "Máximo menor que o mínimo" });
});
export type FlightCriteria = z.infer<typeof FlightCriteria>;

const PACKAGE_ADAPTERS = ["generic", "serpapi_flights", "google_flights", "serpapi_hotels", "promobit", "pelando", "melhores_destinos"] as const;

export const packageCriteriaShape = {
  ...flightCriteriaShape,
  min_stars: field(z.number().int().min(1).max(5).optional(), {
    label: "Estrelas (mín.)",
    widget: "stars",
    adapters: ["serpapi_hotels", "generic"],
    can_be_required: true,
    group: "Hotel",
  }),
  board: field(z.enum(["room_only", "breakfast", "half_board", "full_board", "all_inclusive"]).optional(), {
    label: "Regime",
    help: "Só hospedagem, café, meia pensão, pensão completa ou all inclusive.",
    adapters: ["generic", "serpapi_hotels"],
    can_be_required: true,
    group: "Hotel",
  }),
  min_hotel_rating: field(z.number().min(0).max(10).optional(), {
    label: "Nota do hotel (mín.)",
    unit: "/10",
    adapters: ["serpapi_hotels", "generic"],
    can_be_required: true,
    group: "Hotel",
  }),
  compare_diy: field(z.boolean().default(true), {
    label: "Comparar com \"pacote DIY\"",
    help: "Melhor voo + hotel equivalente comprados separados.",
    adapters: PACKAGE_ADAPTERS,
    group: "Pacote",
  }),
} as const;
export const PackageCriteria = z.object(packageCriteriaShape);
export type PackageCriteria = z.infer<typeof PackageCriteria>;

export const hotelCriteriaShape = {
  destination: field(z.string().min(2), { label: "Destino", adapters: ["serpapi_hotels", "generic"], group: "Local" }),
  checkin: field(isoDate.optional(), { label: "Check-in", widget: "date", adapters: ["serpapi_hotels", "generic"], group: "Quando viajar" }),
  checkout: field(isoDate.optional(), { label: "Check-out", widget: "date", adapters: ["serpapi_hotels", "generic"], group: "Quando viajar" }),
  adults: field(z.number().int().min(1).max(9).default(2), { label: "Adultos", adapters: ["serpapi_hotels", "generic"], group: "Hóspedes" }),
  min_stars: packageCriteriaShape.min_stars,
  board: packageCriteriaShape.board,
  min_hotel_rating: packageCriteriaShape.min_hotel_rating,
  max_price_per_night: field(z.number().positive().optional(), {
    label: "Diária máxima",
    unit: "R$",
    widget: "money",
    adapters: ["serpapi_hotels", "generic", "promobit", "pelando"],
    can_be_required: true,
    group: "Preço e condições",
  }),
  required: field(z.array(z.string()).default(["max_price_per_night"]), { label: "Critérios obrigatórios", widget: "chips", adapters: "all" }),
} as const;
export const HotelCriteria = z.object(hotelCriteriaShape);
export type HotelCriteria = z.infer<typeof HotelCriteria>;
