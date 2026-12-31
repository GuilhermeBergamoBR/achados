"use client";

import { CircleCheck, EllipsisVertical, Info, MonitorSmartphone, Download, PlusSquare, Share, Smartphone, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { StickyActionBar, StickyActionBarSpacer } from "@/components/patterns/sticky-action-bar";
import { Button, buttonVariants } from "@/components/primitives/button";
import { Skeleton } from "@/components/primitives/skeleton";
import { TransferCodeCard } from "@/components/domain/transfer-code-card";
import { useOnline } from "@/data/online";
import { detectPlatform, isStandalone, type Platform } from "@/lib/platform";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const STEPS: Record<"ios" | "android", { icon: LucideIcon; title: string; description: string }[]> = {
  ios: [
    { icon: Share, title: "Toque em Compartilhar", description: "Abra o menu de compartilhamento do Safari." },
    { icon: PlusSquare, title: "Adicionar à Tela de Início", description: "Procure essa opção no menu." },
    { icon: Smartphone, title: "Abra como app da web", description: "Se a opção aparecer, mantenha-a ativada e toque em Adicionar." },
  ],
  android: [
    { icon: EllipsisVertical, title: "Abra o menu do Chrome", description: "Toque nos três pontos no canto da tela." },
    { icon: Download, title: "Instalar aplicativo", description: "A opção também pode aparecer como Adicionar à tela inicial." },
    { icon: CircleCheck, title: "Confirme a instalação", description: "O Achados aparecerá junto aos seus apps." },
  ],
};

/**
 * Guia de instalação (screens §2). Nunca marca como instalado por conta própria: só o modo standalone confirma.
 * O botão "Instalar Achados" só aparece quando o navegador oferece a instalação (beforeinstallprompt).
 */
export function InstallGuide({ exitHref, continueHref = exitHref }: { exitHref: string; continueHref?: string }) {
  const router = useRouter();
  const online = useOnline();
  const [env, setEnv] = useState<{ platform: Platform; installed: boolean } | null>(null);
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [failed, setFailed] = useState(false);
  const [understood, setUnderstood] = useState(false);

  useEffect(() => {
    const detect = () => setEnv({ platform: detectPlatform(navigator.userAgent, navigator.maxTouchPoints), installed: isStandalone() });
    detect();
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as BeforeInstallPromptEvent);
    };
    const mq = window.matchMedia("(display-mode: standalone)");
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", detect);
    mq.addEventListener("change", detect);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", detect);
      mq.removeEventListener("change", detect);
    };
  }, []);

  if (!env)
    return (
      <div role="status" aria-busy="true" aria-label="Verificando este aparelho" className="flex flex-col items-center gap-4 pt-6">
        <Skeleton variant="circle" width={80} height={80} />
        <Skeleton width="70%" height={28} />
        <Skeleton variant="card" height={220} className="w-full" />
      </div>
    );

  if (env.installed)
    return (
      <div className="flex flex-col items-center gap-3 pt-10 text-center">
        <CircleCheck aria-hidden size={48} className="text-success" />
        <h2 className="text-h1">Tudo pronto!</h2>
        <p className="text-body text-text-secondary">O Achados já está instalado neste aparelho.</p>
        <Link href={continueHref as never} className={buttonVariants({ className: "mt-4 w-full" })}>
          Continuar
        </Link>
      </div>
    );

  const kind = env.platform === "ios" ? "ios" : env.platform === "android" ? "android" : null;

  const install = async () => {
    if (!prompt) return;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      setPrompt(null);
      if (choice.outcome === "accepted") setEnv((e) => (e ? { ...e, installed: isStandalone() } : e));
    } catch {
      setFailed(true);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/icon.svg" alt="" width={80} height={80} className="mx-auto rounded-2xl" />
      <div className="flex flex-col gap-2 text-center">
        <h2 className="text-h1">Seus achados, sempre à mão</h2>
        <p className="text-body text-text-secondary">
          {kind === "android"
            ? "Instale o Achados para acessar suas ofertas sem precisar abrir o navegador."
            : "Adicione o Achados à Tela de Início para abrir como um app e receber notificações."}
        </p>
      </div>

      {!online && (
        <p role="status" className="rounded-md bg-warning-soft p-3 text-caption text-warning">
          Você está offline. As instruções continuam valendo, mas a instalação pode precisar de internet.
        </p>
      )}
      {failed && (
        <p role="alert" className="rounded-md bg-danger-soft p-3 text-caption text-danger">
          Não foi possível iniciar a instalação. Siga os passos abaixo pelo menu do navegador.
        </p>
      )}

      {kind ? (
        <ol className="flex flex-col rounded-lg border border-border bg-surface p-4">
          {STEPS[kind].map((s, i) => {
            const Icon = s.icon;
            return (
              <li key={s.title} className="flex min-h-16 items-start gap-3 py-2">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-label text-primary">{i + 1}</span>
                <Icon aria-hidden size={24} strokeWidth={1.75} className="mt-1 shrink-0 text-text-secondary" />
                <span className="flex flex-col">
                  <span className="text-body-strong">{s.title}</span>
                  <span className="text-caption text-text-secondary">{s.description}</span>
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-border bg-surface p-4 text-center">
          <MonitorSmartphone aria-hidden size={32} className="text-text-secondary" />
          <p className="text-body-strong">{prompt ? "Este navegador permite instalar o Achados." : "Seu navegador não oferece instalação."}</p>
          {!prompt && <p className="text-caption text-text-secondary">Você ainda pode usar o Achados pelo navegador. Para receber avisos no celular, abra o endereço no Safari (iPhone) ou no Chrome (Android).</p>}
        </div>
      )}

      {kind === "ios" && (
        <p className="flex gap-2 rounded-md bg-info-soft p-3 text-caption text-info">
          <Info aria-hidden size={16} className="mt-0.5 shrink-0" />
          No iPhone, as notificações só funcionam quando o Achados está na Tela de Início (iOS 16.4 ou mais recente). As telas podem variar conforme a versão.
        </p>
      )}
      {kind === "ios" && <TransferCodeCard title="Já instalou? Entre no app com um código" />}
      {understood && (
        <p role="status" className="rounded-md bg-primary-soft p-3 text-body text-primary">
          Agora saia do navegador e abra o Achados pelo ícone na Tela de Início.
        </p>
      )}

      <StickyActionBarSpacer withCaption />
      <StickyActionBar
        caption={
          <button type="button" onClick={() => router.push(exitHref as never)} className="min-h-11 underline underline-offset-4">
            Agora não
          </button>
        }
      >
        {prompt ? (
          <Button leadingIcon={Download} onClick={install}>
            Instalar Achados
          </Button>
        ) : (
          <Button onClick={() => (kind === "ios" ? setUnderstood(true) : router.push(exitHref as never))}>Entendi</Button>
        )}
      </StickyActionBar>
    </div>
  );
}
