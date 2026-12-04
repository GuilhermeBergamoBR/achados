"use client";

import { BadgePercent, Clock, Info, Sparkles, Star, Store, TrendingDown, Truck, Wallet, type LucideIcon } from "lucide-react";
import { useState } from "react";
import type { Evidence, ScoreGroup } from "@/domain/types";
import { BottomSheet } from "../patterns/overlays";
import { Button } from "../primitives/button";

const ICONS: Record<Evidence["icon"], LucideIcon> = {
  "trending-down": TrendingDown,
  wallet: Wallet,
  truck: Truck,
  store: Store,
  "badge-percent": BadgePercent,
  clock: Clock,
  star: Star,
};

/** "Por que vale a pena?": só evidências verificáveis; o score aparece no rodapé, com explicação. */
export function WhyGoodPanel({ summary, evidence, score, scoreGroups }: { summary: string; evidence: Evidence[]; score: number | null; scoreGroups: ScoreGroup[] }) {
  const [open, setOpen] = useState(false);
  return (
    <section aria-labelledby="why-title" className="flex flex-col gap-3 rounded-lg bg-primary-soft p-4">
      <h2 id="why-title" className="flex items-center gap-2 text-h3">
        <Sparkles aria-hidden size={20} className="text-primary" />
        Por que vale a pena?
      </h2>
      <p className="text-body">{summary}</p>
      {evidence.length > 0 && (
        <ul className="flex flex-col gap-2">
          {evidence.map((e) => {
            const Icon = ICONS[e.icon];
            return (
              <li key={e.title} className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-surface text-primary">
                  <Icon aria-hidden size={18} strokeWidth={1.75} />
                </span>
                <span className="flex flex-col pt-1.5">
                  <span className="text-body-strong">{e.title}</span>
                  {e.description && <span className="text-caption text-text-secondary">{e.description}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
        <span className="text-label">{score === null ? "Sem score" : `Score ${score} de 100`}</span>
        {score !== null && scoreGroups.length > 0 && (
          <button type="button" onClick={() => setOpen(true)} className="flex min-h-11 items-center gap-1 rounded-md px-2 text-label text-primary underline-offset-4 hover:underline">
            <Info aria-hidden size={16} />
            Como avaliamos
          </button>
        )}
      </div>
      <BottomSheet
        open={open}
        onOpenChange={setOpen}
        title="Como avaliamos este achado"
        footer={<Button onClick={() => setOpen(false)}>Entendi</Button>}
      >
        <ul className="flex flex-col gap-4">
          {scoreGroups.map((g) => (
            <li key={g.label} className="flex flex-col gap-1.5">
              <div className="flex justify-between text-body">
                <span>{g.label}</span>
                <span className="tabular text-text-secondary">
                  {g.points}/{g.max}
                </span>
              </div>
              <div role="meter" aria-label={g.label} aria-valuemin={0} aria-valuemax={g.max} aria-valuenow={g.points} className="h-2 overflow-hidden rounded-full bg-surface-selected">
                <span className="block h-full rounded-full bg-primary" style={{ width: `${(g.points / g.max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-caption text-text-secondary">O score resume a qualidade da oferta. Não é uma garantia de preço ou disponibilidade. Os pesos são uma proposta e podem mudar.</p>
      </BottomSheet>
    </section>
  );
}
