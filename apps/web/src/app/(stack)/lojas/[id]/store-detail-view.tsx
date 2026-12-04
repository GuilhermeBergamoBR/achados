"use client";

import { Activity, ExternalLink, Info, SearchX, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SupportBadge } from "@/components/domain/badges";
import { CapabilityList, StoreLogo } from "@/components/domain/stores";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";
import { ConfirmDialog } from "@/components/patterns/overlays";
import { QueryView } from "@/components/patterns/query-view";
import { EmptyState } from "@/components/patterns/states";
import { useToast } from "@/components/patterns/toast";
import { Button, buttonVariants } from "@/components/primitives/button";
import { Skeleton } from "@/components/primitives/skeleton";
import { useStore, useStoreMutations } from "@/data/hooks";
import { useOnline } from "@/data/online";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-h3">{title}</h2>
      {children}
    </section>
  );
}

/** Detalhe da fonte (screens §9B). Remover só sites da casa, e só depois de tratar os monitoramentos que dependem dele. */
export function StoreDetailView({ id }: { id: string }) {
  const store = useStore(id);
  const { remove } = useStoreMutations();
  const online = useOnline();
  const toast = useToast();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const s = store.data;

  return (
    <>
      <AppHeader title={s?.name ?? "Detalhes da fonte"} variant="detail" backHref="/lojas" />
      <Main className="gap-6">
        <QueryView
          query={store}
          skeleton={
            <div role="status" aria-busy="true" aria-label="Carregando fonte" className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <Skeleton variant="circle" width={64} height={64} />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton width="60%" height={24} />
                  <Skeleton width="40%" />
                </div>
              </div>
              <Skeleton variant="card" height={180} />
            </div>
          }
          errorTitle="Não conseguimos carregar esta fonte."
          notFound={
            <EmptyState
              icon={SearchX}
              title="Esta fonte não está mais disponível."
              action={
                <Link href="/lojas" className={buttonVariants({ className: "mt-2" })}>
                  Voltar às lojas
                </Link>
              }
            />
          }
        >
          {(st) => (
            <>
              <div className="flex items-center gap-4">
                <StoreLogo store={st} size={64} />
                <div className="flex min-w-0 flex-col items-start gap-1">
                  <p className="text-h2 break-words">{st.name}</p>
                  <p className="text-caption text-text-secondary break-all">{st.domain}</p>
                  <SupportBadge status={st.supportStatus} />
                </div>
              </div>
              {(st.statusReason || st.alternative) && (
                <div className="flex gap-3 rounded-md bg-surface-muted p-4">
                  <Info aria-hidden size={20} className="mt-0.5 shrink-0 text-text-secondary" />
                  <div className="flex flex-col gap-1 text-body">
                    {st.statusReason && <p>{st.statusReason}</p>}
                    {st.alternative && <p className="text-text-secondary">Alternativa: {st.alternative}</p>}
                  </div>
                </div>
              )}

              <Section title="O que conseguimos verificar">
                {st.supportStatus === "unavailable" ? (
                  <p className="text-body text-text-secondary">Por enquanto, nada: esta fonte ainda não é monitorada.</p>
                ) : (
                  <CapabilityList capabilities={st.capabilities} lastVerifiedAt={st.lastVerifiedAt} />
                )}
              </Section>

              <Section title="Monitoramentos que usam esta fonte">
                {st.monitorsUsing.length ? (
                  <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
                    {st.monitorsUsing.map((m) => (
                      <li key={m.id}>
                        <Link href={`/monitores/${m.id}/editar` as never} className="flex min-h-12 items-center px-4 text-body hover:bg-surface-muted">
                          {m.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-body text-text-secondary">Nenhum monitoramento usa esta fonte.</p>
                )}
              </Section>

              <div className="flex flex-col gap-2">
                <a href={`https://${st.domain}`} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", fullWidth: true })}>
                  <ExternalLink aria-hidden size={18} /> Ver site
                  <span className="sr-only"> (abre em nova aba)</span>
                </a>
                <Link href={`/ajustes/saude#fonte-${st.id}` as never} className={buttonVariants({ variant: "ghost", fullWidth: true })}>
                  <Activity aria-hidden size={18} /> Ver saúde da fonte
                </Link>
                {st.custom && (
                  <Button variant="ghost" className="text-danger" leadingIcon={Trash2} disabled={!online} onClick={() => setConfirm(true)}>
                    Remover fonte
                  </Button>
                )}
              </div>
            </>
          )}
        </QueryView>
      </Main>

      {s && (
        <ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          title={s.monitorsUsing.length ? "Esta fonte está em uso" : "Remover fonte?"}
          description={
            s.monitorsUsing.length ? (
              <>
                {s.monitorsUsing.length === 1 ? "1 monitoramento usa" : `${s.monitorsUsing.length} monitoramentos usam`} este site: {s.monitorsUsing.map((m) => m.name).join(", ")}. Tire o site
                desses monitoramentos antes de removê-lo.
              </>
            ) : (
              "Deixaremos de procurar ofertas neste site. Os achados anteriores continuarão no histórico."
            )
          }
          confirmLabel={s.monitorsUsing.length ? "Editar monitoramento" : "Remover"}
          destructive={!s.monitorsUsing.length}
          loading={remove.isPending}
          onConfirm={() => {
            if (s.monitorsUsing.length) return router.push(`/monitores/${s.monitorsUsing[0]!.id}/editar?step=4` as never);
            remove.mutate(s.id, {
              onSuccess: () => {
                toast({ message: "Fonte removida.", variant: "success" });
                router.replace("/lojas");
              },
              onError: (e) => toast({ message: e.message || "Não conseguimos remover. Tente novamente.", variant: "error" }),
            });
          }}
        />
      )}
    </>
  );
}
