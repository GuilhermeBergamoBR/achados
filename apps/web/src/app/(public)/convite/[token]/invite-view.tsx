"use client";

import { useQueryClient } from "@tanstack/react-query";
import { HeartHandshake, Link2Off } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthIllustration } from "@/components/domain/auth-layout";
import { Main } from "@/components/layout/app-shell";
import { Button, buttonVariants } from "@/components/primitives/button";
import { Spinner } from "@/components/primitives/spinner";
import { acceptInvite, getInvite, hasSession, signOut, type InviteInfo } from "@/lib/auth";
import { isStandalone } from "@/lib/platform";
import { dataSource } from "@/lib/supabase/client";
import { ServiceError } from "@/services/types";

/** Aceite explícito do convite (screens §1D). Nunca junta casas: quem já tem casa não pode aceitar. */
export function InviteView({ token }: { token: string }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [declined, setDeclined] = useState(false);

  useEffect(() => {
    if (dataSource() !== "supabase") return setInfo({ valid: false });
    void (async () => {
      if (!(await hasSession())) return router.replace(`/entrar?next=${encodeURIComponent(`/convite/${token}`)}` as never);
      try {
        setInfo(await getInvite(token));
      } catch {
        setInfo({ valid: false });
      }
    })();
  }, [token, router]);

  async function accept() {
    setBusy(true);
    setError(null);
    try {
      await acceptInvite(token);
      await qc.invalidateQueries();
      router.replace((isStandalone() ? "/configuracao/notificacoes" : "/configuracao/instalar") as never);
    } catch (e) {
      setError(e instanceof ServiceError ? e.message : "Não conseguimos aceitar o convite.");
      setBusy(false);
    }
  }

  if (!info) {
    return (
      <Main className="items-center justify-center">
        <div role="status" className="flex flex-col items-center gap-3">
          <Spinner className="size-8" />
          <p className="text-body">Abrindo convite...</p>
        </div>
      </Main>
    );
  }

  if (!info.valid || declined) {
    return (
      <Main className="text-center">
        <AuthIllustration>
          <Link2Off aria-hidden size={56} strokeWidth={1.5} />
        </AuthIllustration>
        <div className="flex flex-col gap-2" role="alert">
          <h1 className="text-h1">{declined ? "Convite não aceito" : "Este convite não está mais disponível."}</h1>
          <p className="text-body text-text-secondary">{declined ? "Você pode aceitar depois pelo mesmo link, enquanto ele valer." : "Solicite outro convite a quem convidou você."}</p>
        </div>
        <Link href="/entrar" className={buttonVariants({ variant: "outline", fullWidth: true })}>
          Voltar ao início
        </Link>
      </Main>
    );
  }

  if (info.alreadyMember) {
    return (
      <Main className="text-center">
        <h1 className="mt-10 text-h1">Você já faz parte de uma casa</h1>
        <p className="text-body text-text-secondary">Casas não são juntadas automaticamente. Para entrar nesta, use outra conta de e-mail.</p>
        <Link href="/achados" className={buttonVariants({ fullWidth: true })}>
          Ir para os achados
        </Link>
      </Main>
    );
  }

  if (!info.emailMatches) {
    return (
      <Main className="text-center">
        <h1 className="mt-10 text-h1">Este convite foi enviado para outro e-mail</h1>
        <p className="text-body text-text-secondary">Entre com o e-mail que recebeu o convite.</p>
        <Button
          fullWidth
          onClick={async () => {
            await signOut();
            router.replace(`/entrar?next=${encodeURIComponent(`/convite/${token}`)}` as never);
          }}
        >
          Entrar com outro e-mail
        </Button>
      </Main>
    );
  }

  return (
    <Main>
      <AuthIllustration>
        <HeartHandshake aria-hidden size={56} strokeWidth={1.5} />
      </AuthIllustration>
      <div className="flex flex-col gap-3 text-center">
        <h1 className="text-h1">Vocês vão encontrar boas oportunidades juntos!</h1>
        <p className="text-body">
          {info.inviterName ? <strong>{info.inviterName}</strong> : "Alguém"} convidou você para a casa <strong>{info.householdName}</strong>.
        </p>
        <p className="text-body text-text-secondary">Os monitoramentos podem ser compartilhados. Suas preferências de notificações continuam sendo suas.</p>
      </div>
      {error && <p role="alert" className="text-caption text-danger">{error}</p>}
      <div className="flex flex-col gap-3">
        <Button fullWidth loading={busy} loadingLabel="Entrando na casa..." onClick={accept}>
          Aceitar convite
        </Button>
        <Button variant="ghost" fullWidth disabled={busy} onClick={() => setDeclined(true)}>
          Recusar
        </Button>
      </div>
    </Main>
  );
}
