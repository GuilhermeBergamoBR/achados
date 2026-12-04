"use client";

import { Check, ChevronRight, Circle, CircleCheck, CircleHelp, CircleMinus, X } from "lucide-react";
import Link from "next/link";
import { RelativeTime } from "@/components/domain/relative-time";
import { Spinner } from "@/components/primitives/spinner";
import { SITE_TEST_STEPS, stepStates, storeInitials } from "@/domain/stores";
import type { Capability, CriterionResult, SiteTest, SiteTestStage, Store } from "@/domain/types";
import { cn } from "@/lib/cn";
import { formatCents } from "@/lib/money";
import { SupportBadge } from "./badges";

/** Logo da loja; sem imagem oficial, iniciais (nunca inventamos logos de marcas). */
export function StoreLogo({ store, size = 40 }: { store: Pick<Store, "name" | "logoUrl">; size?: 40 | 64 }) {
  const cls = size === 64 ? "size-16 text-h3" : "size-10 text-label";
  if (store.logoUrl)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={store.logoUrl} alt="" className={cn("shrink-0 rounded-md border border-border object-contain", cls)} />;
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-md bg-primary-soft font-semibold text-primary", cls)}>
      {storeInitials(store.name)}
    </span>
  );
}

/** Linha do catálogo (screens §9A): logo 40 · nome/domínio · status · chevron. Em 360px o status quebra abaixo do nome. */
export function StoreRow({ store }: { store: Store }) {
  return (
    <li>
      <Link href={`/lojas/${store.id}` as never} className="press flex min-h-18 items-center gap-3 px-4 py-3 hover:bg-surface-muted">
        <StoreLogo store={store} />
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="flex min-w-0 flex-col">
            <span className="text-body-strong break-words">{store.name}</span>
            <span className="text-caption text-text-secondary break-all">{store.domain}</span>
          </span>
          <span className="ml-auto max-[379px]:ml-0">
            <SupportBadge status={store.supportStatus} />
          </span>
        </span>
        <ChevronRight aria-hidden size={16} className="shrink-0 text-text-secondary" />
      </Link>
    </li>
  );
}

/** O que conseguimos verificar nesta fonte. "Não" nunca aparece como "sim". */
export function CapabilityList({ capabilities, lastVerifiedAt }: { capabilities: Capability[]; lastVerifiedAt: Date | null }) {
  return (
    <div className="flex flex-col gap-2">
      <ul className="grid grid-cols-1 gap-x-4 min-[400px]:grid-cols-2">
        {capabilities.map((c) => (
          <li key={c.key} className="flex min-h-10 items-center gap-2 text-body">
            {c.supported ? <Check aria-hidden size={18} strokeWidth={2.25} className="shrink-0 text-success" /> : <X aria-hidden size={18} strokeWidth={2.25} className="shrink-0 text-text-secondary" />}
            <span className={c.supported ? "" : "text-text-secondary"}>
              {c.label}
              <span className="sr-only">{c.supported ? ": verificado" : ": não verificado"}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="text-caption text-text-secondary">
        Última verificação: {lastVerifiedAt ? <RelativeTime date={lastVerifiedAt} className="lowercase" /> : "ainda não verificada"}
      </p>
    </div>
  );
}

/** Etapas reais do teste, sem percentuais inventados; o anúncio acompanha a etapa atual. */
export function SourceTestProgress({ stage }: { stage: SiteTestStage }) {
  const states = stepStates(stage);
  const current = SITE_TEST_STEPS[states.indexOf("current")];
  return (
    <div className="flex flex-col gap-3">
      <p className="sr-only" aria-live="polite">
        {current ? `${current.label}…` : ""}
      </p>
      <ol className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-4">
        {SITE_TEST_STEPS.map((s, i) => {
          const st = states[i];
          return (
            <li key={s.stage} className="flex min-h-11 items-center gap-3" aria-current={st === "current" ? "step" : undefined}>
              {st === "done" ? (
                <CircleCheck aria-hidden size={22} className="shrink-0 text-success" />
              ) : st === "current" ? (
                <Spinner className="size-[22px] shrink-0 items-center justify-center text-primary" />
              ) : (
                <Circle aria-hidden size={22} className="shrink-0 text-text-tertiary" />
              )}
              <span className={cn("text-body", st === "todo" && "text-text-secondary", st === "current" && "font-semibold")}>
                {s.label}
                <span className="sr-only">{st === "done" ? " (concluído)" : st === "current" ? " (em andamento)" : " (a seguir)"}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const FIELD_RESULT: Record<CriterionResult, { label: string; icon: typeof Check; tone: string }> = {
  passed: { label: "Atendido", icon: CircleCheck, tone: "text-success" },
  failed: { label: "Não encontrado", icon: CircleMinus, tone: "text-danger" },
  unknown: { label: "Não verificado", icon: CircleHelp, tone: "text-text-secondary" },
  unsupported: { label: "Ainda indisponível", icon: CircleMinus, tone: "text-text-secondary" },
  not_applicable: { label: "Não se aplica", icon: CircleMinus, tone: "text-text-secondary" },
};

/** Prévia do resultado real do teste (screens §9E). Sucesso não garante monitoramento confiável. */
export function SourcePreview({ test }: { test: SiteTest }) {
  const host = (() => {
    try {
      return new URL(test.url).hostname.replace(/^www\./, "");
    } catch {
      return test.url;
    }
  })();
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-h2">Encontramos estas ofertas</h2>
        <p className="text-body text-text-secondary">
          {test.detectedStoreName ?? host} · {host}
        </p>
        <p className="text-label">{test.preview.length === 1 ? "1 oferta detectada" : `${test.preview.length} ofertas detectadas`}</p>
      </div>
      <ul className="flex flex-col gap-2">
        {test.preview.map((o, i) => (
          <li key={i} className="flex items-center gap-3 rounded-lg border border-border bg-surface p-3">
            <span aria-hidden className="size-14 shrink-0 rounded-md bg-surface-muted" />
            <span className="flex min-w-0 flex-col">
              <span className="text-body break-words">{o.title}</span>
              <span className="text-caption text-text-secondary">
                {o.priceCents !== null ? <span className="tabular font-semibold text-text-primary">{formatCents(o.priceCents)}</span> : "Preço não identificado"}
                {o.available === true ? " · Disponível" : o.available === false ? " · Indisponível" : ""}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <section className="flex flex-col gap-2">
        <h3 className="text-h3">O que conseguimos identificar</h3>
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
          {test.fieldsFound.map((f) => {
            const r = FIELD_RESULT[f.result];
            const Icon = r.icon;
            return (
              <li key={f.label} className="flex min-h-11 items-center gap-3 px-4 py-2">
                <Icon aria-hidden size={20} className={cn("shrink-0", r.tone)} />
                <span className="flex-1 text-body">{f.label}</span>
                <span className={cn("text-caption font-semibold", r.tone)}>{r.label}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
