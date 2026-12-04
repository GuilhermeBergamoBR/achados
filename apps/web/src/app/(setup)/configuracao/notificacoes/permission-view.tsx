"use client";

import { BellOff, BellRing, Check, CircleCheck, Smartphone, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useDeviceState } from "@/app/(stack)/ajustes/notificacoes/device-permission-card";
import { NotificationPreview } from "@/components/domain/notifications";
import { Main } from "@/components/layout/app-shell";
import { BottomSheet } from "@/components/patterns/overlays";
import { StickyActionBar, StickyActionBarSpacer } from "@/components/patterns/sticky-action-bar";
import { Button, buttonVariants } from "@/components/primitives/button";
import { Skeleton } from "@/components/primitives/skeleton";
import { useOnline } from "@/data/online";

const NEXT = "/onboarding";

function Hero({ icon: Icon, tone = "primary" }: { icon: typeof BellRing; tone?: "primary" | "warning" | "success" }) {
  const bg = tone === "warning" ? "bg-warning-soft text-warning" : tone === "success" ? "bg-success-soft text-success" : "bg-primary-soft text-primary";
  return (
    <div className={`mx-auto mt-6 flex size-24 items-center justify-center rounded-full ${bg}`}>
      <Icon aria-hidden size={48} strokeWidth={1.5} />
    </div>
  );
}

/**
 * Permissão de notificações (screens §3). O pedido nativo só acontece pelo botão (gesto direto);
 * "concedida" não basta: a inscrição precisa ser registrada no servidor para contar como ativa.
 */
export function PermissionView() {
  const d = useDeviceState();
  const online = useOnline();
  const [howTo, setHowTo] = useState(false);

  if (d.state === "loading") {
    return (
      <Main>
        <div role="status" className="flex flex-col gap-4">
          <span className="sr-only">Conectando este aparelho...</span>
          <Skeleton variant="card" height={96} />
          <Skeleton variant="card" height={160} />
        </div>
      </Main>
    );
  }

  if (d.state === "connected") {
    return (
      <Main className="text-center">
        <Hero icon={CircleCheck} tone="success" />
        <h1 className="text-h1" role="status">Notificações ativadas!</h1>
        <p className="text-body text-text-secondary">Vamos avisar quando encontrarmos algo que vale a pena.</p>
        <Link href={NEXT} className={buttonVariants({ fullWidth: true })}>
          Continuar
        </Link>
      </Main>
    );
  }

  if (d.state === "needs_install") {
    return (
      <Main className="text-center">
        <Hero icon={Smartphone} tone="warning" />
        <h1 className="text-h1">Instale o Achados para receber notificações.</h1>
        <p className="text-body text-text-secondary">No iPhone, os avisos só funcionam com o app na Tela de Início.</p>
        <Link href="/configuracao/instalar" className={buttonVariants({ fullWidth: true })}>
          Ver como instalar
        </Link>
        <Link href={NEXT} className={buttonVariants({ variant: "ghost", fullWidth: true })}>
          Continuar sem notificações
        </Link>
      </Main>
    );
  }

  if (d.state === "unsupported") {
    return (
      <Main className="text-center">
        <Hero icon={BellOff} tone="warning" />
        <h1 className="text-h1">Seu navegador não oferece suporte a notificações.</h1>
        <p className="text-body text-text-secondary">Você pode continuar acompanhando seus achados pelo app.</p>
        <Link href={NEXT} className={buttonVariants({ fullWidth: true })}>
          Continuar
        </Link>
      </Main>
    );
  }

  if (d.state === "denied") {
    return (
      <Main className="text-center">
        <Hero icon={BellOff} tone="warning" />
        <h1 className="text-h1">Notificações desativadas</h1>
        <p className="text-body text-text-secondary">
          Você pode continuar acompanhando seus achados pelo app. Se quiser receber avisos, altere a permissão nas configurações do aparelho.
        </p>
        <Button fullWidth variant="outline" onClick={() => setHowTo(true)}>
          Como ativar
        </Button>
        <Link href={NEXT} className={buttonVariants({ variant: "ghost", fullWidth: true })}>
          Continuar sem notificações
        </Link>
        <BottomSheet open={howTo} onOpenChange={setHowTo} title="Como ativar as notificações">
          <p className="text-body">
            {d.platform === "ios"
              ? "Abra Ajustes > Notificações > Achados e permita as notificações."
              : d.platform === "android"
                ? "No Chrome, toque nos três pontos > Configurações > Configurações do site > Notificações e permita o Achados. Se o app estiver instalado, confira também as notificações do app nas configurações do Android."
                : "Nas configurações do navegador, procure as permissões do site e permita as notificações do Achados."}
          </p>
        </BottomSheet>
      </Main>
    );
  }

  // off (ainda não pedido) ou disconnected (concedida, mas a inscrição falhou)
  const failed = d.state === "disconnected";
  return (
    <>
      <Main>
        <Hero icon={failed ? TriangleAlert : BellRing} tone={failed ? "warning" : "primary"} />
        <div className="flex flex-col gap-2 text-center">
          <h1 className="text-h1">{failed ? "Quase lá" : "Só quando valer a pena"}</h1>
          <p className="text-body text-text-secondary">
            {failed
              ? "A permissão foi concedida, mas não conseguimos conectar este aparelho."
              : "Vamos avisar quando encontrarmos algo que realmente combina com o que você procura."}
          </p>
        </div>
        {!failed && (
          <>
            <NotificationPreview variant="individual" lockscreenDetails />
            <ul className="flex flex-col gap-3">
              {["Você escolhe a frequência.", "Respeitamos seu horário silencioso.", "Nada de promoções aleatórias."].map((t) => (
                <li key={t} className="flex items-center gap-3 text-body">
                  <Check aria-hidden size={20} className="shrink-0 text-success" />
                  {t}
                </li>
              ))}
            </ul>
          </>
        )}
        {!online && (
          <p role="status" className="rounded-lg bg-warning-soft p-3 text-caption">
            Conecte-se à internet para ativar os avisos.
          </p>
        )}
        <StickyActionBarSpacer />
      </Main>
      <StickyActionBar>
        <Button fullWidth leadingIcon={BellRing} disabled={!online} loading={d.connecting} loadingLabel="Conectando este aparelho..." onClick={d.connect}>
          {failed ? "Tentar novamente" : "Ativar notificações"}
        </Button>
        <Link href={NEXT} className={buttonVariants({ variant: "ghost", fullWidth: true })}>
          Agora não
        </Link>
      </StickyActionBar>
    </>
  );
}
