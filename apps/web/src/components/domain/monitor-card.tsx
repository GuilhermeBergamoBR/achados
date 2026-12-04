"use client";

import { Archive, Copy, EllipsisVertical, Pause, Pencil, Play, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { frequencyLabel, STATUS_LABEL, storesSummary } from "@/domain/monitors";
import type { Monitor, MonitorStatus } from "@/domain/types";
import { BottomSheet } from "../patterns/overlays";
import { Button, buttonVariants } from "../primitives/button";
import { IconButton } from "../primitives/icon-button";
import { StatusBadge, type BadgeVariant } from "../primitives/status-badge";
import { CategoryIcon, PersonaBadge } from "./badges";
import { RelativeTime } from "./relative-time";

const STATUS_VARIANT: Record<MonitorStatus, BadgeVariant> = { active: "success", paused: "neutral", degraded: "warning", error: "danger" };

/**
 * Card de monitoramento (screens §7). Toque no corpo abre a edição; o menu (botão separado, não aninhado)
 * tem Editar / Ver achados / Pausar ou Reativar / Duplicar / Arquivar.
 */
export function MonitorCard({
  monitor: m,
  storeNames,
  partnerName,
  onTogglePause,
  onDuplicate,
  onArchive,
  busy,
}: {
  monitor: Monitor;
  storeNames: string[];
  partnerName?: string | null;
  onTogglePause: () => void;
  onDuplicate: () => void;
  onArchive: () => void;
  busy?: boolean;
}) {
  const [menu, setMenu] = useState(false);
  const paused = m.status === "paused";
  return (
    <article className="relative flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
      <div className="flex items-start gap-3">
        <CategoryIcon categoryId={m.categoryId} container size={22} />
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="text-body-strong break-words">
            <Link href={`/monitores/${m.id}/editar` as never} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
              {m.name}
            </Link>
          </h3>
          <p className="text-caption text-text-secondary">
            {m.categoryLabel} · {m.subcategoryLabel}
          </p>
        </div>
        {/* acima do link do card (z-index) para não aninhar ações */}
        <IconButton icon={EllipsisVertical} accessibleLabel={`Opções de ${m.name}`} onClick={() => setMenu(true)} className="relative z-10 -mr-2 -mt-1" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge label={STATUS_LABEL[m.status]} variant={STATUS_VARIANT[m.status]} />
        <span className="text-caption text-text-secondary">{m.criteriaSummary}</span>
      </div>
      {m.statusReason && <p className="text-caption text-warning">{m.statusReason}</p>}

      <dl className="grid grid-cols-1 gap-1 text-caption text-text-secondary">
        <div className="flex gap-1">
          <dt className="sr-only">Lojas:</dt>
          <dd>{storesSummary(storeNames) || "Nenhuma loja"}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="sr-only">Frequência:</dt>
          <dd>{frequencyLabel(m.frequency)}</dd>
        </div>
      </dl>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <span className="flex items-center gap-1.5 text-caption text-text-secondary">
          <Sparkles aria-hidden size={14} className="text-primary" />
          {m.findingsThisWeek === 0 ? "Nenhum achado esta semana" : m.findingsThisWeek === 1 ? "1 achado esta semana" : `${m.findingsThisWeek} achados esta semana`}
        </span>
        <PersonaBadge recipient={m.recipient} partnerName={partnerName ?? undefined} />
      </div>
      {m.lastCheckedAt && (
        <p className="text-caption text-text-secondary">
          Verificado <RelativeTime date={m.lastCheckedAt} className="lowercase" />
        </p>
      )}

      <BottomSheet open={menu} onOpenChange={setMenu} title={m.name}>
        <div className="flex flex-col">
          <Link href={`/monitores/${m.id}/editar` as never} className={buttonVariants({ variant: "ghost", className: "justify-start" })}>
            <Pencil aria-hidden size={20} /> Editar
          </Link>
          <Link href={`/achados?monitor=${m.id}` as never} className={buttonVariants({ variant: "ghost", className: "justify-start" })}>
            <Sparkles aria-hidden size={20} /> Ver achados
          </Link>
          <Button variant="ghost" className="justify-start" leadingIcon={paused ? Play : Pause} disabled={busy} onClick={() => { setMenu(false); onTogglePause(); }}>
            {paused ? "Reativar" : "Pausar"}
          </Button>
          <Button variant="ghost" className="justify-start" leadingIcon={Copy} onClick={() => { setMenu(false); onDuplicate(); }}>
            Duplicar
          </Button>
          <Button variant="ghost" className="justify-start text-danger" leadingIcon={Archive} disabled={busy} onClick={() => { setMenu(false); onArchive(); }}>
            Arquivar
          </Button>
        </div>
      </BottomSheet>
    </article>
  );
}
