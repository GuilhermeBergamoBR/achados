import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Linha de navegação de ajustes: ≥ 56px, ícone 20, chevron 16. */
export function ListRow({ href, icon: Icon, label, description, trailing }: { href: string; icon: LucideIcon; label: string; description?: string; trailing?: ReactNode }) {
  return (
    <li>
      <Link href={href as never} className="press flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-surface-muted">
        <Icon aria-hidden size={20} strokeWidth={1.75} className="shrink-0 text-text-secondary" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-body">{label}</span>
          {description && <span className="text-caption text-text-secondary">{description}</span>}
        </span>
        {trailing}
        <ChevronRight aria-hidden size={16} strokeWidth={1.75} className="shrink-0 text-text-secondary" />
      </Link>
    </li>
  );
}

export function ListSection({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("flex flex-col gap-2", className)}>
      {title && <h2 className="px-1 text-label text-text-secondary">{title}</h2>}
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">{children}</ul>
    </section>
  );
}
