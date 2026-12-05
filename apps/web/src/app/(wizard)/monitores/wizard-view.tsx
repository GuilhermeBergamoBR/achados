"use client";

import { ArrowLeft, CircleCheck } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CriteriaForm } from "@/components/domain/wizard/criteria-form";
import { StepCategory, StepRecipients, StepReview, StepSearch, StepStores, StepSubcategory } from "@/components/domain/wizard/steps";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";
import { ConfirmDialog } from "@/components/patterns/overlays";
import { EmptyState, ErrorState, StepIndicator } from "@/components/patterns/states";
import { StickyActionBar, StickyActionBarSpacer } from "@/components/patterns/sticky-action-bar";
import { useToast } from "@/components/patterns/toast";
import { Button, buttonVariants } from "@/components/primitives/button";
import { Skeleton } from "@/components/primitives/skeleton";
import { useCategories, useMonitor, useMonitorMutations, useNotificationSettings, useSession, useStores } from "@/data/hooks";
import { useOnline } from "@/data/online";
import { findSubcategory, treeFromNodes } from "@/domain/categories";
import type { MonitorDraft } from "@/domain/types";
import { adaptToSchema, criteriaErrors, draftFromTemplate, draftKey, emptyDraft, TEMPLATES, validateStep, WIZARD_STEPS, type TemplateId, type WizardStep } from "@/domain/wizard";
import { ServiceError } from "@/services/types";

const HEADINGS: Record<WizardStep, [string, string]> = {
  1: ["O que você quer acompanhar?", "Escolha uma categoria para começar."],
  2: ["Vamos ser mais específicos", "Assim podemos procurar melhor."],
  3: ["O que estamos procurando?", "Conte o que seria um bom achado para você."],
  4: ["Onde devemos procurar?", "Escolha as lojas e sites que fazem sentido para esta busca."],
  5: ["O que faz uma oferta valer a pena?", "Defina seus limites e preferências. Você pode mudar tudo depois."],
  6: ["Quem deve receber os achados?", "Cada pessoa mantém suas próprias preferências."],
  7: ["Tudo certo para começar?", "Vamos procurar exatamente o que você definiu."],
};

function readDraft(key: string): MonitorDraft | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as MonitorDraft) : null;
  } catch {
    return null;
  }
}

export function WizardView({ monitorId }: { monitorId: string | null }) {
  const editing = monitorId !== null;
  const router = useRouter();
  const sp = useSearchParams();
  const toast = useToast();
  const online = useOnline();
  const session = useSession();
  const stores = useStores();
  const categories = useCategories();
  const tree = useMemo(() => treeFromNodes(categories.data), [categories.data]);
  const settings = useNotificationSettings();
  const duplicateId = sp.get("duplicar");
  const source = useMonitor(monitorId ?? duplicateId);
  const { create, update, interpret } = useMonitorMutations();

  const step = Math.min(7, Math.max(1, Number(sp.get("step") ?? 1))) as WizardStep;
  const memberId = session.data?.member.id;
  const key = memberId ? draftKey(memberId, monitorId) : null;

  const [draft, setDraft] = useState<MonitorDraft | null>(null);
  const [baseline, setBaseline] = useState<string>("");
  const [resumeOffer, setResumeOffer] = useState<MonitorDraft | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [exitOpen, setExitOpen] = useState(false);
  const [categoryChange, setCategoryChange] = useState<MonitorDraft["categoryId"] | null>(null);
  const [done, setDone] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);

  // ---- rascunho inicial: modelo > duplicar > editar > rascunho salvo > vazio
  useEffect(() => {
    if (draft || !key) return;
    const modelo = sp.get("modelo") as TemplateId | null;
    const saved = readDraft(key);
    let initial: MonitorDraft | null = null;
    if (modelo && modelo in TEMPLATES) initial = draftFromTemplate(modelo);
    else if (duplicateId) {
      if (!source.data) return; // espera carregar
      const { id: _i, status: _s, statusReason: _r, criteriaSummary: _c, findingsThisWeek: _f, lastCheckedAt: _l, lastFindingAt: _lf, archivedAt: _a, categoryLabel: _cl, subcategoryLabel: _sl, ...rest } = source.data;
      initial = { ...rest, id: null, name: `${source.data.name} (cópia)`.slice(0, 60) };
    } else if (editing) {
      if (saved) initial = saved;
      else {
        if (!source.data) return;
        const { status: _s, statusReason: _r, criteriaSummary: _c, findingsThisWeek: _f, lastCheckedAt: _l, lastFindingAt: _lf, archivedAt: _a, categoryLabel: _cl, subcategoryLabel: _sl, ...rest } = source.data;
        initial = { ...rest };
      }
    } else {
      initial = emptyDraft();
      if (saved && JSON.stringify(saved) !== JSON.stringify(initial)) setResumeOffer(saved);
    }
    setDraft(initial);
    setBaseline(JSON.stringify(initial));
  }, [key, source.data, draft, sp, duplicateId, editing]);

  const dirty = draft !== null && JSON.stringify(draft) !== baseline;

  // autosave local (rascunho não ativo) + aviso ao fechar a aba com alterações
  useEffect(() => {
    if (!draft || !key || done) return;
    try {
      if (dirty) localStorage.setItem(key, JSON.stringify(draft));
    } catch {
      /* armazenamento cheio: segue sem autosave */
    }
  }, [draft, key, dirty, done]);
  useEffect(() => {
    if (!dirty || done) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty, done]);

  // não deixa pular etapas inválidas pela URL
  useEffect(() => {
    if (!draft || !stores.data || categories.isPending) return;
    for (let s = 1; s < step; s++) {
      if (validateStep(s as WizardStep, draft, stores.data, tree)) {
        router.replace(`?step=${s}` as never, { scroll: false });
        return;
      }
    }
  }, [draft, stores.data, step, router, tree, categories.isPending]);

  useEffect(() => {
    setStepError(null);
    setAttempted(false);
  }, [step]);

  const goto = useCallback((s: number) => router.push(`?step=${s}` as never, { scroll: true }), [router]);
  const fieldErrors = useMemo(() => (draft && attempted && step === 5 ? criteriaErrors(draft) : {}), [draft, attempted, step]);

  const clearDraft = () => {
    try {
      if (key) localStorage.removeItem(key);
    } catch {
      /* ignora */
    }
  };

  const next = () => {
    if (!draft || !stores.data) return;
    setAttempted(true);
    const err = validateStep(step, draft, stores.data, tree);
    if (err) {
      setStepError(err);
      requestAnimationFrame(() => errorRef.current?.focus());
      return;
    }
    if (step < 7) return goto(step + 1);
    const onError = (e: Error) => setStepError(e instanceof ServiceError ? e.message : "Não conseguimos salvar. Seu rascunho continua aqui; tente novamente.");
    if (editing) update.mutate({ id: monitorId!, draft }, { onSuccess: () => finish(), onError });
    else create.mutate(draft, { onSuccess: () => finish(), onError });
  };
  const finish = () => {
    clearDraft();
    setDone(true);
    if (editing) {
      toast({ message: "Alterações salvas.", variant: "success" });
      router.push("/monitores");
    }
  };

  const chooseCategory = (id: MonitorDraft["categoryId"]) => {
    if (!draft) return;
    if (draft.categoryId === id) return;
    if (draft.subcategoryId || Object.keys(draft.criteria).length || draft.storeIds.length) return setCategoryChange(id);
    setDraft({ ...draft, categoryId: id });
  };
  const chooseSubcategory = (id: string) => {
    if (!draft) return;
    const found = findSubcategory(id, tree);
    if (!found) return;
    setDraft(adaptToSchema({ ...draft, subcategoryId: id }, found.sub.schema));
  };

  const close = () => (dirty ? setExitOpen(true) : router.push("/monitores"));

  // ---------------------------------------------------------------- render
  if (done && !editing) {
    return (
      <>
        <AppHeader title="Novo monitoramento" variant="wizard" backKind="close" backHref="/monitores" />
        <Main>
          <EmptyState
            icon={CircleCheck}
            title="Pode deixar com a gente!"
            description="Vamos procurar boas oportunidades para você."
            action={
              <div className="mt-2 flex w-full max-w-80 flex-col gap-2">
                <Link href="/monitores" className={buttonVariants({ fullWidth: true })}>
                  Ver monitoramentos
                </Link>
                <Link href="/achados" className={buttonVariants({ variant: "outline", fullWidth: true })}>
                  Voltar aos achados
                </Link>
              </div>
            }
          />
        </Main>
      </>
    );
  }

  const loadingSource = (editing || duplicateId) && source.isPending;
  const sourceMissing = (editing || duplicateId) && source.error;
  const [title, description] = HEADINGS[step];
  const saving = create.isPending || update.isPending;

  return (
    <>
      <AppHeader title={editing ? "Editar monitoramento" : "Novo monitoramento"} variant="wizard" backKind="close" onBack={close}>
        <StepIndicator currentStep={step} totalSteps={7} label={WIZARD_STEPS[step - 1]!} />
      </AppHeader>
      <Main>
        {sourceMissing ? (
          <ErrorState title="Este monitoramento não está mais disponível." onRetry={() => source.refetch()} />
        ) : !draft || !stores.data || !session.data || loadingSource ? (
          <div role="status" aria-busy="true" aria-label="Carregando" className="flex flex-col gap-3">
            <Skeleton width="70%" height={28} />
            <Skeleton variant="card" height={96} />
            <Skeleton variant="card" height={96} />
          </div>
        ) : (
          <>
            <div key={step} className="route-enter flex flex-col gap-1">
              <h2 className="text-h2">{title}</h2>
              <p className="text-body text-text-secondary">{description}</p>
            </div>
            {!online && <p className="rounded-md bg-warning-soft p-3 text-caption text-warning">Você está offline. Seu rascunho está salvo; dá para continuar editando, mas salvar exige internet.</p>}
            {stepError && (
              <p ref={errorRef} tabIndex={-1} role="alert" className="rounded-md bg-danger-soft p-3 text-body text-danger">
                {stepError}
              </p>
            )}

            {step === 1 && <StepCategory value={draft.categoryId} onSelect={chooseCategory} />}
            {step === 2 && <StepSubcategory categoryId={draft.categoryId} value={draft.subcategoryId} onSelect={chooseSubcategory} tree={tree} />}
            {step === 3 && (
              <StepSearch
                draft={draft}
                onChange={setDraft}
                errors={attempted ? { name: !draft.name.trim() ? "Preencha o nome do monitoramento." : "", query: !draft.query.trim() ? "Conte o que devemos procurar." : "" } : {}}
                interpret={(text) => interpret.mutateAsync({ text, schema: draft.schema })}
              />
            )}
            {step === 4 && <StepStores draft={draft} onChange={setDraft} stores={stores.data} returnTo={editing ? `/monitores/${monitorId}/editar?step=4` : "/monitores/novo?step=4"} />}
            {step === 5 && <CriteriaForm draft={draft} onChange={setDraft} stores={stores.data.filter((s) => draft.storeIds.includes(s.id))} errors={fieldErrors} />}
            {step === 6 && <StepRecipients draft={draft} onChange={setDraft} household={session.data.household} settings={settings.data} pushEnabled={settings.data?.enabled ?? false} />}
            {step === 7 && <StepReview draft={draft} stores={stores.data} household={session.data.household} onEdit={goto} tree={tree} />}

            <StickyActionBarSpacer />
            <StickyActionBar>
              {step > 1 && (
                <Button variant="outline" leadingIcon={ArrowLeft} onClick={() => goto(step - 1)} className="max-w-32">
                  Voltar
                </Button>
              )}
              <Button onClick={next} loading={saving} loadingLabel="Salvando..." disabled={step === 7 && !online}>
                {step < 7 ? "Continuar" : editing ? "Salvar alterações" : "Começar a monitorar"}
              </Button>
            </StickyActionBar>
          </>
        )}
      </Main>

      <ConfirmDialog
        open={exitOpen}
        onOpenChange={setExitOpen}
        title="Sair da configuração?"
        description="Seu rascunho pode ser retomado depois."
        confirmLabel="Salvar rascunho e sair"
        cancelLabel="Continuar editando"
        onConfirm={() => {
          setExitOpen(false);
          router.push("/monitores");
        }}
        extraAction={
          <Button
            variant="danger"
            fullWidth
            onClick={() => {
              clearDraft();
              setBaseline(JSON.stringify(draft));
              setExitOpen(false);
              router.push("/monitores");
            }}
          >
            Descartar rascunho
          </Button>
        }
      />

      <ConfirmDialog
        open={!!resumeOffer}
        onOpenChange={(o) => !o && setResumeOffer(null)}
        title="Continuar rascunho?"
        description="Existe uma configuração ainda não concluída."
        confirmLabel="Retomar"
        cancelLabel="Começar outro"
        onConfirm={() => {
          setDraft(resumeOffer);
          setResumeOffer(null);
        }}
      />

      <ConfirmDialog
        open={!!categoryChange}
        onOpenChange={(o) => !o && setCategoryChange(null)}
        title="Alterar categoria?"
        description="Subcategoria, lojas e critérios incompatíveis serão limpos."
        confirmLabel="Alterar"
        onConfirm={() => {
          if (draft && categoryChange) setDraft({ ...draft, categoryId: categoryChange, subcategoryId: "", storeIds: [], criteria: {}, required: [] });
          setCategoryChange(null);
        }}
      />
    </>
  );
}
