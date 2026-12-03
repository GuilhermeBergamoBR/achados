"use client";

import { ChevronDown } from "lucide-react";
import { forwardRef, useId, type SelectHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { FieldShell, inputClass } from "./text-field";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "children"> {
  label: string;
  options: SelectOption[];
  helperText?: string;
  error?: string | null;
  /** esconde o rótulo visualmente (ex.: filtros compactos), mantendo o nome acessível */
  hideLabel?: boolean;
}

/** Variante nativa: melhor para listas curtas (o celular abre o seletor do sistema). Listas longas usam BottomSheet. */
export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  { label, options, helperText, error, id, required, className, hideLabel, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  const select = (
    <div className="relative">
      <select
        ref={ref}
        id={fid}
        required={required}
        aria-label={hideLabel ? label : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${fid}-error` : helperText ? `${fid}-helper` : undefined}
        className={cn(inputClass, "appearance-none pr-11", className)}
        {...rest}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden size={20} strokeWidth={1.75} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-text-secondary" />
    </div>
  );
  if (hideLabel) return select;
  return (
    <FieldShell id={fid} label={label} required={required} helperText={helperText} error={error}>
      {select}
    </FieldShell>
  );
});
