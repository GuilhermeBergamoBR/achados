"use client";

import { Plus, Radar, SearchX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { MonitorCard } from "@/components/domain/monitor-card";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";
import { ConfirmDialog } from "@/components/patterns/overlays";
import { QueryView } from "@/components/patterns/query-view";
import { EmptyState } from "@/components/patterns/states";
import { useToast } from "@/components/patterns/toast";
import { buttonVariants } from "@/components/primitives/button";
import { Chip, ChipRow } from "@/components/primitives/chip";
import { Skeleton } from "@/components/primitives/skeleton";
import { useMonitorMutations, useMonitors, useSession, useStores } from "@/data/hooks";
import { useOnline } from "@/data/online";
import { partnerOf } from "@/domain/household";
import type { Monitor } from "@/domain/types";

type Filter = "all" | "active" | "paused" | "attention";
const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "active", label: "Ativos" },
  { value: "paused", label: "Pausados" },
  { value: "attention", label: "Com atenção" },
];

const matches = (m: Monitor, f: Filter) =>
  f === "all" || (f === "active" && m.status !== "paused") || (f === "paused" && m.status === "paused") || (f === "attention" && (m.status === "degraded" || m.status === "error"));

export function MonitorsView() {
  const router = useRouter();
  const toast = useToast();
  const online = useOnline();
  const monitors = useMonitors();
  const stores = useStores();
  const session = useSession();
  const { setPaused, archive } = useMonitorMutations();
  const [filter, setFilter] = useState<Filter>("all");
  const [archiving, setArchiving] = useState<Monitor | null>(null);
  const partner = session.data ? partnerOf(session.data.household) : null;
  const storeName = useMemo(() => new Map((stores.data ?? []).map((s) => [s.id, s.name])), [stores.data]);

  const togglePause = (m: Monitor) => {
    if (!online) return toast({ message: "Você precisa de internet para alterar monitoramentos.", variant: "warning" });
    const paused = m.status !== "paused";
    setPaused.mutate(
      { id: m.id, paused },
      {
        onSuccess: () => toast({ message: paused ? "Monitoramento pausado." : "Monitoramento reativado.", variant: "success" }),
        onError: () => toast({ message: "Não conseguimos salvar. Tente novamente.", variant: "error" }),
      },
    );
  };

  return (
    <>
      <AppHeader
        title="Monitoramentos"
        subtitle="O que estamos procurando por vocês."
        actions={
          <Link href="/monitores/novo" aria-label="Novo monitoramento" className="inline-flex size-11 items-center justify-center rounded-md hover:bg-surface-muted">
            <Plus aria-hidden size={24} strokeWidth={1.75} />
          </Link>
        }
      />
      <Main className="gap-4">
        <QueryView
          query={monitors}
          skeleton={
            <div role="status" aria-busy="true" aria-label="Carregando monitoramentos" className="flex flex-col gap-3">
              <Skeleton variant="card" height={72} />
              <Skeleton variant="card" height={180} />
              <Skeleton variant="card" height={180} />
            </div>
          }
          isEmpty={(d) => d.length === 0}
          empty={{
            icon: Radar,
            title: "Vamos encontrar algo bom?",
            description: "Crie um monitoramento para começar.",
            action: (
              <Link href="/monitores/novo" className={buttonVariants({ className: "mt-2" })}>
                Criar monitoramento
              </Link>
            ),
          }}
          errorTitle="Não conseguimos carregar seus monitoramentos."
        >
          {(list) => {
            const visible = list.filter((m) => matches(m, filter));
            const pausedCount = list.filter((m) => m.status === "paused").length;
            return (
              <>
                <div className="grid grid-cols-2 divide-x divide-border rounded-lg border border-border bg-surface py-3 text-center">
                  <p className="flex flex-col">
                    <span className="text-price tabular">{list.length - pausedCount}</span>
                    <span className="text-caption text-text-secondary">{list.length - pausedCount === 1 ? "Ativo" : "Ativos"}</span>
                  </p>
                  <p className="flex flex-col">
                    <span className="text-price tabular">{pausedCount}</span>
                    <span className="text-caption text-text-secondary">{pausedCount === 1 ? "Pausado" : "Pausados"}</span>
                  </p>
                </div>
                <ChipRow label="Filtrar monitoramentos">
                  {FILTERS.map((f) => (
                    <Chip key={f.value} label={f.label} selected={filter === f.value} onSelect={() => setFilter(f.value)} />
                  ))}
                </ChipRow>
                {visible.length === 0 ? (
                  <EmptyState icon={SearchX} compact title="Nenhum monitoramento com esse filtro." />
                ) : (
                  <ul className="flex flex-col gap-3">
                    {visible.map((m) => (
                      <li key={m.id}>
                        <MonitorCard
                          monitor={m}
                          storeNames={m.storeIds.map((id) => storeName.get(id) ?? id)}
                          partnerName={partner?.name}
                          busy={setPaused.isPending || archive.isPending}
                          onTogglePause={() => togglePause(m)}
                          onDuplicate={() => router.push(`/monitores/novo?duplicar=${m.id}` as never)}
                          onArchive={() => setArchiving(m)}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </>
            );
          }}
        </QueryView>
      </Main>

      <ConfirmDialog
        open={!!archiving}
        onOpenChange={(o) => !o && setArchiving(null)}
        title="Arquivar monitoramento?"
        description={
          <>
            Ele deixará de procurar novos achados. Os achados anteriores continuarão no histórico.
            {archiving?.recipient === "both" && " Este monitoramento é compartilhado: a mudança vale para vocês dois."}
          </>
        }
        confirmLabel="Arquivar"
        destructive
        loading={archive.isPending}
        onConfirm={() =>
          archiving &&
          archive.mutate(archiving.id, {
            onSuccess: () => {
              setArchiving(null);
              toast({ message: "Monitoramento arquivado.", variant: "success" });
            },
            onError: () => toast({ message: "Não conseguimos arquivar. Tente novamente.", variant: "error" }),
          })
        }
      />
    </>
  );
}
