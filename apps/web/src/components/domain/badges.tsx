import {
  Ban,
  Check,
  FlaskConical,
  HeartPulse,
  House,
  Laptop,
  Plane,
  Shapes,
  Shirt,
  Ticket,
  TriangleAlert,
  UserRound,
  UsersRound,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { StatusBadge } from "../primitives/status-badge";

export type Recipient = "self" | "partner" | "both";
export type SupportStatus = "supported" | "partial" | "experimental" | "unavailable";

/** Eu (azul) · [nome] (violeta) · Ambos (verde). Sempre texto + ícone, nunca só cor. */
export function PersonaBadge({ recipient, partnerName, className }: { recipient: Recipient; partnerName?: string; className?: string }) {
  const label = recipient === "self" ? "Eu" : recipient === "partner" ? (partnerName ?? "Ela") : "Ambos";
  const Icon = recipient === "both" ? UsersRound : UserRound;
  const tone =
    recipient === "self"
      ? "bg-persona-self-soft text-persona-self"
      : recipient === "partner"
        ? "bg-persona-partner-soft text-persona-partner"
        : "bg-persona-both-soft text-persona-both";
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-caption whitespace-nowrap", tone, className)}>
      <Icon aria-hidden size={14} strokeWidth={2} />
      <span>
        <span className="sr-only">Para: </span>
        {label}
      </span>
    </span>
  );
}

/** Mapeamento de tokens.json → icons.category. Categorias customizadas usam ícones permitidos; fallback Shapes. */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  travel: Plane,
  viagens: Plane,
  food: Utensils,
  comida: Utensils,
  home: House,
  casa: House,
  electronics: Laptop,
  eletronicos: Laptop,
  fashion: Shirt,
  moda: Shirt,
  health: HeartPulse,
  saude: HeartPulse,
  leisure: Ticket,
  lazer: Ticket,
  other: Shapes,
  outros: Shapes,
};

export function CategoryIcon({ categoryId, size = 20, container = false, className }: { categoryId: string; size?: number; container?: boolean; className?: string }) {
  const Icon = CATEGORY_ICONS[categoryId] ?? Shapes;
  if (!container) return <Icon aria-hidden size={size} strokeWidth={1.75} className={className} />;
  return (
    <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary", className)}>
      <Icon aria-hidden size={size} strokeWidth={1.75} />
    </span>
  );
}

const SUPPORT: Record<SupportStatus, { label: string; variant: "success" | "warning" | "experimental" | "danger"; icon: LucideIcon }> = {
  supported: { label: "Suportado", variant: "success", icon: Check },
  partial: { label: "Parcial", variant: "warning", icon: TriangleAlert },
  experimental: { label: "Experimental", variant: "experimental", icon: FlaskConical },
  unavailable: { label: "Indisponível", variant: "danger", icon: Ban },
};

/** O backend determina o suporte; aqui só a apresentação. */
export function SupportBadge({ status }: { status: SupportStatus }) {
  const s = SUPPORT[status];
  return <StatusBadge label={s.label} variant={s.variant} icon={s.icon} />;
}
