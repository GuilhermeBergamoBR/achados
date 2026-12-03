/* Componentes de estado: sem "use client" para poderem ser usados em Server Components (ícones são funções). */
import { CircleAlert, RefreshCw, WifiOff, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatAbsolute } from "@/lib/dates";
import { Button } from "../primitives/button";

export function EmptyState({ icon: Icon, title, description, actionLabel, onAction, action, compact }: { icon: LucideIcon; title: string; description?: string; actionLabel?: string; onAction?: () => void; action?: ReactNode; compact?: boolean }) {
  return (
    <section className={cn("flex flex-col items-center gap-3 text-center", compact ? "py-6" : "px-4 py-12")}>
      <span className="flex size-20 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Icon aria-hidden size={compact ? 32 : 48} strokeWidth={1.5} />
      </span>
      <h2 className="text-h2">{title}</h2>
      {description && <p className="max-w-80 text-body text-text-secondary">{description}</p>}
      {action ?? (actionLabel && onAction && <Button onClick={onAction} className="mt-2">{actionLabel}</Button>)}
    </section>
  );
}

export function ErrorState({
  title = "Não conseguimos carregar esta página.",
  description,
  retryLabel = "Tentar novamente",
  onRetry,
  technicalCode,
  compact,
}: {
  title?: string;
  description?: string;
  retryLabel?: string;
  onRetry?: () => void;
  technicalCode?: string;
  compact?: boolean;
}) {
  return (
    <section role="alert" className={cn("flex flex-col items-center gap-3 text-center", compact ? "py-6" : "px-4 py-12")}>
      <span className="flex size-20 items-center justify-center rounded-full bg-danger-soft text-danger">
        <CircleAlert aria-hidden size={compact ? 32 : 48} strokeWidth={1.5} />
      </span>
      <h2 className="text-h2">{title}</h2>
      {description && <p className="max-w-80 text-body text-text-secondary">{description}</p>}
      {onRetry && (
        <Button variant="outline" leadingIcon={RefreshCw} onClick={onRetry} className="mt-2">
          {retryLabel}
        </Button>
      )}
      {technicalCode && <p className="text-micro text-text-tertiary">Código: {technicalCode}</p>}
    </section>
  );
}

/** Aviso não bloqueante. Com cache: conteúdo + timestamps absolutos; preço em cache nunca é "atual". */
export function OfflineBanner({ lastSyncedAt, hasCachedData, onRetry }: { lastSyncedAt?: Date | null; hasCachedData: boolean; onRetry?: () => void }) {
  return (
    <div role="status" className="flex items-start gap-3 rounded-md bg-warning-soft px-4 py-3 text-warning">
      <WifiOff aria-hidden size={20} strokeWidth={1.75} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-body-strong">Você está offline.</p>
        <p className="text-caption">
          {hasCachedData ? "Mostrando dados da última atualização." : "Conecte-se à internet para carregar esta página."}
          {hasCachedData && lastSyncedAt && <> Atualizado em {formatAbsolute(lastSyncedAt)}.</>}
        </p>
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="min-h-11 shrink-0 rounded-md px-2 text-label underline underline-offset-4">
          Tentar
        </button>
      )}
    </div>
  );
}

export function StepIndicator({ currentStep, totalSteps, label }: { currentStep: number; totalSteps: number; label: string }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-caption text-text-secondary">
        Etapa {currentStep} de {totalSteps} · {label}
      </p>
      <div role="progressbar" aria-label="Progresso" aria-valuemin={1} aria-valuemax={totalSteps} aria-valuenow={currentStep} aria-valuetext={`Etapa ${currentStep} de ${totalSteps}: ${label}`} className="h-1 overflow-hidden rounded-full bg-surface-selected">
        <span className="block h-full rounded-full bg-primary transition-[width] duration-(--app-duration-normal)" style={{ width: `${(currentStep / totalSteps) * 100}%` }} />
      </div>
    </div>
  );
}

