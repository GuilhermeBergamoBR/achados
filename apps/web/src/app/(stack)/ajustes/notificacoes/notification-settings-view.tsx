"use client";

import { BellRing, History, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { NotificationPreview } from "@/components/domain/notifications";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";
import { ConfirmDialog } from "@/components/patterns/overlays";
import { QueryView } from "@/components/patterns/query-view";
import { SegmentedControl } from "@/components/patterns/segmented-control";
import { StickyActionBar, StickyActionBarSpacer } from "@/components/patterns/sticky-action-bar";
import { useToast } from "@/components/patterns/toast";
import { Button } from "@/components/primitives/button";
import { Checkbox, Switch } from "@/components/primitives/choice-controls";
import { SelectField } from "@/components/primitives/select-field";
import { Skeleton } from "@/components/primitives/skeleton";
import { TextField } from "@/components/primitives/text-field";
import { useHouseholdMutations, useNotificationSettings, useSaveNotificationSettings, useSession } from "@/data/hooks";
import { useOnline } from "@/data/online";
import {
  DAILY_LIMIT_LABEL,
  DAILY_LIMIT_OPTIONS,
  dailyLimitChoice,
  MAX_FREQUENCY_OPTIONS,
  quietHoursSummary,
  settingsEqual,
  validateSettings,
  type DailyLimitChoice,
  type PreviewVariant,
} from "@/domain/notifications";
import type { MaxFrequency, PersonalNotificationSettings } from "@/domain/types";
import { DevicePermissionCard, useDeviceState } from "./device-permission-card";

function Card({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
      {title && <h2 className="text-h3">{title}</h2>}
      {children}
    </section>
  );
}

/** Preferências pessoais (screens §11). Salvar é explícito; sair com alterações pede confirmação. */
export function NotificationSettingsView() {
  const settings = useNotificationSettings();
  return (
    <QueryView
      query={settings}
      skeleton={
        <>
          <AppHeader title="Notificações" subtitle="Você decide quando quer ser avisado." variant="detail" backHref="/ajustes" />
          <Main>
            <div role="status" aria-busy="true" aria-label="Carregando preferências" className="flex flex-col gap-4">
              <Skeleton variant="card" height={72} />
              <Skeleton variant="card" height={112} />
              <Skeleton variant="card" height={260} />
              <Skeleton variant="card" height={160} />
            </div>
          </Main>
        </>
      }
      errorTitle="Não conseguimos carregar suas preferências."
    >
      {(saved) => <SettingsForm saved={saved} />}
    </QueryView>
  );
}

function SettingsForm({ saved }: { saved: PersonalNotificationSettings }) {
  const router = useRouter();
  const toast = useToast();
  const online = useOnline();
  const session = useSession();
  const save = useSaveNotificationSettings();
  const { sendTest } = useHouseholdMutations();
  const device = useDeviceState();
  const [draft, setDraft] = useState<PersonalNotificationSettings>(saved);
  const [limitChoice, setLimitChoice] = useState<DailyLimitChoice>(dailyLimitChoice(saved.dailyLimit));
  const [preview, setPreview] = useState<PreviewVariant>("individual");
  const [leaving, setLeaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  // chegou versão nova do servidor (ex.: cache restaurado e depois atualizado): adota se não houver edição em andamento
  const [base, setBase] = useState(saved);
  if (base !== saved) {
    setBase(saved);
    if (settingsEqual(draft, base)) {
      setDraft(saved);
      setLimitChoice(dailyLimitChoice(saved.dailyLimit));
    }
  }
  const dirty = !settingsEqual(draft, saved);
  const errors = validateSettings(draft);
  const valid = Object.keys(errors).length === 0;
  const err = (k: keyof typeof errors) => (showErrors || k === "quietEnd" || k === "dailyLimit" ? errors[k] : undefined) ?? null;

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const set = <K extends keyof PersonalNotificationSettings>(k: K, v: PersonalNotificationSettings[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const setQuiet = (patch: Partial<PersonalNotificationSettings["quietHours"]>) => setDraft((d) => ({ ...d, quietHours: { ...d.quietHours, ...patch } }));

  const submit = () => {
    if (!valid) return setShowErrors(true);
    save.mutate(draft, {
      onSuccess: (v) => {
        setDraft(v);
        toast({ message: "Preferências salvas.", variant: "success" });
      },
      onError: () => toast({ message: "Não conseguimos salvar suas preferências.", variant: "error" }),
    });
  };

  const me = session.data?.member;
  const off = !draft.enabled;

  return (
    <>
      <AppHeader title="Notificações" subtitle="Você decide quando quer ser avisado." variant="detail" onBack={() => (dirty ? setLeaving(true) : router.push("/ajustes"))} />
      <Main className="gap-4">
        <div className="flex items-center gap-3">
          <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-persona-self-soft text-persona-self">
            {me ? me.name.slice(0, 1).toUpperCase() : <UserRound size={20} />}
          </span>
          <div className="flex flex-col">
            <p className="text-body-strong">Minhas preferências</p>
            <p className="text-caption text-text-secondary">Estas configurações valem apenas para você.</p>
          </div>
        </div>

        <DevicePermissionCard online={online} />

        <Card>
          <Switch label="Receber notificações" description="Desative para acompanhar seus achados apenas pelo app." checked={draft.enabled} onCheckedChange={(v) => set("enabled", v)} />
          <fieldset disabled={off} className="flex flex-col gap-4 disabled:opacity-70">
            <legend className="sr-only">Frequência e limite</legend>
            <SelectField
              label="Frequência máxima"
              value={draft.maxFrequency}
              onChange={(e) => set("maxFrequency", e.target.value as MaxFrequency)}
              options={MAX_FREQUENCY_OPTIONS}
              helperText="Vale como teto: um monitoramento nunca avisa mais do que isso."
            />
            {draft.maxFrequency === "daily_digest" && (
              <TextField label="Horário do resumo" type="time" value={draft.digestTime} onChange={(e) => set("digestTime", e.target.value)} error={err("digestTime")} />
            )}
            <SelectField
              label="Limite de avisos por dia"
              value={limitChoice}
              onChange={(e) => {
                const c = e.target.value as DailyLimitChoice;
                setLimitChoice(c);
                set("dailyLimit", c === "none" ? null : c === "custom" ? (draft.dailyLimit ?? 5) : Number(c));
              }}
              options={DAILY_LIMIT_OPTIONS.map((o) => ({ value: o, label: DAILY_LIMIT_LABEL[o] }))}
              helperText="Resumos agrupados contam como um único aviso."
            />
            {limitChoice === "custom" && (
              <TextField
                label="Avisos por dia"
                type="number"
                inputMode="numeric"
                min={1}
                max={50}
                value={draft.dailyLimit ?? ""}
                onChange={(e) => set("dailyLimit", e.target.value === "" ? 0 : Math.trunc(Number(e.target.value)))}
                error={err("dailyLimit")}
              />
            )}
          </fieldset>
        </Card>

        <Card>
          <fieldset disabled={off} className="flex flex-col gap-3 disabled:opacity-70">
            <legend className="sr-only">Horário silencioso</legend>
            <Switch
              label="Horário silencioso"
              description="Recomendado. Nesse período, os avisos esperam até de manhã."
              checked={draft.quietHours.enabled}
              onCheckedChange={(v) => setQuiet({ enabled: v })}
            />
            {draft.quietHours.enabled && (
              <>
                <div className="grid grid-cols-1 gap-3 min-[370px]:grid-cols-2">
                  <TextField label="Das" type="time" value={draft.quietHours.start} onChange={(e) => setQuiet({ start: e.target.value })} error={err("quietStart")} />
                  <TextField label="Até" type="time" value={draft.quietHours.end} onChange={(e) => setQuiet({ end: e.target.value })} error={err("quietEnd")} />
                </div>
                {!errors.quietStart && !errors.quietEnd && <p className="text-caption text-text-secondary">{quietHoursSummary(draft.quietHours.start, draft.quietHours.end)}, horário de Brasília.</p>}
                <Checkbox
                  label="Permitir achados urgentes nesse período"
                  description="Somente ofertas com urgência comprovada. O limite diário continua valendo."
                  checked={draft.quietHours.allowUrgent}
                  onCheckedChange={(v) => setQuiet({ allowUrgent: v })}
                />
              </>
            )}
          </fieldset>
        </Card>

        <Card>
          <Switch
            label="Mostrar detalhes na tela de bloqueio"
            description="Desativado, o aviso diz só “Você tem um novo achado”. O aparelho também pode esconder o conteúdo pelas configurações dele."
            checked={draft.lockscreenDetails}
            onCheckedChange={(v) => set("lockscreenDetails", v)}
          />
        </Card>

        <Card title="Como você vai receber">
          <SegmentedControl
            label="Tipo de aviso"
            value={preview}
            onChange={setPreview}
            options={[
              { value: "individual", label: "Individual" },
              { value: "urgent", label: "Urgente" },
              { value: "digest", label: "Resumo" },
            ]}
          />
          <NotificationPreview variant={preview} lockscreenDetails={draft.lockscreenDetails} />
          <p className="text-caption text-text-secondary">A aparência pode variar conforme o aparelho.</p>
          <Button
            variant="outline"
            leadingIcon={BellRing}
            disabled={!online || device.state !== "connected"}
            loading={sendTest.isPending}
            loadingLabel="Enviando..."
            onClick={() =>
              device.currentDeviceId &&
              sendTest.mutate(device.currentDeviceId, {
                onSuccess: () => toast({ message: "Notificação de teste enviada. Confira se ela apareceu no seu celular.", variant: "success" }),
                onError: () => toast({ message: "Não conseguimos enviar o teste.", variant: "error" }),
              })
            }
          >
            Enviar teste para este celular
          </Button>
          {device.state !== "connected" && device.state !== "loading" && <p className="text-caption text-text-secondary">Ative as notificações neste aparelho para enviar um teste.</p>}
        </Card>

        <Link href="/ajustes/notificacoes/historico" className="flex min-h-11 items-center gap-2 self-start text-label text-primary underline underline-offset-4">
          <History aria-hidden size={18} /> Ver histórico de notificações
        </Link>

        <StickyActionBarSpacer withCaption={!online} />
        <StickyActionBar caption={!online ? "Você está offline. As alterações ficam aqui até a conexão voltar." : undefined}>
          <Button disabled={!dirty || !online} loading={save.isPending} loadingLabel="Salvando" onClick={submit}>
            Salvar preferências
          </Button>
        </StickyActionBar>
      </Main>

      <ConfirmDialog
        open={leaving}
        onOpenChange={setLeaving}
        title="Descartar alterações?"
        description="Você mudou suas preferências e ainda não salvou."
        confirmLabel="Descartar"
        cancelLabel="Continuar editando"
        destructive
        onConfirm={() => {
          setLeaving(false);
          router.push("/ajustes");
        }}
      />
    </>
  );
}
