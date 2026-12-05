"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { lazyServices } from "./lazy";
import { readSimulation, syncSimulationFromUrl, type SimulationState } from "./simulation";
import type { Services } from "./types";

/**
 * Escolhe a implementação dos serviços: Supabase em produção (NEXT_PUBLIC_DATA_SOURCE=supabase),
 * mock com dados ilustrativos em desenvolvimento, CI e prévias.
 */
function createServices(): Services {
  // constante de build: só a implementação escolhida vira chunk (e é carregada em paralelo)
  return process.env.NEXT_PUBLIC_DATA_SOURCE === "supabase" && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ? lazyServices(() => import("./supabase/supabase-services").then((m) => m.createSupabaseServices()))
    : lazyServices(() => import("./mock/mock-services").then((m) => m.createMockServices()));
}

const ServicesContext = createContext<Services | null>(null);
const SimulationContext = createContext<SimulationState>("normal");

export function ServicesProvider({ children, services }: { children: ReactNode; services?: Services }) {
  const value = useMemo(() => services ?? createServices(), [services]);
  const [sim, setSim] = useState<SimulationState>("normal");
  useEffect(() => {
    syncSimulationFromUrl();
    setSim(readSimulation());
    const on = (e: Event) => setSim((e as CustomEvent<SimulationState>).detail);
    window.addEventListener("achados:simulacao", on);
    return () => window.removeEventListener("achados:simulacao", on);
  }, []);
  return (
    <ServicesContext.Provider value={value}>
      <SimulationContext.Provider value={sim}>{children}</SimulationContext.Provider>
    </ServicesContext.Provider>
  );
}

export function useServices(): Services {
  const s = useContext(ServicesContext);
  if (!s) throw new Error("useServices fora do ServicesProvider");
  return s;
}

export function useSimulation(): SimulationState {
  return useContext(SimulationContext);
}
