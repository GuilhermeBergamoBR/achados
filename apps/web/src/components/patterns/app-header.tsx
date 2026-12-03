"use client";

import { ArrowLeft, X } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { IconButton } from "../primitives/icon-button";

export interface AppHeaderProps {
  title: string;
  subtitle?: string;
  variant?: "root" | "detail" | "wizard";
  /** destino do "voltar"; sem isso usa o histórico */
  backHref?: string;
  onBack?: () => void;
  backKind?: "back" | "close";
  actions?: ReactNode;
  sticky?: boolean;
  /** conteúdo abaixo do título (ex.: StepIndicator do wizard) */
  children?: ReactNode;
}

/**
 * root: h1 24/32 + subtítulo (telas das abas).
 * detail/wizard: voltar 44px + título 16 semibold (o h1 continua sendo o título, para leitores de tela).
 */
export function AppHeader({ title, subtitle, variant = "root", backHref, onBack, backKind = "back", actions, sticky = variant !== "root", children }: AppHeaderProps) {
  const router = useRouter();
  const back = () => {
    if (onBack) return onBack();
    if (backHref) return router.push(backHref as never);
    if (window.history.length > 1) router.back();
    else router.push("/achados");
  };
  return (
    <header className={cn("z-(--app-z-sticky) bg-background pt-safe", sticky && "sticky top-0 border-b border-border")}>
      <div className={cn("mx-auto flex min-h-14 w-full max-w-(--app-content-max-width) items-center gap-2 px-4", variant === "root" ? "py-3" : "py-1.5")}>
        {variant !== "root" && <IconButton icon={backKind === "close" ? X : ArrowLeft} accessibleLabel={backKind === "close" ? "Fechar" : "Voltar"} onClick={back} className="-ml-2.5" />}
        <div className="min-w-0 flex-1">
          <h1 tabIndex={-1} data-route-focus className={cn("break-words", variant === "root" ? "text-h1" : "text-body-strong")}>
            {title}
          </h1>
          {subtitle && <p className="text-caption text-text-secondary">{subtitle}</p>}
        </div>
        {actions && <div className="-mr-2.5 flex shrink-0 items-center">{actions}</div>}
      </div>
      {children && <div className="mx-auto w-full max-w-(--app-content-max-width) px-4 pb-3">{children}</div>}
    </header>
  );
}
