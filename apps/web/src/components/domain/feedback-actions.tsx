"use client";

import { PauseCircle, ThumbsDown, ThumbsUp } from "lucide-react";
import { useState } from "react";
import { useLessLikeThis, useMonitorMutations, useSetFeedback } from "@/data/hooks";
import type { FeedbackValue, LessLikeThisReason } from "@/domain/types";
import { cn } from "@/lib/cn";
import { BottomSheet, ConfirmDialog } from "../patterns/overlays";
import { useToast } from "../patterns/toast";
import { Button } from "../primitives/button";
import { RadioGroup } from "../primitives/choice-controls";

const REASONS: { value: LessLikeThisReason; label: string }[] = [
  { value: "not_interested", label: "Não me interessa mais" },
  { value: "still_expensive", label: "Ainda está caro" },
  { value: "other_brand", label: "Prefiro outra marca" },
  { value: "other_stores", label: "Prefiro outras lojas" },
  { value: "too_similar", label: "Recebo muitos achados parecidos" },
];

/**
 * Gostei / Não gostei: exclusivos e pessoais; tocar de novo limpa (otimista, com rollback).
 * "Mostrar menos disso" pede o motivo; "Pausar" de monitoramento compartilhado confirma o impacto para os dois.
 * Nada altera critérios obrigatórios em silêncio.
 */
export function FeedbackActions({ offerId, feedback, monitorId, monitorShared, monitorPaused, disabled }: { offerId: string; feedback: FeedbackValue | null; monitorId: string; monitorShared: boolean; monitorPaused: boolean; disabled?: boolean }) {
  const toast = useToast();
  const setFeedback = useSetFeedback(offerId);
  const less = useLessLikeThis(offerId);
  const { setPaused, muteForMe } = useMonitorMutations();
  const [lessOpen, setLessOpen] = useState(false);
  const [reason, setReason] = useState<LessLikeThisReason | null>(null);
  const [pauseOpen, setPauseOpen] = useState(false);

  const toggle = (v: FeedbackValue) =>
    setFeedback.mutate(feedback === v ? null : v, {
      onError: () => toast({ message: "Não conseguimos salvar sua opinião. Tente novamente.", variant: "error" }),
    });

  const pause = () =>
    setPaused.mutate(
      { id: monitorId, paused: true },
      {
        onSuccess: () => {
          setPauseOpen(false);
          toast({ message: "Monitoramento pausado.", variant: "success" });
        },
        onError: () => toast({ message: "Não conseguimos pausar. Tente novamente.", variant: "error" }),
      },
    );

  const choice = (v: FeedbackValue, label: string, Icon: typeof ThumbsUp) => {
    const on = feedback === v;
    return (
      <button
        type="button"
        aria-pressed={on}
        disabled={disabled}
        onClick={() => toggle(v)}
        className={cn(
          "press flex min-h-12 flex-1 items-center justify-center gap-2 rounded-md border text-body-strong disabled:opacity-60",
          on ? (v === "like" ? "border-success bg-success-soft text-success" : "border-danger bg-danger-soft text-danger") : "border-border-strong bg-surface text-text-primary",
        )}
      >
        <Icon aria-hidden size={20} strokeWidth={1.75} fill={on ? "currentColor" : "none"} fillOpacity={on ? 0.15 : 0} />
        {label}
      </button>
    );
  };

  return (
    <section aria-labelledby="feedback-title" className="flex flex-col gap-3">
      <h2 id="feedback-title" className="text-h3">
        Esse achado foi útil?
      </h2>
      <div className="flex gap-3">
        {choice("like", "Gostei", ThumbsUp)}
        {choice("dislike", "Não gostei", ThumbsDown)}
      </div>
      <div className="flex flex-col">
        <Button variant="ghost" size="sm" className="justify-start" disabled={disabled} onClick={() => setLessOpen(true)}>
          Mostrar menos disso
        </Button>
        {!monitorPaused && (
          <Button variant="ghost" size="sm" className="justify-start" leadingIcon={PauseCircle} disabled={disabled} onClick={() => (monitorShared ? setPauseOpen(true) : pause())}>
            Pausar monitoramento
          </Button>
        )}
      </div>

      <BottomSheet
        open={lessOpen}
        onOpenChange={setLessOpen}
        title="O que podemos melhorar?"
        description="Isso ajusta só as suas preferências."
        footer={
          <Button
            disabled={!reason}
            loading={less.isPending}
            onClick={() =>
              reason &&
              less.mutate(reason, {
                onSuccess: () => {
                  setLessOpen(false);
                  setReason(null);
                  toast({ message: "Preferência salva.", variant: "success" });
                },
                onError: () => toast({ message: "Não conseguimos salvar sua preferência.", variant: "error" }),
              })
            }
          >
            Salvar preferência
          </Button>
        }
      >
        <RadioGroup legend="Motivo" hideLegend value={reason} onValueChange={(v) => setReason(v as LessLikeThisReason)} options={REASONS} />
      </BottomSheet>

      <ConfirmDialog
        open={pauseOpen}
        onOpenChange={setPauseOpen}
        title="Pausar para vocês dois?"
        description="Este monitoramento é compartilhado. Novos achados deixarão de ser procurados para ambos."
        confirmLabel="Pausar monitoramento"
        loading={setPaused.isPending}
        onConfirm={pause}
        extraAction={
          <Button
            variant="ghost"
            fullWidth
            onClick={() =>
              muteForMe.mutate(
                { id: monitorId, muted: true },
                {
                  onSuccess: () => {
                    setPauseOpen(false);
                    toast({ message: "Silenciado só para você.", variant: "success" });
                  },
                },
              )
            }
          >
            Silenciar só para mim
          </Button>
        }
      />
    </section>
  );
}
