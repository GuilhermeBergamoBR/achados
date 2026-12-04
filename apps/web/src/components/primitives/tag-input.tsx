"use client";

import { X } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";
import { FieldShell, inputClass } from "./text-field";

/**
 * Lista de valores curtos (marcas, aeroportos, cozinhas). Enter ou vírgula adiciona; cada tag tem remover acessível.
 * `suggestions` vira chips tocáveis para quem não quer digitar.
 */
export function TagInput({
  label,
  values,
  onChange,
  placeholder,
  helperText,
  error,
  disabled,
  transform = (s) => s,
  suggestions = [],
  maxItems = 20,
}: {
  label: string;
  values: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  helperText?: string;
  error?: string | null;
  disabled?: boolean;
  transform?: (s: string) => string;
  suggestions?: string[];
  maxItems?: number;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const add = (raw: string) => {
    const v = transform(raw.trim());
    if (!v || values.includes(v) || values.length >= maxItems) return;
    onChange([...values, v]);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === "Enter" || e.key === ",") && text.trim()) {
      e.preventDefault();
      add(text);
      setText("");
    } else if (e.key === "Backspace" && !text && values.length) onChange(values.slice(0, -1));
  };
  const open = suggestions.filter((s) => !values.includes(transform(s)));
  return (
    <FieldShell id={id} label={label} helperText={helperText ?? "Toque em Enter para adicionar."} error={error}>
      {values.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={`${label} adicionadas`}>
          {values.map((v) => (
            <li key={v} className="flex items-center rounded-full border border-border bg-surface-muted pl-3 text-label">
              {v}
              <button type="button" disabled={disabled} onClick={() => onChange(values.filter((x) => x !== v))} aria-label={`Remover ${v}`} className="flex size-11 items-center justify-center rounded-full text-text-secondary">
                <X aria-hidden size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        id={id}
        value={text}
        disabled={disabled}
        placeholder={placeholder}
        aria-describedby={error ? `${id}-error` : `${id}-helper`}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKey}
        onBlur={() => {
          if (text.trim()) {
            add(text);
            setText("");
          }
        }}
        enterKeyHint="done"
        className={cn(inputClass)}
      />
      {open.length > 0 && !disabled && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Sugestões para ${label}`}>
          {open.slice(0, 8).map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className="min-h-11 rounded-full border border-dashed border-border-strong px-3 text-label text-text-secondary">
              + {s}
            </button>
          ))}
        </div>
      )}
    </FieldShell>
  );
}
