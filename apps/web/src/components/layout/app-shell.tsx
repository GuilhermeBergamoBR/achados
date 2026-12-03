import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { BottomNav } from "../patterns/bottom-nav";
import { RouteFocus } from "./route-focus";

/**
 * SafeAreaTop → AppHeader → MainContent (um scroll vertical) → BottomNav | StickyActionBar → SafeAreaBottom.
 * tabs: telas raiz (com navegação) · stack: detalhe/ajustes (sem navegação) · bare: login/onboarding.
 */
export function AppShell({ children, variant }: { children: ReactNode; variant: "tabs" | "stack" | "bare" }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <RouteFocus />
      {children}
      {variant === "tabs" && (
        <>
          {/* reserva o espaço da navegação para a última linha não ficar escondida */}
          <div aria-hidden className="h-[calc(64px+16px+var(--app-safe-area-bottom))] shrink-0" />
          <BottomNav />
        </>
      )}
    </div>
  );
}

/** Conteúdo principal da tela: largura máx. 640, padding 16, seções 24. */
export function Main({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main id="conteudo" className={cn("route-enter mx-auto flex w-full max-w-(--app-content-max-width) flex-1 flex-col gap-6 px-4 pb-6 pt-2", className)}>
      {children}
    </main>
  );
}
