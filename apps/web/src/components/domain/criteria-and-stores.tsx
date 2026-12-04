import { CheckCircle2, ExternalLink, HelpCircle, Info, Minus, XCircle, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { rankComparisons } from "@/domain/offers";
import type { CriterionItem, CriterionResult, StoreComparisonItem } from "@/domain/types";
import { cn } from "@/lib/cn";
import { formatCents } from "@/lib/money";
import { RelativeTime } from "./relative-time";

const RESULT: Record<CriterionResult, { icon: LucideIcon; label: string; tone: string }> = {
  passed: { icon: CheckCircle2, label: "Atendido", tone: "text-success" },
  failed: { icon: XCircle, label: "Não atendido", tone: "text-danger" },
  unknown: { icon: HelpCircle, label: "Não verificado", tone: "text-text-secondary" },
  unsupported: { icon: Info, label: "Não suportado", tone: "text-text-secondary" },
  not_applicable: { icon: Minus, label: "Não se aplica", tone: "text-text-secondary" },
};

/** Critérios ✓/✗ com valor esperado × observado. Critério não verificado nunca aparece como cumprido. */
export function CriterionChecklist({ items, editHref }: { items: CriterionItem[]; editHref?: string }) {
  if (!items.length) return <p className="text-body text-text-secondary">Sem critérios avaliados para este achado.</p>;
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
        {items.map((c) => {
          const r = RESULT[c.result];
          const Icon = r.icon;
          return (
            <li key={c.key} className="flex items-start gap-3 px-4 py-3">
              <Icon aria-hidden size={20} strokeWidth={2} className={cn("mt-0.5 shrink-0", r.tone)} />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-body">
                  {c.label}
                  {!c.required && <span className="text-caption text-text-secondary"> · preferência</span>}
                </span>
                <span className="text-caption text-text-secondary">
                  <span className={cn("font-semibold", r.tone)}>{r.label}</span>
                  {c.observed ? ` · ${c.observed}` : c.explanation ? ` · ${c.explanation}` : ""}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      {editHref && (
        <Link href={editHref as never} className="flex min-h-11 items-center self-start text-label text-primary underline underline-offset-4">
          Editar meus critérios
        </Link>
      )}
    </div>
  );
}

/** Comparação entre lojas pelo total comparável verificado; frete não verificado fica fora do ranking. */
export function StoreComparison({ items }: { items: StoreComparisonItem[] }) {
  const { ranked, unranked } = rankComparisons(items);
  if (!items.length) return <p className="text-body text-text-secondary">Ainda não encontramos preços comparáveis em outras lojas.</p>;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-caption text-text-secondary">Preços para a mesma versão do produto.</p>
      <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
        {ranked.map((i, idx) => (
          <li key={i.storeId} className="flex items-start justify-between gap-3 px-4 py-3">
            <div className="flex min-w-0 flex-col">
              <span className="text-body-strong">{i.storeName}</span>
              <span className="text-caption text-text-secondary">
                {i.condition} · verificado <RelativeTime date={i.verifiedAt} className="lowercase" />
              </span>
              {idx === 0 && <span className="mt-1 w-fit rounded-full bg-success-soft px-2 py-0.5 text-caption text-success">Melhor preço verificado</span>}
            </div>
            <div className="flex shrink-0 flex-col items-end">
              <span className="tabular text-body-strong">{formatCents(i.totalCents)}</span>
              {i.shippingCents ? <span className="tabular text-caption text-text-secondary">inclui frete {formatCents(i.shippingCents)}</span> : null}
              {i.url && (
                <a href={i.url} target="_blank" rel="noopener noreferrer" className="mt-1 flex min-h-11 items-center gap-1 text-caption text-primary underline" aria-label={`Abrir ${i.storeName} em nova aba`}>
                  <ExternalLink aria-hidden size={14} /> Abrir
                </a>
              )}
            </div>
          </li>
        ))}
        {unranked.map((i) => (
          <li key={i.storeId} className="flex items-start justify-between gap-3 px-4 py-3">
            <div className="flex flex-col">
              <span className="text-body">{i.storeName}</span>
              <span className="text-caption text-text-secondary">{i.shippingCents === null ? "Frete não verificado" : "Versão diferente: não comparável"}</span>
            </div>
            <span className="tabular text-body">{formatCents(i.priceCents)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
