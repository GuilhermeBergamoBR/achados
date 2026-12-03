"use client";

import type { LucideIcon } from "lucide-react";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface ChipProps {
  label: string;
  icon?: LucideIcon;
  selected?: boolean;
  onSelect?: () => void;
  removable?: boolean;
  onRemove?: () => void;
  disabled?: boolean;
  variant?: "filter" | "category" | "tag" | "persona";
  className?: string;
}

/** Visual 32px, área de toque ≥ 44px (padding vertical transparente). Tags estáticas não são botões. */
export function Chip({ label, icon: Icon, selected = false, onSelect, removable, onRemove, disabled, variant = "filter", className }: ChipProps) {
  const visual = cn(
    "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-label whitespace-nowrap",
    selected ? "border-primary bg-primary text-on-primary" : "border-border-strong bg-surface text-text-primary",
    disabled && "opacity-60",
  );
  const inner: ReactNode = (
    <span className={visual}>
      {Icon && <Icon aria-hidden size={16} strokeWidth={1.75} />}
      {label}
    </span>
  );

  if (variant === "tag" && !onSelect) {
    return (
      <span className={cn("inline-flex items-center", className)}>
        <span className={cn(visual, "border-border bg-surface-muted")}>
          {Icon && <Icon aria-hidden size={16} strokeWidth={1.75} />}
          {label}
        </span>
        {removable && (
          <button type="button" onClick={onRemove} aria-label={`Remover ${label}`} className="-ml-1 inline-flex size-11 items-center justify-center rounded-full text-text-secondary">
            <X size={16} aria-hidden />
          </button>
        )}
      </span>
    );
  }

  return (
    <button type="button" aria-pressed={selected} disabled={disabled} onClick={onSelect} className={cn("press inline-flex min-h-11 items-center py-1.5", className)}>
      {inner}
    </button>
  );
}

/** Fileira de chips com rolagem horizontal (nunca cria overflow da página). */
export function ChipRow({ children, label, className }: { children: ReactNode; label: string; className?: string }) {
  return (
    <div role="group" aria-label={label} className={cn("no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4", className)}>
      {children}
    </div>
  );
}
