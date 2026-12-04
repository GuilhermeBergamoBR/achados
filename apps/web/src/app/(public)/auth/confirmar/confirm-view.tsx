"use client";

import { CircleCheck, Link2Off } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthIllustration } from "@/components/domain/auth-layout";
import { Main } from "@/components/layout/app-shell";
import { Button, buttonVariants } from "@/components/primitives/button";
import { Spinner } from "@/components/primitives/spinner";
import { createTransferCode, safeNext } from "@/lib/auth";
import { detectPlatform, isStandalone } from "@/lib/platform";
import { dataSource, getSupabase } from "@/lib/supabase/client";

type State = { k: "checking" } | { k: "expired" } | { k: "transfer"; code: string | null; to: string };

/**
 * Destino do link mágico (screens §1B). O Supabase devolve a sessão na URL; aqui decidimos o próximo passo:
 * sem casa → /auth/casa; convite → /convite/…; senão o destino preservado.
 * No iPhone, fora do app instalado, mostramos um código para entrar também no app da Tela de Início.
 */
export function ConfirmView() {
  const router = useRouter();
  const params = useSearchParams();
  const [state, setState] = useState<State>({ k: "checking" });

  useEffect(() => {
    if (dataSource() !== "supabase") return setState({ k: "expired" });
    const hash = new URLSearchParams(location.hash.slice(1));
    if (hash.get("error") || params.get("error")) return setState({ k: "expired" });
    const sb = getSupabase();
    let done = false;
    const proceed = async () => {
      if (done) return;
      const { data } = await sb.auth.getSession();
      if (!data.session) return;
      done = true;
      const next = safeNext(params.get("next"));
      const { data: me } = await sb.from("profiles").select("id").eq("user_id", data.session.user.id).maybeSingle();
      const profileId = me?.id ?? null;
      const to = next.startsWith("/convite/") ? next : profileId ? next : `/auth/casa?next=${encodeURIComponent(next)}`;
      const iosBrowser = detectPlatform(navigator.userAgent, navigator.maxTouchPoints) === "ios" && !isStandalone();
      if (!iosBrowser) return router.replace(to as never);
      setState({ k: "transfer", code: null, to });
      try {
        setState({ k: "transfer", code: await createTransferCode(), to });
      } catch {
        setState({ k: "transfer", code: null, to });
      }
    };
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => session && void proceed());
    void proceed();
    // sem sessão depois de alguns segundos: link usado, expirado ou aberto sem o token
    const t = setTimeout(() => !done && setState({ k: "expired" }), 6000);
    return () => {
      sub.subscription.unsubscribe();
      clearTimeout(t);
    };
  }, [params, router]);

  if (state.k === "checking") {
    return (
      <Main className="items-center justify-center text-center">
        <div role="status" className="flex flex-col items-center gap-3">
          <Spinner className="size-8" />
          <p className="text-body">Confirmando seu acesso...</p>
        </div>
      </Main>
    );
  }
  if (state.k === "expired") {
    return (
      <Main className="text-center">
        <AuthIllustration>
          <Link2Off aria-hidden size={56} strokeWidth={1.5} />
        </AuthIllustration>
        <div className="flex flex-col gap-2" role="alert">
          <h1 className="text-h1">Esse link expirou</h1>
          <p className="text-body text-text-secondary">Solicite um novo link para entrar.</p>
        </div>
        <Link href="/entrar" className={buttonVariants({ fullWidth: true })}>
          Receber novo link
        </Link>
      </Main>
    );
  }
  return (
    <Main className="text-center">
      <AuthIllustration>
        <CircleCheck aria-hidden size={56} strokeWidth={1.5} />
      </AuthIllustration>
      <div className="flex flex-col gap-2">
        <h1 className="text-h1">Você entrou!</h1>
        <p className="text-body text-text-secondary">Usando o Achados instalado na Tela de Início? Abra o app, toque em “Tenho um código” e digite:</p>
      </div>
      <p className="text-display tracking-[0.2em]" aria-live="polite" aria-label={state.code ? `Código ${state.code.split("").join(" ")}` : "Gerando código"}>
        {state.code ?? <Spinner className="mx-auto size-6" />}
      </p>
      <p className="text-caption text-text-secondary">O código vale por 10 minutos e só pode ser usado uma vez.</p>
      <Button variant="outline" fullWidth onClick={() => router.replace(state.to as never)}>
        Continuar no navegador
      </Button>
    </Main>
  );
}
