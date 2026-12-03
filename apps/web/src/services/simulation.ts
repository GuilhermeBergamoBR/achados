/**
 * Chave de simulação de estados (inc. 2): ?estado=carregando|erro|vazio|offline|normal
 * Fica na sessão do navegador até ser trocada; vale para todos os serviços mock.
 * Serve para revisar e testar os estados de cada tela sem backend.
 */
export type SimulationState = "normal" | "carregando" | "erro" | "vazio" | "offline";
export const SIMULATION_STATES: SimulationState[] = ["normal", "carregando", "erro", "vazio", "offline"];
const KEY = "achados-simulacao";

export function readSimulation(): SimulationState {
  if (typeof window === "undefined") return "normal";
  try {
    const v = sessionStorage.getItem(KEY) as SimulationState | null;
    return v && SIMULATION_STATES.includes(v) ? v : "normal";
  } catch {
    return "normal";
  }
}

export function writeSimulation(s: SimulationState) {
  try {
    if (s === "normal") sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, s);
  } catch {
    /* sem armazenamento: vale só para esta página */
  }
  window.dispatchEvent(new CustomEvent("achados:simulacao", { detail: s }));
}

/** Lê ?estado= da URL atual (chamado ao abrir o app). */
export function syncSimulationFromUrl() {
  const v = new URLSearchParams(window.location.search).get("estado") as SimulationState | null;
  if (v && SIMULATION_STATES.includes(v)) writeSimulation(v);
}
