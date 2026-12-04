"use client";

import { BellOff, BellRing, CircleCheck, Smartphone, TriangleAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { BottomSheet } from "@/components/patterns/overlays";
import { useToast } from "@/components/patterns/toast";
import { Button, buttonVariants } from "@/components/primitives/button";
import { Skeleton } from "@/components/primitives/skeleton";
import { useDevices, useHouseholdMutations } from "@/data/hooks";
import { usePushEnv } from "@/data/push";
import { cn } from "@/lib/cn";

export type DeviceState = "loading" | "connected" | "off" | "denied" | "disconnected" | "needs_install" | "unsupported";

/** Situação deste aparelho: permissão do navegador + inscrição registrada no backend. */
export function useDeviceState(): { state: DeviceState; currentDeviceId: string | null; connect: () => Promise<void>; connecting: boolean; platform: string | null } {
  const { env, request } = usePushEnv();
  const devices = useDevices();
  const { connectCurrent } = useHouseholdMutations();
  const toast = useToast();
  const current = devices.data?.find((d) => d.isCurrent) ?? null;
  let state: DeviceState = "loading";
  if (env && !devices.isPending) {
    if (env.support === "unsupported") state = "unsupported";
    else if (env.support === "needs_install") state = "needs_install";
    else if (env.permission === "denied") state = "denied";
    else if (env.permission !== "granted") state = "off";
    else state = current?.subscriptionStatus === "connected" ? "connected" : "disconnected";
  }
  const connect = async () => {
    const p = env?.permission === "granted" ? "granted" : await request();
    if (p !== "granted") return;
    try {
      await connectCurrent.mutateAsync();
      toast({ message: "Notificações ativadas!", variant: "success" });
    } catch {
      toast({ message: "A permissão foi concedida, mas não conseguimos conectar este aparelho.", variant: "error" });
    }
  };
  return { state, currentDeviceId: current?.id ?? null, connect, connecting: connectCurrent.isPending, platform: env?.platform ?? null };
}

const COPY: Record<Exclude<DeviceState, "loading">, { icon: LucideIcon; tone: "success" | "warning" | "neutral"; title: string; description: string }> = {
  connected: { icon: CircleCheck, tone: "success", title: "Notificações ativadas neste aparelho", description: "Os avisos chegam aqui conforme as suas preferências." },
  off: { icon: BellOff, tone: "warning", title: "Notificações desativadas", description: "Ative para receber os avisos neste aparelho." },
  denied: { icon: BellOff, tone: "warning", title: "Notificações desativadas", description: "A permissão foi negada nas configurações do aparelho." },
  disconnected: { icon: TriangleAlert, tone: "warning", title: "Permissão concedida, aparelho desconectado", description: "Reconecte para voltar a receber os avisos aqui." },
  needs_install: { icon: Smartphone, tone: "warning", title: "Instale o Achados para receber notificações.", description: "No iPhone, os avisos só funcionam com o app na Tela de Início." },
  unsupported: { icon: BellOff, tone: "neutral", title: "Seu navegador não oferece suporte a notificações.", description: "Você pode continuar acompanhando seus achados pelo app." },
};

export function DevicePermissionCard({ online }: { online: boolean }) {
  const d = useDeviceState();
  const [howTo, setHowTo] = useState(false);
  if (d.state === "loading") return <Skeleton variant="card" height={112} />;
  const c = COPY[d.state];
  const Icon = c.icon;
  return (
    <section aria-label="Este aparelho" className={cn("flex flex-col gap-3 rounded-lg p-4", c.tone === "success" ? "bg-success-soft" : c.tone === "warning" ? "bg-warning-soft" : "bg-surface-muted")}>
      <div className="flex gap-3">
        <Icon aria-hidden size={24} className={cn("mt-0.5 shrink-0", c.tone === "success" ? "text-success" : c.tone === "warning" ? "text-warning" : "text-text-secondary")} />
        <div className="flex flex-col gap-0.5">
          <p className="text-body-strong">{c.title}</p>
          <p className="text-caption text-text-secondary">{c.description}</p>
        </div>
      </div>
      {(d.state === "off" || d.state === "disconnected") &&
        (online ? (
          <Button variant="primary" size="md" leadingIcon={BellRing} loading={d.connecting} loadingLabel="Conectando este aparelho..." onClick={d.connect}>
            {d.state === "off" ? "Ativar notificações" : "Reconectar aparelho"}
          </Button>
        ) : (
          <p className="text-caption">Conecte-se à internet para ativar os avisos.</p>
        ))}
      {d.state === "denied" && (
        <Button variant="outline" size="md" onClick={() => setHowTo(true)}>
          Como ativar
        </Button>
      )}
      {d.state === "needs_install" && (
        <Link href="/ajustes/instalacao" className={buttonVariants({ variant: "outline", size: "md" })}>
          Ver como instalar
        </Link>
      )}
      <BottomSheet open={howTo} onOpenChange={setHowTo} title="Como ativar as notificações">
        <p className="text-body">
          {d.platform === "ios"
            ? "Abra Ajustes > Notificações > Achados e permita as notificações."
            : d.platform === "android"
              ? "No Chrome, toque nos três pontos > Configurações > Configurações do site > Notificações e permita o Achados. Se o app estiver instalado, confira também as notificações do app nas configurações do Android."
              : "Nas configurações do navegador, procure as permissões do site e permita as notificações do Achados."}
        </p>
        <p className="mt-3 text-caption text-text-secondary">Depois, volte para esta tela.</p>
      </BottomSheet>
    </section>
  );
}
