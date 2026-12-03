"use client";

import { Plus, Radar, Settings, Sparkles, Store, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

interface NavItem {
  href: "/achados" | "/monitores" | "/lojas" | "/ajustes";
  label: string;
  icon: LucideIcon;
}

const LEFT: NavItem[] = [
  { href: "/achados", label: "Achados", icon: Sparkles },
  { href: "/monitores", label: "Monitores", icon: Radar },
];
const RIGHT: NavItem[] = [
  { href: "/lojas", label: "Lojas", icon: Store },
  { href: "/ajustes", label: "Ajustes", icon: Settings },
];

/** Quatro links + ação central "Criar" (não é aba). 64px + safe area. */
export function BottomNav({ unreadCount = 0 }: { unreadCount?: number }) {
  const path = usePathname();
  const item = (it: NavItem) => {
    const active = path === it.href || path.startsWith(`${it.href}/`);
    const Icon = it.icon;
    return (
      <li key={it.href} className="flex flex-1 justify-center">
        <Link
          href={it.href}
          aria-current={active ? "page" : undefined}
          className={cn("press relative flex h-16 w-full flex-col items-center justify-center gap-0.5 text-micro", active ? "text-primary" : "text-text-secondary")}
        >
          <Icon aria-hidden size={24} strokeWidth={active ? 2.25 : 1.75} />
          <span>{it.label}</span>
          {it.href === "/achados" && unreadCount > 0 && (
            <span className="absolute right-[calc(50%-20px)] top-2 size-2 rounded-full bg-danger ring-2 ring-surface">
              <span className="sr-only">{unreadCount} novos</span>
            </span>
          )}
        </Link>
      </li>
    );
  };
  return (
    <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-(--app-z-navigation) border-t border-border bg-surface pb-safe shadow-navigation">
      <ul className="mx-auto flex h-16 max-w-(--app-content-max-width) items-stretch">
        {LEFT.map(item)}
        <li className="flex flex-1 items-center justify-center">
          <Link
            href="/monitores/novo"
            aria-label="Criar monitoramento"
            className="press flex size-12 items-center justify-center rounded-full bg-primary text-on-primary shadow-md hover:bg-primary-hover"
          >
            <Plus aria-hidden size={24} strokeWidth={2} />
          </Link>
        </li>
        {RIGHT.map(item)}
      </ul>
    </nav>
  );
}
