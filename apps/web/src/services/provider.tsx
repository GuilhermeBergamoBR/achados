"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createMockServices } from "./mock/mock-services";
import { readSimulation, syncSimulationFromUrl, type SimulationState } from "./simulation";
import type { Services } from "./types";

/**
 * Escolhe a implementação dos serviços. Hoje: mock (dados ilustrativos).
 * NEXT_PUBLIC_DATA_SOURCE=supabase entra no inc. 7.
 */
function createServices(): Services {
  const source = process.env.NEXT_PUBLIC_DATA_SOURCE ?? "mock";
  if (source !== "mock") throw new Error(`Fonte de dados "${source}" ainda não implementada (inc. 7).`);
  return createMockServices();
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
