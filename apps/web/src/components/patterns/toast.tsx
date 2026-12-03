"use client";

import { CircleAlert, CircleCheck, Info, TriangleAlert, Undo2 } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ToastVariant = "success" | "info" | "warning" | "error" | "undo";

export interface ToastOptions {
  message: string;
  variant?: ToastVariant;
  actionLabel?: string;
  onAction?: () => void;
  /** ms; padrão 4000, undo ≥ 8000 */
  duration?: number;
}

interface ToastItem extends Required<Pick<ToastOptions, "message" | "variant" | "duration">> {
  id: number;
  actionLabel?: string;
  onAction?: () => void;
}

const ToastContext = createContext<((t: ToastOptions) => void) | null>(null);

const ICON = { success: CircleCheck, info: Info, warning: TriangleAlert, error: CircleAlert, undo: Undo2 } as const;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const show = useCallback((t: ToastOptions) => {
    const variant = t.variant ?? "info";
    const duration = Math.max(t.duration ?? 4000, variant === "undo" ? 8000 : 0);
    setItems((xs) => [...xs.slice(-2), { id: ++seq.current, message: t.message, variant, duration, actionLabel: t.actionLabel, onAction: t.onAction }]);
  }, []);
  const remove = useCallback((id: number) => setItems((xs) => xs.filter((x) => x.id !== id)), []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {/* acima da navegação/barra de ação; aria-live educado para não interromper */}
      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(64px+16px+var(--app-safe-area-bottom))] z-(--app-z-toast) flex flex-col items-center gap-2 px-4">
        {items.map((t) => (
          <ToastView key={t.id} item={t} onDone={() => remove(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastView({ item, onDone }: { item: ToastItem; onDone: () => void }) {
  const [paused, setPaused] = useState(false);
  const left = useRef(item.duration);
  useEffect(() => {
    if (paused) return;
    const start = Date.now();
    const t = setTimeout(onDone, left.current);
    return () => {
      clearTimeout(t);
      left.current -= Date.now() - start;
    };
  }, [paused, onDone]);
  const Icon = ICON[item.variant];
  return (
    <div
      className={cn(
        "pointer-events-auto flex w-full max-w-(--app-content-max-width) items-center gap-3 rounded-lg bg-text-primary px-4 py-3 text-background shadow-lg animate-[fade-up_var(--app-duration-normal)_var(--app-ease-enter)]",
      )}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <Icon aria-hidden size={20} strokeWidth={1.75} className="shrink-0" />
      <p className="min-w-0 flex-1 text-body">{item.message}</p>
      {item.actionLabel && (
        <button
          type="button"
          className="min-h-11 shrink-0 rounded-md px-2 text-body-strong underline underline-offset-4"
          onClick={() => {
            item.onAction?.();
            onDone();
          }}
        >
          {item.actionLabel}
        </button>
      )}
    </div>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast fora do ToastProvider");
  return ctx;
}
