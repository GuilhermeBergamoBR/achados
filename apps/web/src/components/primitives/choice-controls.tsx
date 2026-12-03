"use client";

import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { Check, Minus } from "lucide-react";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

interface ChoiceRowProps {
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  /** por que está desabilitado (lido por leitores de tela e mostrado abaixo) */
  disabledReason?: string;
  error?: string | null;
}

/** Linha inteira clicável, mínimo 44px, rótulo + descrição. */
function Row({ id, control, label, description, disabled, disabledReason, error, controlFirst = true }: ChoiceRowProps & { id: string; control: ReactNode; controlFirst?: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={cn("flex min-h-11 cursor-pointer items-start gap-3 py-2.5", disabled && "cursor-not-allowed", !controlFirst && "justify-between")}>
        {controlFirst && <span className="pt-0.5">{control}</span>}
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className={cn("text-body text-text-primary", disabled && "text-text-secondary")}>{label}</span>
          {description && <span className="text-caption text-text-secondary">{description}</span>}
          {disabled && disabledReason && <span className="text-caption text-text-secondary">{disabledReason}</span>}
        </span>
        {!controlFirst && <span className="shrink-0 pt-0.5">{control}</span>}
      </label>
      {error && (
        <p className="text-caption text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function Checkbox({
  checked,
  onCheckedChange,
  indeterminate,
  ...row
}: ChoiceRowProps & { checked: boolean; onCheckedChange: (v: boolean) => void; indeterminate?: boolean; id?: string }) {
  const auto = useId();
  const id = row.id ?? auto;
  return (
    <Row
      {...row}
      id={id}
      control={
        <CheckboxPrimitive.Root
          id={id}
          checked={indeterminate ? "indeterminate" : checked}
          onCheckedChange={(v) => onCheckedChange(v === true)}
          disabled={row.disabled}
          aria-invalid={row.error ? true : undefined}
          className="flex size-6 items-center justify-center rounded-sm border-2 border-border-strong bg-surface data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary disabled:opacity-60"
        >
          <CheckboxPrimitive.Indicator className="text-on-primary">
            {indeterminate ? <Minus size={16} strokeWidth={3} aria-hidden /> : <Check size={16} strokeWidth={3} aria-hidden />}
          </CheckboxPrimitive.Indicator>
        </CheckboxPrimitive.Root>
      }
    />
  );
}

export function Switch({ checked, onCheckedChange, ...row }: ChoiceRowProps & { checked: boolean; onCheckedChange: (v: boolean) => void; id?: string }) {
  const auto = useId();
  const id = row.id ?? auto;
  return (
    <Row
      {...row}
      id={id}
      controlFirst={false}
      control={
        <SwitchPrimitive.Root
          id={id}
          checked={checked}
          onCheckedChange={onCheckedChange}
          disabled={row.disabled}
          className="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border-2 border-border-strong bg-surface-muted transition-colors duration-(--app-duration-fast) data-[state=checked]:border-primary data-[state=checked]:bg-primary disabled:opacity-60"
        >
          <SwitchPrimitive.Thumb className="block size-5 translate-x-0.5 rounded-full bg-text-secondary shadow-sm transition-transform duration-(--app-duration-fast) data-[state=checked]:translate-x-[22px] data-[state=checked]:bg-on-primary" />
        </SwitchPrimitive.Root>
      }
    />
  );
}

export interface RadioOption {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  disabledReason?: string;
}

export function RadioGroup({ legend, options, value, onValueChange, className, hideLegend }: { legend: string; options: RadioOption[]; value: string | null; onValueChange: (v: string) => void; className?: string; hideLegend?: boolean }) {
  const base = useId();
  return (
    <fieldset className={cn("flex flex-col", className)}>
      <legend className={cn("mb-1 text-label text-text-primary", hideLegend && "sr-only")}>{legend}</legend>
      <RadioGroupPrimitive.Root value={value ?? undefined} onValueChange={onValueChange} className="flex flex-col">
        {options.map((o) => {
          const id = `${base}-${o.value}`;
          return (
            <Row
              key={o.value}
              id={id}
              label={o.label}
              description={o.description}
              disabled={o.disabled}
              disabledReason={o.disabledReason}
              control={
                <RadioGroupPrimitive.Item
                  id={id}
                  value={o.value}
                  disabled={o.disabled}
                  className="flex size-6 items-center justify-center rounded-full border-2 border-border-strong bg-surface data-[state=checked]:border-primary disabled:opacity-60"
                >
                  <RadioGroupPrimitive.Indicator className="block size-3 rounded-full bg-primary" />
                </RadioGroupPrimitive.Item>
              }
            />
          );
        })}
      </RadioGroupPrimitive.Root>
    </fieldset>
  );
}
