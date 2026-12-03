import { Construction } from "lucide-react";
import { EmptyState } from "../patterns/states";

/** Tela ainda não implementada: deixa claro em qual incremento ela chega (sem fingir funcionalidade). */
export function Placeholder({ increment, what }: { increment: number; what: string }) {
  return <EmptyState icon={Construction} title="Em construção" description={`${what} chega no incremento ${increment} do plano.`} />;
}
