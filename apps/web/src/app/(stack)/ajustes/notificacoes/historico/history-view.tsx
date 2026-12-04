"use client";

import { BellOff, CheckCheck } from "lucide-react";
import { useState } from "react";
import { NotificationHistoryRow } from "@/components/domain/notifications";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";
import { QueryView } from "@/components/patterns/query-view";
import { EmptyState } from "@/components/patterns/states";
import { useToast } from "@/components/patterns/toast";
import { Chip, ChipRow } from "@/components/primitives/chip";
import { Skeleton } from "@/components/primitives/skeleton";
import { useMarkAllRead, useMarkNotificationRead, useNotificationHistory } from "@/data/hooks";
import { useOnline } from "@/data/online";
import { groupHistoryByDay } from "@/domain/notifications";

type Filter = "all" | "individual" | "urgent" | "digest";
const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "individual", label: "Individuais" },
  { value: "urgent", label: "Urgentes" },
  { value: "digest", label: "Resumos" },
];

/** Histórico (screens §12B): só os avisos da pessoa logada; abrir marca como lido. */
export function HistoryView() {
  const [filter, setFilter] = useState<Filter>("all");
  const history = useNotificationHistory(filter);
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllRead();
  const online = useOnline();
  const toast = useToast();
  const hasUnread = (history.data ?? []).some((h) => !h.read);

  return (
    <>
      <AppHeader title="Histórico de notificações" variant="detail" backHref="/ajustes" />
      <Main className="gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ChipRow label="Filtrar avisos">
            {FILTERS.map((f) => (
              <Chip key={f.value} label={f.label} selected={filter === f.value} onSelect={() => setFilter(f.value)} />
            ))}
          </ChipRow>
        </div>
        {hasUnread && (
          <button
            type="button"
            disabled={!online || markAll.isPending}
            onClick={() => markAll.mutate(undefined, { onError: () => toast({ message: "Não conseguimos marcar como lidas. Tente novamente.", variant: "error" }) })}
            className="flex min-h-11 items-center gap-2 self-end text-label text-primary underline underline-offset-4 disabled:text-text-disabled disabled:no-underline"
          >
            <CheckCheck aria-hidden size={18} /> Marcar todas como lidas
          </button>
        )}
        <QueryView
          query={history}
          skeleton={
            <div role="status" aria-busy="true" aria-label="Carregando avisos" className="flex flex-col gap-2">
              <Skeleton width="45%" />
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} variant="card" height={64} />
              ))}
            </div>
          }
          isEmpty={(d) => d.length === 0}
          empty={{ icon: BellOff, title: "Você ainda não recebeu notificações.", description: "Quando aparecer algo bom, os avisos também ficarão registrados aqui." }}
          errorTitle="Não conseguimos carregar seus avisos."
        >
          {(items) => (
            <div className="flex flex-col gap-5">
              {groupHistoryByDay(items, new Date()).map((g) => (
                <section key={g.label} className="flex flex-col gap-2">
                  <h2 className="px-1 text-label text-text-secondary">{g.label}</h2>
                  <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
                    {g.items.map((it) => (
                      <NotificationHistoryRow key={it.id} item={it} onOpen={() => !it.read && markRead.mutate(it.id)} />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </QueryView>
      </Main>
    </>
  );
}
