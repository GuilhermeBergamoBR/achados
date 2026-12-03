import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export type BadgeVariant = "neutral" | "success" | "warning" | "danger" | "info" | "experimental";

const styles: Record<BadgeVariant, string> = {
  neutral: "bg-surface-muted text-text-secondary",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  experimental: "bg-persona-partner-soft text-persona-partner",
};

/** Não interativo; sempre texto (+ ícone opcional) além da cor. */
export function StatusBadge({ label, variant = "neutral", icon: Icon, className }: { label: string; variant?: BadgeVariant; icon?: LucideIcon; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-caption whitespace-nowrap", styles[variant], className)}>
      {Icon && <Icon aria-hidden size={14} strokeWidth={2} />}
      {label}
    </span>
  );
}
