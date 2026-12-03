"use client";

import * as SliderPrimitive from "@radix-ui/react-slider";
import { useId } from "react";

export interface SliderProps {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  formatValue?: (v: number) => string;
  helperText?: string;
  /** mostra também um campo numérico (alternativa acessível ao arraste) */
  withNumberInput?: boolean;
}

export function Slider({ label, value, onChange, min = 0, max = 100, step = 1, formatValue = String, helperText, withNumberInput = true }: SliderProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <span id={`${id}-label`} className="text-label text-text-primary">
          {label}
        </span>
        {withNumberInput ? (
          <label className="flex items-center gap-1 text-body-strong">
            <span className="sr-only">{label} (valor)</span>
            <input
              type="number"
              inputMode="numeric"
              min={min}
              max={max}
              step={step}
              value={value}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, Math.round(n))));
              }}
              className="min-h-11 w-20 rounded-md border border-border-strong bg-surface px-2 text-right tabular"
            />
          </label>
        ) : (
          <span className="text-body-strong tabular">{formatValue(value)}</span>
        )}
      </div>
      <SliderPrimitive.Root
        className="relative flex h-11 touch-none select-none items-center"
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([v]) => v !== undefined && onChange(v)}
        aria-labelledby={`${id}-label`}
      >
        <SliderPrimitive.Track className="relative h-1.5 grow rounded-full bg-surface-selected">
          <SliderPrimitive.Range className="absolute h-full rounded-full bg-primary" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb aria-valuetext={formatValue(value)} aria-labelledby={`${id}-label`} className="block size-7 rounded-full border-2 border-primary bg-surface shadow-md" />
      </SliderPrimitive.Root>
      {helperText && <p className="text-caption text-text-secondary">{helperText}</p>}
    </div>
  );
}
