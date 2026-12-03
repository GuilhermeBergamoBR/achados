"use client";

import { FlaskConical } from "lucide-react";
import { useSimulation } from "@/services/provider";
import { writeSimulation } from "@/services/simulation";

const LABEL = { carregando: "Carregando", erro: "Erro", vazio: "Vazio", offline: "Offline", normal: "Normal" } as const;

/** Faixa discreta que lembra que a simulação de estados está ligada (só aparece fora do "normal"). */
export function SimulationBanner() {
  const sim = useSimulation();
  if (sim === "normal") return null;
  return (
    <div role="status" className="sticky top-0 z-(--app-z-toast) flex items-center justify-center gap-2 bg-persona-partner-soft px-4 pt-safe text-caption text-persona-partner">
      <FlaskConical aria-hidden size={14} />
      <span className="py-1.5">Simulação de estado: {LABEL[sim]}</span>
      <button type="button" onClick={() => writeSimulation("normal")} className="min-h-8 rounded-sm px-2 underline underline-offset-2">
        Sair
      </button>
    </div>
  );
}
