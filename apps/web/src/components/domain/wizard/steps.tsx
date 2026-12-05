"use client";

import { Check, ChevronDown, Plus, Search, Sparkles, UserRound, UsersRound, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CATEGORY_TREE, type CategoryDef } from "@/domain/categories";
import { frequencyLabel } from "@/domain/monitors";
import { recipientLabel } from "@/domain/household";
import type { CriteriaSuggestion, Household, Member, MonitorDraft, MonitorFrequency, PersonalNotificationSettings, Recipient, Store } from "@/domain/types";
import { ENUM_LABELS, fieldsFor, hasValue, partialSupportWarnings } from "@/domain/wizard";
import { cn } from "@/lib/cn";
import { formatCents } from "@/lib/money";
import { NotAvailableError } from "@/services/types";
import { BottomSheet } from "../../patterns/overlays";
import { Button } from "../../primitives/button";
import { Checkbox, RadioGroup } from "../../primitives/choice-controls";
import { SelectField } from "../../primitives/select-field";
import { TextArea, TextField } from "../../primitives/text-field";
import { CategoryIcon, SupportBadge } from "../badges";

// ---------------------------------------------------------------- 1. Categoria
export function StepCategory({ value, onSelect }: { value: string; onSelect: (id: MonitorDraft["categoryId"]) => void }) {
  return (
    <div role="radiogroup" aria-label="Categoria" className="grid grid-cols-2 gap-3">
      {CATEGORY_TREE.map((c) => {
        const on = value === c.id;
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onSelect(c.id)}
            className={cn("press flex min-h-22 flex-col items-start justify-between gap-2 rounded-lg border p-4 text-left", on ? "border-2 border-primary bg-primary-soft" : "border-border bg-surface hover:bg-surface-muted")}
          >
            <CategoryIcon categoryId={c.id} size={28} className={on ? "text-primary" : "text-text-secondary"} />
            <span className="text-body-strong">{c.name}</span>
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- 2. Subcategoria
export function StepSubcategory({ categoryId, value, onSelect, tree = CATEGORY_TREE }: { categoryId: MonitorDraft["categoryId"]; value: string; onSelect: (id: string) => void; tree?: CategoryDef[] }) {
  const root = tree.find((c) => c.id === categoryId)!;
  return (
    <div className="rounded-lg border border-border bg-surface px-4">
      <RadioGroup legend={`Subcategorias de ${root.name}`} hideLegend value={value || null} onValueChange={onSelect} options={root.subcategories.map((s) => ({ value: s.id, label: s.name }))} />
    </div>
  );
}

// ---------------------------------------------------------------- 3. O que procurar
export function StepSearch({
  draft,
  onChange,
  errors,
  interpret,
}: {
  draft: MonitorDraft;
  onChange: (d: MonitorDraft) => void;
  errors: Record<string, string>;
  interpret: (text: string) => Promise<CriteriaSuggestion[]>;
}) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "failed">("idle");
  const [suggestions, setSuggestions] = useState<CriteriaSuggestion[]>([]);
  const run = async () => {
    setState("loading");
    try {
      setSuggestions(await interpret(draft.description));
      setState("done");
    } catch (e) {
      setSuggestions([]);
      setState(e instanceof NotAvailableError ? "failed" : "failed");
    }
  };
  const valid = new Set(fieldsFor(draft.schema).map((f) => f.key));
  const apply = () => {
    const criteria = { ...draft.criteria };
    for (const s of suggestions) if (valid.has(s.key)) criteria[s.key] = s.value;
    onChange({ ...draft, criteria });
    setState("idle");
    setSuggestions([]);
  };
  return (
    <div className="flex flex-col gap-5">
      <TextField label="Nome do monitoramento" required maxLength={60} placeholder="Ex.: Panelas para casa" value={draft.name} onChange={(e) => onChange({ ...draft, name: e.target.value })} error={errors.name} />
      <TextField label="Produto ou objetivo da busca" required placeholder="Ex.: Jogo de panelas Tramontina" value={draft.query} onChange={(e) => onChange({ ...draft, query: e.target.value })} error={errors.query} />
      <TextArea
        label="Descreva com suas palavras"
        maxLength={500}
        placeholder="Quero um jogo de panelas antiaderentes, de preferência Tramontina, por até R$ 350."
        helperText="Conte o que seria um bom achado para você. É opcional."
        value={draft.description}
        onChange={(e) => onChange({ ...draft, description: e.target.value })}
      />
      {draft.description.trim().length >= 8 && state !== "done" && (
        <Button variant="secondary" leadingIcon={Sparkles} loading={state === "loading"} loadingLabel="Entendendo sua busca..." onClick={run}>
          Sugerir critérios
        </Button>
      )}
      {state === "failed" && (
        <p role="alert" className="text-caption text-text-secondary">
          Não conseguimos interpretar a descrição. Você pode configurar os critérios manualmente.
        </p>
      )}
      {state === "done" && (
        <section aria-label="Sugestões de critérios" className="flex flex-col gap-3 rounded-lg bg-primary-soft p-4">
          <p className="text-body-strong">Entendemos que você procura:</p>
          <ul className="flex flex-wrap gap-1.5">
            {suggestions.map((s) => (
              <li key={s.key} className="flex items-center rounded-full border border-border bg-surface pl-3 text-label">
                {s.label}
                <button type="button" onClick={() => setSuggestions((xs) => xs.filter((x) => x.key !== s.key))} aria-label={`Remover sugestão ${s.label}`} className="flex size-11 items-center justify-center text-text-secondary">
                  <X aria-hidden size={14} />
                </button>
              </li>
            ))}
          </ul>
          <p className="text-caption text-text-secondary">Revise antes de usar. Você pode ajustar tudo na etapa de critérios.</p>
          <div className="flex gap-2">
            <Button variant="outline" size="md" onClick={() => setState("idle")}>
              Descartar
            </Button>
            <Button size="md" leadingIcon={Check} onClick={apply} disabled={!suggestions.length}>
              Usar sugestões
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- 4. Lojas
export function StepStores({ draft, onChange, stores, error, returnTo }: { draft: MonitorDraft; onChange: (d: MonitorDraft) => void; stores: Store[]; error?: string | null; returnTo: string }) {
  const [q, setQ] = useState("");
  const [confirm, setConfirm] = useState<Store | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const relevant = stores.filter((s) => s.categoryIds.includes(draft.categoryId) || s.custom);
  const list = relevant.filter((s) => `${s.name} ${s.domain}`.toLowerCase().includes(q.toLowerCase()));
  const selectedCount = draft.storeIds.filter((id) => relevant.some((s) => s.id === id && s.supportStatus !== "unavailable")).length;
  const toggle = (s: Store, on: boolean) => {
    if (on && s.supportStatus === "experimental" && !draft.storeIds.includes(s.id)) return setConfirm(s);
    onChange({ ...draft, storeIds: on ? [...new Set([...draft.storeIds, s.id])] : draft.storeIds.filter((x) => x !== s.id) });
  };
  return (
    <div className="flex flex-col gap-4">
      <TextField label="Buscar lojas" type="search" leadingIcon={Search} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="flex items-center justify-between">
        <h3 className="text-label text-text-secondary">Recomendadas para esta categoria</h3>
        <span className="text-caption text-text-secondary" aria-live="polite">
          {selectedCount === 1 ? "1 loja selecionada" : `${selectedCount} lojas selecionadas`}
        </span>
      </div>
      {error && (
        <p role="alert" className="text-caption text-danger">
          {error}
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {list.map((s) => {
          const unavailable = s.supportStatus === "unavailable";
          const missing = s.capabilities.filter((c) => !c.supported).map((c) => c.label.toLowerCase());
          return (
            <li key={s.id} className="rounded-lg border border-border bg-surface px-4 py-1">
              <Checkbox
                label={
                  <span className="flex flex-wrap items-center gap-2">
                    {s.name} <SupportBadge status={s.supportStatus} />
                  </span>
                }
                description={unavailable ? undefined : s.statusReason ?? undefined}
                checked={draft.storeIds.includes(s.id)}
                onCheckedChange={(c) => toggle(s, c)}
                disabled={unavailable}
                disabledReason={unavailable ? `${s.statusReason ?? "Não disponível para novas buscas."}${s.alternative ? ` ${s.alternative}` : ""}` : undefined}
              />
              {!unavailable && missing.length > 0 && (
                <>
                  <button type="button" aria-expanded={expanded === s.id} onClick={() => setExpanded(expanded === s.id ? null : s.id)} className="flex min-h-11 items-center gap-1 pl-9 text-caption text-primary">
                    <ChevronDown aria-hidden size={14} className={cn("transition-transform", expanded === s.id && "rotate-180")} /> O que dá para verificar
                  </button>
                  {expanded === s.id && (
                    <ul className="pb-3 pl-9 text-caption text-text-secondary">
                      {s.capabilities.map((c) => (
                        <li key={c.key}>
                          {c.supported ? "✓" : "–"} {c.label}
                          {!c.supported && " (não verificado)"}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </li>
          );
        })}
        {list.length === 0 && <p className="py-4 text-body text-text-secondary">Nenhuma fonte encontrada para esta busca.</p>}
      </ul>
      <Link href={`/lojas/adicionar?voltar=${encodeURIComponent(returnTo)}` as never} className="flex min-h-11 items-center gap-2 self-start text-label text-primary underline underline-offset-4">
        <Plus aria-hidden size={16} /> Adicionar outro site
      </Link>

      <BottomSheet
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Fonte experimental"
        description="Esta fonte ainda está em testes. Algumas verificações podem falhar."
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirm(null)}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                if (confirm) onChange({ ...draft, storeIds: [...new Set([...draft.storeIds, confirm.id])] });
                setConfirm(null);
              }}
            >
              Selecionar mesmo assim
            </Button>
          </>
        }
      />
    </div>
  );
}

// ---------------------------------------------------------------- 6. Quem recebe e frequência
export function StepRecipients({
  draft,
  onChange,
  household,
  settings,
  pushEnabled,
}: {
  draft: MonitorDraft;
  onChange: (d: MonitorDraft) => void;
  household: Household;
  settings: PersonalNotificationSettings | undefined;
  pushEnabled: boolean;
}) {
  const me = household.members.find((m) => m.isSelf)!;
  const partner: Member | undefined = household.members.find((m) => !m.isSelf);
  const pending = household.pendingInvite;
  const cards: { value: Recipient; label: string; icon: typeof UserRound; tone: string; disabled?: string }[] = [
    { value: "self", label: "Eu", icon: UserRound, tone: "text-persona-self" },
    { value: "partner", label: partner?.name ?? pending?.email ?? "Outra pessoa", icon: UserRound, tone: "text-persona-partner", disabled: partner ? undefined : "Disponível quando o convite for aceito." },
    { value: "both", label: "Ambos", icon: UsersRound, tone: "text-persona-both", disabled: partner ? undefined : "Disponível quando houver duas pessoas na casa." },
  ];
  const f = draft.frequency;
  const setF = (patch: Partial<MonitorFrequency>) => onChange({ ...draft, frequency: { ...f, ...patch } });
  const quiet = settings?.quietHours;
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h3 className="text-h3">Quem deve receber os achados?</h3>
        <div role="radiogroup" aria-label="Quem recebe" className="grid grid-cols-3 gap-2">
          {cards.map((c) => {
            const on = draft.recipient === c.value;
            const Icon = c.icon;
            return (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={on}
                aria-disabled={!!c.disabled}
                aria-describedby={c.disabled ? `rec-${c.value}` : undefined}
                onClick={() => !c.disabled && onChange({ ...draft, recipient: c.value })}
                className={cn("press flex min-h-22 flex-col items-center justify-center gap-1.5 rounded-lg border p-2 text-center", on ? "border-2 border-primary bg-primary-soft" : "border-border bg-surface", c.disabled && "cursor-not-allowed opacity-60")}
              >
                <Icon aria-hidden size={24} className={c.tone} />
                <span className="break-words text-label">{c.label}</span>
              </button>
            );
          })}
        </div>
        {cards.filter((c) => c.disabled).map((c) => (
          <p key={c.value} id={`rec-${c.value}`} className="text-caption text-text-secondary">
            {c.label}: {c.disabled}
          </p>
        ))}
        {partner && draft.recipient !== "self" && <p className="text-caption text-text-secondary">Cada pessoa recebe os avisos de acordo com suas próprias preferências.</p>}
        <span className="sr-only">Você é {me.name}.</span>
      </section>

      <section className="flex flex-col gap-3">
        <RadioGroup
          legend="Com que frequência?"
          value={f.mode}
          onValueChange={(v) => setF({ mode: v as MonitorFrequency["mode"], intervalHours: v === "interval" ? (f.intervalHours ?? 4) : null, dailyTime: v === "daily" ? (f.dailyTime ?? "18:00") : null })}
          options={[
            { value: "instant", label: "Assim que encontrar", description: "Um aviso a cada novo achado relevante." },
            { value: "interval", label: "Resumo periódico", description: "Reunimos as ofertas em um único aviso." },
            { value: "daily", label: "Resumo diário", description: "Um resumo dos melhores achados do dia." },
            { value: "urgent_only", label: "Só urgentes", description: "Apenas oportunidades com prazo curto ou urgência comprovada." },
          ]}
        />
        {f.mode === "interval" && (
          <SelectField label="Enviar resumo a cada" value={String(f.intervalHours ?? 4)} onChange={(e) => setF({ intervalHours: Number(e.target.value) })} options={[2, 4, 6, 12].map((h) => ({ value: String(h), label: `${h} horas` }))} />
        )}
        {f.mode === "daily" && <TextField label="Horário do resumo" type="time" value={f.dailyTime ?? "18:00"} onChange={(e) => setF({ dailyTime: e.target.value })} />}
      </section>

      <section className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
        <h3 className="text-label">Horário silencioso</h3>
        <p className="text-body text-text-secondary">
          {quiet?.enabled ? `Seus avisos respeitam o horário de ${quiet.start.replace(":00", "h")} às ${quiet.end.replace(":00", "h")}.` : "Você não definiu horário silencioso."} Um monitoramento nunca ignora essa regra.
        </p>
        <SelectField
          label="Limite diário"
          value={f.dailyLimit === null ? "" : String(f.dailyLimit)}
          onChange={(e) => setF({ dailyLimit: e.target.value ? Number(e.target.value) : null })}
          helperText="Vale o limite mais restrito entre o seu e o deste monitoramento."
          options={[{ value: "", label: `Usar limite pessoal${settings?.dailyLimit ? ` (${settings.dailyLimit} por dia)` : ""}` }, ...[1, 2, 3, 5].map((n) => ({ value: String(n), label: `Até ${n} por dia` }))]}
        />
      </section>
      {!pushEnabled && <p className="rounded-md bg-info-soft p-3 text-caption text-info">Você ainda não ativou as notificações. Os achados aparecerão normalmente no app.</p>}
    </div>
  );
}

// ---------------------------------------------------------------- 7. Revisão
function describeValue(key: string, v: unknown, unit?: string): string {
  if (typeof v === "boolean") return "Sim";
  if (Array.isArray(v)) return v.join(", ");
  if (typeof v === "string") return ENUM_LABELS[key]?.[v] ?? v;
  if (typeof v === "number") return unit === "R$" ? formatCents(Math.round(v * 100)).replace(",00", "") : unit === "%" ? `${v}%` : `${v}${unit ? ` ${unit}` : ""}`;
  return String(v);
}

export function StepReview({ draft, stores, household, onEdit, tree = CATEGORY_TREE }: { draft: MonitorDraft; stores: Store[]; household: Household; onEdit: (step: number) => void; tree?: CategoryDef[] }) {
  const root = tree.find((c) => c.id === draft.categoryId)!;
  const sub = root.subcategories.find((s) => s.id === draft.subcategoryId);
  const chosen = stores.filter((s) => draft.storeIds.includes(s.id));
  const fields = fieldsFor(draft.schema).filter((f) => hasValue(draft.criteria[f.key]));
  const warnings = partialSupportWarnings(draft, stores);
  const partner = household.members.find((m) => !m.isSelf);
  const Block = ({ title, step, children }: { title: string; step: number; children: React.ReactNode }) => (
    <section className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-h3">{title}</h3>
        <Button variant="ghost" size="sm" onClick={() => onEdit(step)} aria-label={`Editar ${title.toLowerCase()}`}>
          Editar
        </Button>
      </div>
      <div className="text-body">{children}</div>
    </section>
  );
  return (
    <div className="flex flex-col gap-3">
      <Block title="O que procurar" step={3}>
        <p className="text-body-strong">{draft.name}</p>
        <p className="text-text-secondary">
          {root.name} &gt; {sub?.name}
        </p>
        <p>{draft.query}</p>
      </Block>
      <Block title="Onde procurar" step={4}>
        <p>{chosen.map((s) => s.name).join(", ") || "Nenhuma loja"}</p>
      </Block>
      <Block title="Critérios" step={5}>
        {fields.length === 0 ? (
          <p className="text-text-secondary">Sem critérios: vamos avisar pelo preço abaixo do normal.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {fields.map((f) => (
              <li key={f.key}>
                {f.label}: <span className="font-semibold">{describeValue(f.key, draft.criteria[f.key], f.unit)}</span>{" "}
                <span className="text-caption text-text-secondary">({draft.required.includes(f.key) ? "obrigatório" : "preferência"})</span>
              </li>
            ))}
          </ul>
        )}
      </Block>
      <Block title="Quem recebe" step={6}>
        <p>{recipientLabel(draft.recipient, partner?.name ?? null)}</p>
      </Block>
      <Block title="Frequência" step={6}>
        <p>{frequencyLabel(draft.frequency)}</p>
        <p className="text-caption text-text-secondary">Horários e limites individuais respeitados.</p>
      </Block>
      {warnings.length > 0 && (
        <section role="note" className="flex flex-col gap-1 rounded-md bg-warning-soft p-4 text-warning">
          <p className="text-body-strong">Alguns critérios não são verificáveis em todas as lojas selecionadas.</p>
          <ul className="list-disc pl-5 text-caption">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
