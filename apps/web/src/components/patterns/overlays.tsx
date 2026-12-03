"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * Dialogs controlados (sem DialogTrigger) não sabem a quem devolver o foco ao fechar.
 * Guardamos o elemento focado no momento da abertura e o restauramos no fechamento.
 */
function useReturnFocus(open: boolean) {
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (open) opener.current = (document.activeElement as HTMLElement | null) ?? null;
  }, [open]);
  return (e: Event) => {
    const el = opener.current;
    if (el && document.contains(el)) {
      e.preventDefault();
      el.focus();
    }
  };
}
import { cn } from "@/lib/cn";
import { Button } from "../primitives/button";
import { IconButton } from "../primitives/icon-button";

/**
 * BottomSheet: semântica de diálogo (Radix), focus trap/restore, Escape, backdrop.
 * compact = altura do conteúdo · half = até 60% · full = até 92% (com scroll interno).
 */
export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  variant = "compact",
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  variant?: "compact" | "half" | "full";
}) {
  const onCloseAutoFocus = useReturnFocus(open);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-(--app-z-scrim) bg-scrim data-[state=open]:animate-[fade-in_var(--app-duration-medium)] data-[state=closed]:animate-[fade-out_var(--app-duration-normal)]" />
        <DialogPrimitive.Content
          onCloseAutoFocus={onCloseAutoFocus}
          className={cn(
            "fixed inset-x-0 bottom-0 z-(--app-z-sheet) mx-auto flex w-full max-w-(--app-content-max-width) flex-col rounded-t-2xl bg-surface-raised pb-safe shadow-lg outline-none",
            "data-[state=open]:animate-[sheet-in_var(--app-duration-medium)_var(--app-ease-enter)] data-[state=closed]:animate-[sheet-out_var(--app-duration-normal)_var(--app-ease-exit)]",
            variant === "half" && "max-h-[60dvh]",
            variant === "full" && "max-h-[92dvh]",
            variant === "compact" && "max-h-[92dvh]",
          )}
        >
          <div aria-hidden className="mx-auto mt-2 h-1 w-10 rounded-full bg-border-strong/40" />
          <div className="flex items-start gap-2 px-4 pt-3">
            <div className="min-w-0 flex-1 pt-2">
              <DialogPrimitive.Title className="text-h3">{title}</DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="mt-1 text-body text-text-secondary">{description}</DialogPrimitive.Description>
              ) : (
                <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close asChild>
              <IconButton icon={X} accessibleLabel="Fechar" className="-mr-2" />
            </DialogPrimitive.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{children}</div>
          {footer && <div className="flex gap-3 border-t border-border px-4 py-3 [&>*]:flex-1">{footer}</div>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/**
 * Dialog para ações destrutivas/irreversíveis. O foco inicial vai para a ação SEGURA (cancelar).
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancelar",
  destructive,
  onConfirm,
  loading,
  extraAction,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  loading?: boolean;
  /** ação alternativa (ex.: "Silenciar só para mim") */
  extraAction?: ReactNode;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const onCloseAutoFocus = useReturnFocus(open);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-(--app-z-scrim) bg-scrim data-[state=open]:animate-[fade-in_var(--app-duration-normal)]" />
        <DialogPrimitive.Content
          role="alertdialog"
          onCloseAutoFocus={onCloseAutoFocus}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            cancelRef.current?.focus();
          }}
          className="fixed left-1/2 top-1/2 z-(--app-z-dialog) w-[calc(100%-32px)] max-w-100 -translate-x-1/2 -translate-y-1/2 rounded-xl bg-surface-raised p-5 shadow-lg outline-none data-[state=open]:animate-[fade-in_var(--app-duration-normal)]"
        >
          <DialogPrimitive.Title className="text-h3">{title}</DialogPrimitive.Title>
          <DialogPrimitive.Description asChild>
            <div className="mt-2 text-body text-text-secondary">{description}</div>
          </DialogPrimitive.Description>
          <div className="mt-5 flex flex-col gap-2">
            <Button variant={destructive ? "danger" : "primary"} loading={loading} onClick={onConfirm} fullWidth>
              {confirmLabel}
            </Button>
            {extraAction}
            <DialogPrimitive.Close asChild>
              <Button ref={cancelRef} variant="outline" fullWidth disabled={loading}>
                {cancelLabel}
              </Button>
            </DialogPrimitive.Close>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
