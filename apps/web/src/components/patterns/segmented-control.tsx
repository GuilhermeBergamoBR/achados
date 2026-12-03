"use client";

import { cn } from "@/lib/cn";

export function SegmentedControl<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-md bg-surface-muted p-1">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => {
              const i = options.findIndex((x) => x.value === value);
              const next = e.key === "ArrowRight" ? options[(i + 1) % options.length] : e.key === "ArrowLeft" ? options[(i - 1 + options.length) % options.length] : null;
              if (next) {
                e.preventDefault();
                onChange(next.value);
                (e.currentTarget.parentElement?.querySelector(`[data-v="${next.value}"]`) as HTMLButtonElement | null)?.focus();
              }
            }}
            data-v={o.value}
            tabIndex={selected ? 0 : -1}
            className={cn("press min-h-11 flex-1 rounded-sm px-3 text-label", selected ? "bg-surface text-text-primary shadow-sm" : "text-text-secondary")}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
