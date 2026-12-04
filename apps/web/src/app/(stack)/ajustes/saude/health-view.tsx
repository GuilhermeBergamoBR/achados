"use client";

import { ChevronDown, CircleAlert, CircleCheck, Radar, RefreshCw, TriangleAlert, WifiOff } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { RelativeTime } from "@/components/domain/relative-time";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";
import { QueryView } from "@/components/patterns/query-view";
import { EmptyState } from "@/components/patterns/states";
import { useToast } from "@/components/patterns/toast";
import { Button, buttonVariants } from "@/components/primitives/button";
import { Skeleton } from "@/components/primitives/skeleton";
import { StatusBadge, type BadgeVariant } from "@/components/primitives/status-badge";
import { useHealth, useRecheckSource } from "@/data/hooks";
import { useOnline } from "@/data/online";
import { OVERALL_COPY, quotaText, quotaTone, SOURCE_HEALTH_LABEL } from "@/domain/health";
import type { HealthOverview, SourceHealth, SourceHealthItem } from "@/domain/types";
import { cn } from "@/lib/cn";
import { formatAbsolute, formatTime } from "@/lib/dates";

const HEALTH_VARIANT: Record<SourceHealth, BadgeVariant> = { healthy: "success", delayed: "warning", failing: "danger", quota_exceeded: "danger", unknown: "neutral" };
const OVERALL_ICON = { healthy: CircleCheck, degraded: TriangleAlert, failing: CircleAlert } as const;
const OVERALL_TONE = { healthy: "bg-success-soft text-success", degraded: "bg-warning-soft text-warning", failing: "bg-danger-soft text-danger" } as const;

function HealthStatusRow({ item, onRetry, retrying, online }: { item: SourceHealthItem; onRetry: () => void; retrying: boolean; online: boolean }) {
  const [open, setOpen] = useState(false);
  const id = `fonte-${item.storeId}`;
  // deep link do detalhe da loja (#fonte-x) já abre a linha certa
  useEffect(() => {
    if (window.location.hash === `#${id}`) {
      setOpen(true);
      document.getElementById(id)?.scrollIntoView({ block: "center" });
    }
  }, [id]);
  return (
    <li id={id} className="scroll-mt-24">
      <button type="button" aria-expanded={open} aria-controls={`${id}-body`} onClick={() => setOpen((o) => !o)} className="press flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-muted">
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-body-strong break-words">{item.sourceName}</span>
          <span className="text-caption text-text-secondary">Última verificação: {item.lastCheckedAt ? formatTime(item.lastCheckedAt).replace(":", "h") : "não informada"}</span>
        </span>
        <StatusBadge label={SOURCE_HEALTH_LABEL[item.status]} variant={HEALTH_VARIANT[item.status]} />
        <ChevronDown aria-hidden size={18} className={cn("shrink-0 text-text-secondary transition-transform duration-(--app-duration-normal) motion-reduce:transition-none", open && "rotate-180")} />
      </button>
      <div id={`${id}-body`} hidden={!open} className="flex flex-col gap-2 px-4 pb-4 text-body">
        {item.errorSummary && <p>{item.errorSummary}</p>}
        {item.status === "unknown" && !item.errorSummary && <p className="text-text-secondary">Ainda não temos informações suficientes sobre esta fonte.</p>}
        <p className="text-caption text-text-secondary">
          Última verificação: {item.lastCheckedAt ? formatAbsolute(item.lastCheckedAt) : "não informada"}
          {item.nextCheckAt && <> · Próxima tentativa: {formatTime(item.nextCheckAt).replace(":", "h")}</>}
        </p>
        <Button variant="outline" size="sm" leadingIcon={RefreshCw} className="self-start" disabled={!online} loading={retrying} loadingLabel="Pedindo verificação" onClick={onRetry}>
          Verificar novamente
        </Button>
      </div>
    </li>
  );
}

/** Saúde do sistema (screens §14). Em erro, nunca assume "tudo funcionando". Sem chaves, tokens ou endpoints. */
export function HealthView() {
  const health = useHealth();
  const recheck = useRecheckSource();
  const online = useOnline();
  const toast = useToast();
  return (
    <>
      <AppHeader title="Saúde do sistema" variant="detail" backHref="/ajustes" />
      <Main className="gap-6">
        {!online && !health.data && <EmptyState icon={WifiOff} title="Não é possível verificar o sistema agora." description="Conecte-se à internet para ver a situação das fontes." />}
        <QueryView
          query={health}
          skeleton={
            <div role="status" aria-busy="true" aria-label="Carregando saúde do sistema" className="flex flex-col gap-4">
              <Skeleton variant="card" height={96} />
              <div className="grid grid-cols-2 gap-3">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} variant="card" height={72} />
                ))}
              </div>
              <Skeleton variant="card" height={200} />
            </div>
          }
          isEmpty={(d) => d.sources.length === 0}
          empty={{
            icon: Radar,
            title: "Nenhuma fonte está sendo monitorada.",
            action: (
              <Link href="/monitores/novo" className={buttonVariants({ className: "mt-2" })}>
                Criar monitoramento
              </Link>
            ),
          }}
          errorTitle="Não conseguimos consultar a saúde do sistema."
        >
          {(h) => <HealthContent h={h} online={online} retrying={recheck.isPending ? recheck.variables : null} onRetry={(id) => recheck.mutate(id, { onSuccess: () => toast({ message: "Verificação pedida. O resultado aparece aqui em alguns minutos.", variant: "success" }), onError: (e) => toast({ message: e.message || "Não conseguimos pedir a verificação.", variant: "error" }) })} />}
        </QueryView>
      </Main>
    </>
  );
}

function HealthContent({ h, online, retrying, onRetry }: { h: HealthOverview; online: boolean; retrying: string | null; onRetry: (id: string) => void }) {
  const Icon = OVERALL_ICON[h.overall];
  const copy = OVERALL_COPY[h.overall];
  const metrics = [
    { value: `${h.sourcesOperational} de ${h.sourcesTotal}`, label: "Fontes operacionais" },
    { value: h.lastRunAt ? <RelativeTime date={h.lastRunAt} /> : "—", label: "Última busca" },
    { value: String(h.activeMonitors), label: h.activeMonitors === 1 ? "Monitor ativo" : "Monitores ativos" },
    { value: String(h.failingSources), label: h.failingSources === 1 ? "Fonte com falhas" : "Fontes com falhas" },
  ];
  return (
    <>
      <section className={cn("flex gap-3 rounded-lg p-4", OVERALL_TONE[h.overall])}>
        <Icon aria-hidden size={28} className="shrink-0" />
        <div className="flex flex-col gap-0.5 text-text-primary">
          <h2 className="text-h3">{copy.title}</h2>
          <p className="text-body">{copy.description}</p>
          {h.lastRunAt && <p className="text-caption text-text-secondary">Última atualização: {formatAbsolute(h.lastRunAt)}</p>}
        </div>
      </section>

      <dl className="grid grid-cols-2 gap-3">
        {metrics.map((m) => (
          <div key={m.label} className="flex flex-col-reverse rounded-lg border border-border bg-surface p-3">
            <dt className="text-caption text-text-secondary">{m.label}</dt>
            <dd className="text-h3 tabular">{m.value}</dd>
          </div>
        ))}
      </dl>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-h3">Situação das fontes</h2>
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
          {h.sources.map((s) => (
            <HealthStatusRow key={s.storeId} item={s} online={online} retrying={retrying === s.storeId} onRetry={() => onRetry(s.storeId)} />
          ))}
        </ul>
      </section>

      {h.quotas.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="px-1 text-h3">Limites de uso</h2>
          <ul className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4">
            {h.quotas.map((q) => {
              const tone = quotaTone(q);
              const pct = q.limit ? Math.min(100, Math.round((q.used / q.limit) * 100)) : 0;
              return (
                <li key={q.label} className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <span className="text-body">{q.label}</span>
                    <span className="tabular text-caption text-text-secondary">{quotaText(q)}</span>
                  </div>
                  {q.limit !== null ? (
                    <div
                      role="progressbar"
                      aria-label={q.label}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={pct}
                      aria-valuetext={quotaText(q)}
                      className="h-2 overflow-hidden rounded-full bg-surface-selected"
                    >
                      <span className={cn("block h-full rounded-full", tone === "danger" ? "bg-danger" : tone === "warning" ? "bg-warning" : "bg-primary")} style={{ width: `${pct}%` }} />
                    </div>
                  ) : (
                    <p className="text-caption text-text-secondary">Limite não informado pela fonte.</p>
                  )}
                  {tone === "danger" && <p className="text-caption text-danger">Limite atingido. Novas verificações serão feitas quando a cota estiver disponível.</p>}
                  {tone === "warning" && <p className="text-caption text-warning">Perto do limite deste mês.</p>}
                </li>
              );
            })}
          </ul>
          {h.monthCostUsd !== null && <p className="px-1 text-caption text-text-secondary">Custo estimado neste mês: {h.monthCostUsd.toLocaleString("pt-BR", { style: "currency", currency: "USD" })}.</p>}
        </section>
      )}

      <details className="group rounded-lg border border-border bg-surface">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 text-body-strong">
          Detalhes técnicos
          <ChevronDown aria-hidden size={18} className="text-text-secondary transition-transform group-open:rotate-180 motion-reduce:transition-none" />
        </summary>
        <dl className="flex flex-col gap-3 px-4 pb-4 text-caption">
          {h.sources.map((s) => (
            <div key={s.storeId} className="flex flex-col">
              <dt className="font-semibold">{s.sourceName}</dt>
              <dd className="text-text-secondary">
                id: <code>{s.storeId}</code> · último sucesso: {s.status === "healthy" && s.lastCheckedAt ? formatAbsolute(s.lastCheckedAt) : "—"} · última tentativa:{" "}
                {s.lastCheckedAt ? formatAbsolute(s.lastCheckedAt) : "—"}
              </dd>
            </div>
          ))}
          <div className="flex flex-col">
            <dt className="font-semibold">Agendador</dt>
            <dd className="text-text-secondary">{h.schedulerDescription ?? "Não informado."}</dd>
          </div>
        </dl>
      </details>
    </>
  );
}
