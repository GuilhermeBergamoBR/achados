"use client";

import type { LucideIcon } from "lucide-react";
import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

interface FieldShellProps {
  id: string;
  label: string;
  required?: boolean;
  helperText?: ReactNode;
  error?: string | null;
  children: ReactNode;
  className?: string;
  /** conteúdo à direita do rótulo (ex.: valor do slider) */
  labelAside?: ReactNode;
}

/** Rótulo sempre visível + ajuda/erro associados por aria-describedby. */
export function FieldShell({ id, label, required, helperText, error, children, className, labelAside }: FieldShellProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-label text-text-primary">
          {label}
          {required && (
            <span className="text-text-secondary">
              {" "}
              <span aria-hidden>*</span>
              <span className="sr-only">(obrigatório)</span>
            </span>
          )}
        </label>
        {labelAside}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-caption text-danger" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p id={`${id}-helper`} className="text-caption text-text-secondary">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}

export const inputClass =
  "min-h-13 w-full rounded-md border border-border-strong bg-surface px-4 text-body text-text-primary placeholder:text-text-tertiary disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-text-disabled aria-[invalid=true]:border-danger";

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label: string;
  helperText?: ReactNode;
  error?: string | null;
  leadingIcon?: LucideIcon;
  trailingAction?: ReactNode;
  containerClassName?: string;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, helperText, error, leadingIcon: Lead, trailingAction, id, required, containerClassName, className, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  const describedBy = error ? `${fid}-error` : helperText ? `${fid}-helper` : undefined;
  return (
    <FieldShell id={fid} label={label} required={required} helperText={helperText} error={error} className={containerClassName}>
      <div className="relative flex items-center">
        {Lead && <Lead aria-hidden size={20} strokeWidth={1.75} className="pointer-events-none absolute left-4 text-text-secondary" />}
        <input
          ref={ref}
          id={fid}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(inputClass, Lead && "pl-11", trailingAction && "pr-14", className)}
          {...rest}
        />
        {trailingAction && <div className="absolute right-1">{trailingAction}</div>}
      </div>
    </FieldShell>
  );
});

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  helperText?: ReactNode;
  error?: string | null;
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { label, helperText, error, id, required, className, maxLength, value, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  const count = typeof value === "string" ? value.length : undefined;
  return (
    <FieldShell
      id={fid}
      label={label}
      required={required}
      helperText={helperText}
      error={error}
      labelAside={
        maxLength && count !== undefined ? (
          <span className="text-caption text-text-secondary tabular" aria-live="polite">
            {count}/{maxLength}
          </span>
        ) : null
      }
    >
      <textarea
        ref={ref}
        id={fid}
        required={required}
        maxLength={maxLength}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${fid}-error` : helperText ? `${fid}-helper` : undefined}
        className={cn(inputClass, "min-h-28 resize-none py-3 [field-sizing:content]", className)}
        {...rest}
      />
    </FieldShell>
  );
});
