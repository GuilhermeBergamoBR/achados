"use client";

import { useEffect, useId, useState } from "react";
import { cn } from "@/lib/cn";
import { formatCents, parseBRLToCents } from "@/lib/money";
import { FieldShell, inputClass } from "./text-field";

export interface CurrencyFieldProps {
  label: string;
  /** valor em centavos inteiros; vazio = null (nunca zero falso) */
  valueInCents: number | null;
  onChange: (cents: number | null) => void;
  min?: number;
  max?: number;
  helperText?: string;
  error?: string | null;
  required?: boolean;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
}

/** Campo de dinheiro em R$: aceita "350", "350,5", "1.200,00"; exibe formatado ao sair do campo. */
export function CurrencyField({ label, valueInCents, onChange, min, max, helperText, error, required, placeholder = "0,00", disabled, id }: CurrencyFieldProps) {
  const auto = useId();
  const fid = id ?? auto;
  const [text, setText] = useState(valueInCents === null ? "" : formatCents(valueInCents, { symbol: false }));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setText(valueInCents === null ? "" : formatCents(valueInCents, { symbol: false }));
  }, [valueInCents, focused]);

  const rangeError =
    valueInCents !== null && min !== undefined && valueInCents < min
      ? `O valor mínimo é ${formatCents(min)}.`
      : valueInCents !== null && max !== undefined && valueInCents > max
        ? `O valor máximo é ${formatCents(max)}.`
        : null;
  const shownError = error ?? rangeError;

  return (
    <FieldShell id={fid} label={label} required={required} helperText={helperText} error={shownError}>
      <div className="relative flex items-center">
        <span aria-hidden className="pointer-events-none absolute left-4 text-body text-text-secondary">
          R$
        </span>
        <input
          id={fid}
          inputMode="decimal"
          autoComplete="off"
          disabled={disabled}
          required={required}
          placeholder={placeholder}
          value={text}
          aria-invalid={shownError ? true : undefined}
          aria-describedby={shownError ? `${fid}-error` : helperText ? `${fid}-helper` : undefined}
          className={cn(inputClass, "pl-11 tabular")}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            setText(valueInCents === null ? "" : formatCents(valueInCents, { symbol: false }));
          }}
          onChange={(e) => {
            const raw = e.target.value.replace(/[^\d.,]/g, "");
            setText(raw);
            onChange(parseBRLToCents(raw));
          }}
        />
      </div>
    </FieldShell>
  );
}
