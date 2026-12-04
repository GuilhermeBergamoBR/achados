"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CategoryIcon } from "@/components/domain/badges";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";
import { StepIndicator } from "@/components/patterns/states";
import { StickyActionBar, StickyActionBarSpacer } from "@/components/patterns/sticky-action-bar";
import { Button, buttonVariants } from "@/components/primitives/button";
import { CATEGORY_TREE } from "@/domain/categories";
import type { RootCategoryId } from "@/domain/types";
import { TEMPLATES, type TemplateId } from "@/domain/wizard";
import { cn } from "@/lib/cn";

const KEY = "achados-onboarding";
const TEMPLATE_CATEGORY: Record<TemplateId, RootCategoryId> = { panelas: "casa", viagem: "viagens", delivery: "comida" };

/**
 * Onboarding (screens §4): interesses → sugestões. Só personaliza sugestões; não cria monitoramento
 * nem ativa push. Os modelos abrem o assistente PREENCHIDO, para revisar antes de ativar.
 */
export function OnboardingView() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [selected, setSelected] = useState<RootCategoryId[]>([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as { categories?: RootCategoryId[] };
      if (saved.categories) setSelected(saved.categories);
    } catch {
      /* ignora */
    }
  }, []);
  const persist = (done = false) => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ categories: selected, completedAt: done ? new Date().toISOString() : null }));
    } catch {
      /* ignora */
    }
  };

  const toggle = (id: RootCategoryId) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const templates = (Object.keys(TEMPLATES) as TemplateId[]).filter((t) => selected.length === 0 || selected.includes(TEMPLATE_CATEGORY[t]));
  const shown = templates.length ? templates : (Object.keys(TEMPLATES) as TemplateId[]);

  return (
    <>
      <AppHeader title="Vamos começar" variant="detail" onBack={() => (step === 2 ? setStep(1) : router.push("/achados"))}>
        <StepIndicator currentStep={step} totalSteps={2} label={step === 1 ? "Interesses" : "Sugestões"} />
      </AppHeader>
      <Main>
        {step === 1 ? (
          <>
            <div className="flex flex-col gap-1">
              <h2 className="text-h2">O que vocês gostam de encontrar?</h2>
              <p className="text-body text-text-secondary">Escolha as categorias que fazem sentido para a sua rotina.</p>
            </div>
            <div role="group" aria-label="Categorias de interesse" className="grid grid-cols-2 gap-3">
              {CATEGORY_TREE.map((c) => {
                const on = selected.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(c.id)}
                    className={cn("press flex min-h-26 flex-col items-start justify-between rounded-lg border p-4 text-left", on ? "border-2 border-primary bg-primary-soft" : "border-border bg-surface")}
                  >
                    <CategoryIcon categoryId={c.id} size={28} className={on ? "text-primary" : "text-text-secondary"} />
                    <span className="text-body-strong">{c.name}</span>
                  </button>
                );
              })}
            </div>
            <StickyActionBarSpacer withCaption />
            <StickyActionBar
              caption={
                <button type="button" onClick={() => { persist(); setStep(2); }} className="min-h-11 underline underline-offset-4">
                  Pular por enquanto
                </button>
              }
            >
              <Button disabled={selected.length === 0} onClick={() => { persist(); setStep(2); }}>
                Continuar
              </Button>
            </StickyActionBar>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-1">
              <h2 className="text-h2">Deixe a gente procurar por você</h2>
              <p className="text-body text-text-secondary">Comece com uma sugestão ou crie algo do seu jeito.</p>
            </div>
            <ul className="flex flex-col gap-3">
              {shown.map((t) => (
                <li key={t}>
                  <Link
                    href={`/monitores/novo?modelo=${t}&step=3` as never}
                    onClick={() => persist(true)}
                    className="press flex min-h-22 items-center gap-3 rounded-lg border border-border bg-surface p-4 hover:bg-surface-muted"
                  >
                    <CategoryIcon categoryId={TEMPLATE_CATEGORY[t]} container size={22} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-body-strong">{TEMPLATES[t].title}</span>
                      <span className="text-caption text-text-secondary">{TEMPLATES[t].description}</span>
                    </span>
                    <ChevronRight aria-hidden size={20} className="text-text-secondary" />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="text-caption text-text-secondary">A sugestão só preenche o formulário. Você revisa tudo antes de começar a monitorar.</p>
            <StickyActionBarSpacer withCaption />
            <StickyActionBar
              caption={
                <Link href="/achados" onClick={() => persist(true)} className="inline-flex min-h-11 items-center underline underline-offset-4">
                  Explorar o app primeiro
                </Link>
              }
            >
              <Link href="/monitores/novo" onClick={() => persist(true)} className={buttonVariants({ fullWidth: true })}>
                Criar do meu jeito
              </Link>
            </StickyActionBar>
          </>
        )}
      </Main>
    </>
  );
}
