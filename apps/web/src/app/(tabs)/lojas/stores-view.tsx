"use client";

import { CircleHelp, Plus, Search, SearchX, Store as StoreIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { SupportBadge } from "@/components/domain/badges";
import { StoreRow } from "@/components/domain/stores";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";
import { BottomSheet } from "@/components/patterns/overlays";
import { QueryView } from "@/components/patterns/query-view";
import { EmptyState } from "@/components/patterns/states";
import { buttonVariants } from "@/components/primitives/button";
import { Chip, ChipRow } from "@/components/primitives/chip";
import { Skeleton } from "@/components/primitives/skeleton";
import { inputClass } from "@/components/primitives/text-field";
import { useStores } from "@/data/hooks";
import { useOnline } from "@/data/online";
import { filterStores, STORE_CATEGORY_FILTERS, SUPPORT_LEVELS } from "@/domain/stores";
import type { RootCategoryId } from "@/domain/types";
import { cn } from "@/lib/cn";

/** Catálogo (screens §9A). Busca e categoria ficam na URL; o suporte vem do backend. */
export function StoresView() {
  const stores = useStores();
  const online = useOnline();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const cat = (params.get("categoria") ?? "all") as RootCategoryId | "all";
  const [levels, setLevels] = useState(false);

  const setParam = (k: string, v: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (v) next.set(k, v);
    else next.delete(k);
    const s = next.toString();
    router.replace(`${pathname}${s ? `?${s}` : ""}` as never, { scroll: false });
  };

  const addLink = (label = "Adicionar site", primary = true) =>
    online ? (
      <Link href="/lojas/adicionar" className={buttonVariants({ variant: primary ? "primary" : "outline", className: "mt-2" })}>
        {label}
      </Link>
    ) : (
      <p className="text-caption text-text-secondary">Conecte-se à internet para adicionar sites.</p>
    );

  return (
    <>
      <AppHeader
        title="Lojas e sites"
        subtitle="Onde buscamos seus achados."
        actions={
          online ? (
            <Link href="/lojas/adicionar" aria-label="Adicionar site" className="inline-flex size-11 items-center justify-center rounded-md hover:bg-surface-muted">
              <Plus aria-hidden size={24} strokeWidth={1.75} />
            </Link>
          ) : null
        }
      />
      <Main className="gap-4">
        <div className="relative flex items-center">
          <Search aria-hidden size={20} className="pointer-events-none absolute left-4 text-text-secondary" />
          <input
            type="search"
            aria-label="Buscar loja ou site"
            placeholder="Buscar loja ou site"
            defaultValue={q}
            onChange={(e) => setParam("q", e.target.value || null)}
            className={cn(inputClass, "pl-11")}
          />
        </div>
        <ChipRow label="Filtrar por categoria">
          {STORE_CATEGORY_FILTERS.map((f) => (
            <Chip key={f.value} label={f.label} selected={cat === f.value} onSelect={() => setParam("categoria", f.value === "all" ? null : f.value)} />
          ))}
        </ChipRow>
        <button type="button" onClick={() => setLevels(true)} className="flex min-h-11 items-center gap-2 self-start text-label text-primary underline underline-offset-4">
          <CircleHelp aria-hidden size={18} /> Entenda os níveis de suporte
        </button>

        <QueryView
          query={stores}
          skeleton={
            <div role="status" aria-busy="true" aria-label="Carregando lojas" className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-4">
                  <Skeleton variant="circle" width={40} height={40} />
                  <div className="flex flex-1 flex-col gap-2">
                    <Skeleton width="50%" />
                    <Skeleton width="35%" />
                  </div>
                </div>
              ))}
            </div>
          }
          isEmpty={(d) => d.length === 0}
          empty={{ icon: StoreIcon, title: "Nenhuma fonte cadastrada.", action: addLink() }}
          errorTitle="Não conseguimos carregar as lojas."
        >
          {(list) => {
            const visible = filterStores(list, q, cat);
            return (
              <>
                {visible.length === 0 ? (
                  <EmptyState icon={SearchX} compact title="Não encontramos lojas com esse nome." />
                ) : (
                  <ul aria-label="Lojas e sites" className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
                    {visible.map((s) => (
                      <StoreRow key={s.id} store={s} />
                    ))}
                  </ul>
                )}
                <section className="flex flex-col items-start gap-1 rounded-lg border border-dashed border-border-strong p-4">
                  <h2 className="text-body-strong">Não encontrou sua loja?</h2>
                  <p className="text-body text-text-secondary">Adicione o endereço de um site para testar.</p>
                  {addLink("Adicionar site", false)}
                </section>
              </>
            );
          }}
        </QueryView>
      </Main>

      <BottomSheet open={levels} onOpenChange={setLevels} title="Entenda os níveis de suporte">
        <ul className="flex flex-col gap-4">
          {SUPPORT_LEVELS.map((l) => (
            <li key={l.status} className="flex flex-col items-start gap-1">
              <SupportBadge status={l.status} />
              <p className="text-body">{l.description}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-caption text-text-secondary">O nível de cada fonte é definido pelo que o sistema consegue verificar de verdade, não pela popularidade da loja.</p>
      </BottomSheet>
    </>
  );
}
