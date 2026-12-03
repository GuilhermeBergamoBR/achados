import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Barra fixa acima da safe area (detalhe, wizard, formulários).
 * A página deve reservar espaço com <StickyActionBarSpacer /> para não cobrir o último conteúdo.
 */
export function StickyActionBar({ children, caption, className }: { children: ReactNode; caption?: ReactNode; className?: string }) {
  return (
    <div className={cn("fixed inset-x-0 bottom-0 z-(--app-z-navigation) border-t border-border bg-surface pb-safe", className)}>
      <div className="mx-auto flex w-full max-w-(--app-content-max-width) flex-col gap-1.5 px-4 py-3">
        <div className="flex gap-3 [&>*]:flex-1">{children}</div>
        {caption && <p className="text-center text-caption text-text-secondary">{caption}</p>}
      </div>
    </div>
  );
}

export function StickyActionBarSpacer({ withCaption }: { withCaption?: boolean }) {
  return <div aria-hidden className={withCaption ? "h-[calc(52px+24px+28px)]" : "h-[calc(52px+24px+8px)]"} />;
}
