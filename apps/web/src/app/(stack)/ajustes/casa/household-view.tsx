"use client";

import { BellRing, House, Mail, Pencil, Smartphone, Unplug, UserPlus, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { DeviceRow } from "@/components/domain/notifications";
import { RelativeTime } from "@/components/domain/relative-time";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";
import { BottomSheet, ConfirmDialog } from "@/components/patterns/overlays";
import { QueryView } from "@/components/patterns/query-view";
import { EmptyState } from "@/components/patterns/states";
import { useToast } from "@/components/patterns/toast";
import { Button, buttonVariants } from "@/components/primitives/button";
import { Skeleton } from "@/components/primitives/skeleton";
import { StatusBadge } from "@/components/primitives/status-badge";
import { TextField } from "@/components/primitives/text-field";
import { useDevices, useHouseholdMutations, usePartnerDevices, useSession } from "@/data/hooks";
import { useOnline } from "@/data/online";
import { useServices } from "@/services/provider";
import { partnerOf } from "@/domain/household";
import type { Device } from "@/domain/types";

function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="text-h3">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Casa e dispositivos (screens §13). Da outra pessoa, só o permitido: quantos aparelhos estão conectados. */
export function HouseholdView() {
  const session = useSession();
  const devices = useDevices();
  const online = useOnline();
  const toast = useToast();
  const m = useHouseholdMutations();
  const partner = session.data ? partnerOf(session.data.household) : null;
  const partnerDevices = usePartnerDevices(!!partner);
  const [sheet, setSheet] = useState<null | "name" | "invite" | { rename: Device }>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [disconnect, setDisconnect] = useState<Device | null>(null);
  const services = useServices();
  const [cancelInvite, setCancelInvite] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);

  const open = (s: typeof sheet, initial = "") => {
    setText(initial);
    setError(null);
    setSheet(s);
  };
  const fail = (e: Error) => setError(e.message || "Não conseguimos salvar. Tente novamente.");
  const submitSheet = () => {
    if (sheet === "name") m.rename.mutate(text, { onSuccess: () => (setSheet(null), toast({ message: "Nome da casa atualizado.", variant: "success" })), onError: fail });
    else if (sheet === "invite") m.invite.mutate(text.trim(), { onSuccess: () => (setSheet(null), toast({ message: "Convite enviado.", variant: "success" })), onError: fail });
    else if (sheet && typeof sheet === "object") {
      if (!text.trim()) return setError("Informe um nome.");
      m.renameDevice.mutate({ id: sheet.rename.id, name: text.trim() }, { onSuccess: () => setSheet(null), onError: fail });
    }
  };
  const test = (d: Device) => {
    setTesting(d.id);
    m.sendTest.mutate(d.id, {
      onSuccess: () => toast({ message: "Notificação de teste enviada. Confira se ela apareceu no seu celular.", variant: "success" }),
      onError: (e) => toast({ message: e.message ? `Não conseguimos enviar o teste. ${e.message}` : "Não conseguimos enviar o teste.", variant: "error" }),
      onSettled: () => setTesting(null),
    });
  };

  return (
    <>
      <AppHeader title="Casa e dispositivos" variant="detail" backHref="/ajustes" />
      <Main className="gap-6">
        <QueryView
          query={session}
          skeleton={
            <div role="status" aria-busy="true" aria-label="Carregando sua casa" className="flex flex-col gap-3">
              <Skeleton variant="card" height={72} />
              <Skeleton variant="card" height={120} />
            </div>
          }
          errorTitle="Não conseguimos carregar sua casa."
        >
          {({ household: h }) => (
            <>
              <section className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
                  <House aria-hidden size={22} />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <p className="text-body-strong break-words">{h.name}</p>
                  <p className="text-caption text-text-secondary">{h.members.length === 1 ? "1 membro" : `${h.members.length} membros`}</p>
                </div>
                <Button variant="ghost" size="sm" leadingIcon={Pencil} disabled={!online} onClick={() => open("name", h.name)}>
                  Editar nome
                </Button>
              </section>

              <Section title="Pessoas">
                <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
                  {h.members.map((mb) => (
                    <li key={mb.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
                      <span aria-hidden className={mb.isSelf ? "flex size-9 items-center justify-center rounded-full bg-persona-self-soft text-persona-self" : "flex size-9 items-center justify-center rounded-full bg-persona-partner-soft text-persona-partner"}>
                        <UserRound size={18} />
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="text-body-strong break-words">{mb.name}</span>
                        <span className="text-caption text-text-secondary">{mb.isSelf ? "Você" : "Membro da casa"}</span>
                      </span>
                    </li>
                  ))}
                  {h.pendingInvite && (
                    <li className="flex flex-col gap-2 px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Mail aria-hidden size={20} className="shrink-0 text-text-secondary" />
                        <span className="flex min-w-0 flex-col">
                          <span className="text-body break-all">{h.pendingInvite.email}</span>
                          <span className="flex flex-wrap items-center gap-2 text-caption text-text-secondary">
                            <StatusBadge label="Convite pendente" variant="warning" />
                            enviado <RelativeTime date={h.pendingInvite.sentAt} className="lowercase" />
                          </span>
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 pl-8">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!online}
                          loading={m.resendInvite.isPending}
                          onClick={() => m.resendInvite.mutate(undefined, { onSuccess: () => toast({ message: "Convite reenviado.", variant: "success" }) })}
                        >
                          Reenviar convite
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={!online}
                          onClick={async () => {
                            const link = await services.household.inviteLink().catch(() => null);
                            if (!link) return toast({ message: "Na demonstração não há link de convite.", variant: "info" });
                            if (navigator.share) await navigator.share({ title: "Convite para o Achados", url: link }).catch(() => undefined);
                            else {
                              await navigator.clipboard.writeText(link);
                              toast({ message: "Link do convite copiado.", variant: "success" });
                            }
                          }}
                        >
                          Compartilhar link
                        </Button>
                        <Button variant="ghost" size="sm" className="text-danger" disabled={!online} onClick={() => setCancelInvite(true)}>
                          Cancelar convite
                        </Button>
                      </div>
                    </li>
                  )}
                </ul>
                {h.members.length < h.maxMembers && !h.pendingInvite && (
                  <Button variant="outline" leadingIcon={UserPlus} disabled={!online} onClick={() => open("invite")}>
                    Convidar outra pessoa
                  </Button>
                )}
                {h.members.length > 1 && <p className="px-1 text-caption text-text-secondary">Monitoramentos marcados como “Ambos” são da casa: mudanças neles valem para vocês dois.</p>}
              </Section>

              <Section title="Meus aparelhos">
                <QueryView
                  query={devices}
                  skeleton={<Skeleton variant="card" height={140} />}
                  isEmpty={(d) => d.length === 0}
                  empty={{
                    icon: Smartphone,
                    title: "Nenhum aparelho conectado",
                    action: (
                      <Link href="/ajustes/notificacoes" className={buttonVariants({ className: "mt-2" })}>
                        Ativar notificações neste aparelho
                      </Link>
                    ),
                  }}
                  errorTitle="Não conseguimos carregar seus aparelhos."
                >
                  {(list) => (
                    <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
                      {list.map((d) => (
                        <DeviceRow
                          key={d.id}
                          device={d}
                          actions={
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                leadingIcon={BellRing}
                                disabled={!online || d.subscriptionStatus !== "connected"}
                                loading={testing === d.id}
                                loadingLabel="Enviando..."
                                onClick={() => test(d)}
                              >
                                Enviar teste
                              </Button>
                              <Button variant="ghost" size="sm" disabled={!online} onClick={() => open({ rename: d }, d.name)}>
                                Renomear
                              </Button>
                              <Button variant="ghost" size="sm" className="text-danger" leadingIcon={Unplug} disabled={!online} onClick={() => setDisconnect(d)}>
                                Desconectar
                              </Button>
                            </>
                          }
                        />
                      ))}
                    </ul>
                  )}
                </QueryView>
              </Section>

              {partner && (
                <Section title={`Aparelhos de ${partner.name}`}>
                  <p className="rounded-lg border border-border bg-surface px-4 py-3 text-body">
                    {partnerDevices.data
                      ? partnerDevices.data.connected === 0
                        ? "Nenhum aparelho conectado"
                        : partnerDevices.data.connected === 1
                          ? "1 aparelho conectado"
                          : `${partnerDevices.data.connected} aparelhos conectados`
                      : "Carregando…"}
                  </p>
                  <p className="px-1 text-caption text-text-secondary">Os aparelhos de cada pessoa são gerenciados por ela.</p>
                </Section>
              )}
            </>
          )}
        </QueryView>
      </Main>

      <BottomSheet
        open={sheet !== null}
        onOpenChange={(o) => !o && setSheet(null)}
        title={sheet === "name" ? "Nome da casa" : sheet === "invite" ? "Convidar outra pessoa" : "Renomear aparelho"}
        description={sheet === "invite" ? "Enviaremos um link de acesso para o e-mail informado." : undefined}
        footer={
          <Button loading={m.rename.isPending || m.invite.isPending || m.renameDevice.isPending} onClick={submitSheet}>
            {sheet === "invite" ? "Enviar convite" : "Salvar"}
          </Button>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitSheet();
          }}
        >
          <TextField
            label={sheet === "invite" ? "E-mail" : "Nome"}
            type={sheet === "invite" ? "email" : "text"}
            autoComplete={sheet === "invite" ? "email" : "off"}
            maxLength={40}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
            error={error}
            autoFocus
          />
        </form>
      </BottomSheet>

      <ConfirmDialog
        open={!!disconnect}
        onOpenChange={(o) => !o && setDisconnect(null)}
        title="Desconectar aparelho?"
        description={`${disconnect?.name ?? "Este aparelho"} deixará de receber avisos. Você pode conectar de novo pelas notificações.`}
        confirmLabel="Desconectar"
        destructive
        loading={m.removeDevice.isPending}
        onConfirm={() =>
          disconnect &&
          m.removeDevice.mutate(disconnect.id, {
            onSuccess: () => (setDisconnect(null), toast({ message: "Aparelho desconectado.", variant: "success" })),
            onError: () => toast({ message: "Não conseguimos desconectar. Tente novamente.", variant: "error" }),
          })
        }
      />
      <ConfirmDialog
        open={cancelInvite}
        onOpenChange={setCancelInvite}
        title="Cancelar convite?"
        description="O link enviado deixará de funcionar."
        confirmLabel="Cancelar convite"
        cancelLabel="Manter"
        destructive
        loading={m.cancelInvite.isPending}
        onConfirm={() => m.cancelInvite.mutate(undefined, { onSuccess: () => (setCancelInvite(false), toast({ message: "Convite cancelado.", variant: "success" })) })}
      />
    </>
  );
}
