"use client";

import { useId, useMemo, useState } from "react";
import type { PricePoint } from "@/domain/types";
import { formatDayMonth, formatDate } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import { SegmentedControl } from "../patterns/segmented-control";

type Period = "7" | "30" | "90";

/**
 * Histórico de preço (screens §6.5): SVG próprio, 184px de altura.
 * Linha sólida = preço observado; tracejada = preço normal (mediana). Observações faltantes = lacuna (sem interpolação).
 * Eixos honestos (não começam em zero, mas os valores estão rotulados); tabela acessível como alternativa.
 */
export function PriceHistoryChart({ points, normalPriceCents, sampleCount, since, now = new Date() }: { points: PricePoint[]; normalPriceCents: number | null; sampleCount: number; since: Date | null; now?: Date }) {
  const [period, setPeriod] = useState<Period>("30");
  const [selected, setSelected] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const titleId = useId();

  const cutoff = new Date(now.getTime() - Number(period) * 86_400_000);
  const visible = useMemo(() => points.filter((p) => p.date >= cutoff).sort((a, b) => a.date.getTime() - b.date.getTime()), [points, cutoff.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps
  const priced = visible.filter((p) => p.priceCents !== null) as { date: Date; priceCents: number }[];
  const partial = since && since > cutoff;

  if (sampleCount < 2 || priced.length < 2) {
    return (
      <div className="rounded-md bg-surface-muted p-4 text-body text-text-secondary">
        {sampleCount === 0 ? "Ainda estamos acompanhando este preço." : "Ainda estamos acompanhando este preço. Com mais observações, o histórico aparece aqui."}
      </div>
    );
  }

  // geometria
  const W = 320;
  const H = 184;
  const pad = { l: 56, r: 12, t: 12, b: 28 };
  const values = [...priced.map((p) => p.priceCents), ...(normalPriceCents ? [normalPriceCents] : [])];
  const step = 2000; // grade a cada R$ 20
  const min = Math.floor(Math.min(...values) / step) * step;
  const max = Math.ceil(Math.max(...values) / step) * step || min + step;
  const t0 = cutoff.getTime();
  const t1 = now.getTime();
  const x = (d: Date) => pad.l + ((d.getTime() - t0) / (t1 - t0)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + ((max - v) / (max - min)) * (H - pad.t - pad.b);

  // segmentos contínuos (lacunas quebram a linha)
  const segments: string[] = [];
  let cur: string[] = [];
  for (const p of visible) {
    if (p.priceCents === null) {
      if (cur.length) segments.push(cur.join(" "));
      cur = [];
    } else cur.push(`${x(p.date).toFixed(1)},${y(p.priceCents).toFixed(1)}`);
  }
  if (cur.length) segments.push(cur.join(" "));

  const ticks = Array.from({ length: 4 }, (_, i) => min + ((max - min) * i) / 3);
  const lowest = priced.reduce((a, b) => (b.priceCents < a.priceCents ? b : a));
  const sel = selected !== null ? priced[selected] : priced[priced.length - 1];

  return (
    <div className="flex flex-col gap-3">
      <SegmentedControl<Period>
        label="Período do histórico"
        value={period}
        onChange={(p) => {
          setPeriod(p);
          setSelected(null);
        }}
        options={[
          { value: "7", label: "7 dias" },
          { value: "30", label: "30 dias" },
          { value: "90", label: "90 dias" },
        ]}
      />
      {partial && <p className="text-caption text-text-secondary">Observações disponíveis a partir de {formatDate(since!)}.</p>}

      {/* role=group (não img): contém pontos focáveis; a tabela abaixo é a alternativa acessível completa */}
      <svg viewBox={`0 0 ${W} ${H}`} className="h-46 w-full" role="group" aria-labelledby={titleId}>
        <title id={titleId}>{`Histórico de preço em ${period} dias: de ${formatCents(priced[0]!.priceCents)} a ${formatCents(priced[priced.length - 1]!.priceCents)}; menor ${formatCents(lowest.priceCents)}.`}</title>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--app-chart-grid)" strokeWidth={1} />
            <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" className="fill-text-secondary text-[10px]">
              {formatCents(v).replace(",00", "")}
            </text>
          </g>
        ))}
        {normalPriceCents && <line x1={pad.l} x2={W - pad.r} y1={y(normalPriceCents)} y2={y(normalPriceCents)} stroke="var(--app-chart-reference)" strokeWidth={1.5} strokeDasharray="5 4" />}
        {segments.map((s) => (
          <polyline key={s} points={s} fill="none" stroke="var(--app-chart-price)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {priced.map((p, i) => (
          <circle
            key={p.date.toISOString()}
            cx={x(p.date)}
            cy={y(p.priceCents)}
            r={p === sel ? 5 : 3}
            fill={p === sel ? "var(--app-chart-price)" : "var(--app-surface)"}
            stroke="var(--app-chart-price)"
            strokeWidth={2}
            tabIndex={0}
            role="button"
            aria-label={`${formatDate(p.date)}: ${formatCents(p.priceCents)}`}
            onFocus={() => setSelected(i)}
            onClick={() => setSelected(i)}
            className="cursor-pointer outline-none focus-visible:stroke-[var(--app-focus)]"
          />
        ))}
        <text x={pad.l} y={H - 8} className="fill-text-secondary text-[10px]">
          {formatDayMonth(cutoff)}
        </text>
        <text x={W - pad.r} y={H - 8} textAnchor="end" className="fill-text-secondary text-[10px]">
          Hoje
        </text>
      </svg>

      {sel && (
        <p aria-live="polite" className="text-caption text-text-secondary">
          {formatDate(sel.date)}: <span className="tabular font-semibold text-text-primary">{formatCents(sel.priceCents)}</span>
        </p>
      )}

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-text-secondary">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-0.5 w-5 rounded bg-chart-price" />
          Preço observado
        </span>
        {normalPriceCents && (
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="h-0 w-5 border-t-2 border-dashed border-chart-reference" />
            Preço normal
          </span>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-2 text-caption">
        <div>
          <dt className="text-text-secondary">Menor observado</dt>
          <dd className="tabular text-body-strong">{formatCents(lowest.priceCents)}</dd>
        </div>
        {normalPriceCents && (
          <div>
            <dt className="text-text-secondary">Preço normal</dt>
            <dd className="tabular text-body-strong">{formatCents(normalPriceCents)}</dd>
          </div>
        )}
      </dl>

      <button type="button" aria-expanded={table} onClick={() => setTable((t) => !t)} className="min-h-11 self-start rounded-md text-label text-primary underline underline-offset-4">
        {table ? "Esconder dados do histórico" : "Ver dados do histórico"}
      </button>
      {table && (
        <table className="w-full text-body">
          <caption className="sr-only">Preços observados nos últimos {period} dias</caption>
          <thead>
            <tr className="text-left text-caption text-text-secondary">
              <th scope="col" className="py-1 font-semibold">Data</th>
              <th scope="col" className="py-1 text-right font-semibold">Preço</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((p) => (
              <tr key={p.date.toISOString()} className="border-t border-border">
                <td className="py-1.5">{formatDate(p.date)}</td>
                <td className="py-1.5 text-right tabular">{p.priceCents === null ? "Sem observação" : formatCents(p.priceCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
