"use client";

import { Radar } from "lucide-react";
import { StatusBadge } from "@/components/primitives/status-badge";
import { RadioGroup } from "@/components/primitives/choice-controls";
import { QueryView } from "@/components/patterns/query-view";
import { Skeleton } from "@/components/primitives/skeleton";
import { useMonitors } from "@/data/hooks";
import { STATUS_LABEL } from "@/domain/monitors";
import { useSimulation } from "@/services/provider";
import { SIMULATION_STATES, writeSimulation, type SimulationState } from "@/services/simulation";

const LABELS: Record<SimulationState, string> = {
  normal: "Normal",
  carregando: "Carregando",
  erro: "Erro",
  vazio: "Vazio",
  offline: "Offline",
};

/** Liga a simulação de estados e mostra o efeito numa consulta real dos serviços (mock). */
export function SimulationSection() {
  const sim = useSimulation();
  const monitors = useMonitors();
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-h2">Simulação de estados</h2>
      <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4">
        <RadioGroup
          legend="Estado dos dados"
          value={sim}
          onValueChange={(v) => writeSimulation(v as SimulationState)}
          options={SIMULATION_STATES.map((s) => ({ value: s, label: LABELS[s] }))}
        />
        <p className="text-caption text-text-secondary">Também funciona pela URL, por exemplo /achados?estado=erro. Vale para todo o app até você voltar para Normal.</p>
        <div className="flex flex-col gap-2 rounded-md bg-surface-muted p-3">
          <p className="text-label">Prévia: monitoramentos (dados de demonstração)</p>
          <QueryView
            query={monitors}
            skeleton={
              <div role="status" className="flex flex-col gap-2" aria-label="Carregando monitoramentos">
                <Skeleton height={20} width="70%" />
                <Skeleton height={20} width="55%" />
                <Skeleton height={20} width="62%" />
              </div>
            }
            isEmpty={(d) => d.length === 0}
            empty={{ icon: Radar, title: "Vamos encontrar algo bom?", description: "Crie um monitoramento para começar." }}
            errorTitle="Não conseguimos carregar seus monitoramentos."
          >
            {(list) => (
              <ul className="flex flex-col gap-1.5">
                {list.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-2 text-body">
                    <span className="min-w-0 truncate">{m.name}</span>
                    <StatusBadge label={STATUS_LABEL[m.status]} variant={m.status === "active" ? "success" : m.status === "paused" ? "neutral" : "warning"} />
                  </li>
                ))}
              </ul>
            )}
          </QueryView>
        </div>
      </div>
    </section>
  );
}
