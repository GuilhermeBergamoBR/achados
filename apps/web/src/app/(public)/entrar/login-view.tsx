"use client";

import { KeyRound, Mail, MailCheck } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

const NO_PARAMS = new URLSearchParams();
import { useEffect, useState, type FormEvent } from "react";
import { AuthBrand, AuthIllustration } from "@/components/domain/auth-layout";
import { Main } from "@/components/layout/app-shell";
import { Button, buttonVariants } from "@/components/primitives/button";
import { TextField } from "@/components/primitives/text-field";
import { useOnline } from "@/data/online";
import { hasSession, redeemTransferCode, safeNext, sendLoginLink } from "@/lib/auth";
import { isStandalone } from "@/lib/platform";
import { dataSource } from "@/lib/supabase/client";
import { OfflineError, ServiceError } from "@/services/types";

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;
const COOLDOWN_S = 60;

/** Login sem senha (screens §1A/1B) + código para o app instalado (sessão do navegador ≠ app no iPhone). */
/** Lê a URL (precisa de Suspense). */
export function LoginFromUrl() {
  return <LoginView params={useSearchParams()} />;
}

/** Sem parâmetros: é o que o servidor pré-renderiza (a tela aparece antes do JavaScript). */
export function LoginShell() {
  return <LoginView params={NO_PARAMS} />;
}

function LoginView({ params }: { params: URLSearchParams | ReturnType<typeof useSearchParams> }) {
  const router = useRouter();
  const next = safeNext(params.get("next"));
  const online = useOnline();
  const real = dataSource() === "supabase";
  const [email, setEmail] = useState("");
  const [phase, setPhase] = useState<"form" | "sent" | "code">(params.get("codigo") ? "code" : "form");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [code, setCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [standalone, setStandalone] = useState(false);

  useEffect(() => {
    setStandalone(isStandalone());
    if (real) void hasSession().then((s) => s && router.replace(next as never));
  }, [real, router, next]);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const valid = EMAIL.test(email.trim());
  async function send(e?: FormEvent) {
    e?.preventDefault();
    if (!valid || sending) return;
    if (!online) return setError("Você precisa de internet para receber seu link.");
    setSending(true);
    setError(null);
    try {
      await sendLoginLink(email, next);
      setPhase("sent");
      setCooldown(COOLDOWN_S);
    } catch (err) {
      setError(err instanceof OfflineError ? "Você precisa de internet para receber seu link." : err instanceof ServiceError && err.code === "RATE_LIMITED" ? err.message : "Não conseguimos enviar o link. Tente novamente.");
    } finally {
      setSending(false);
    }
  }
  async function redeem(e: FormEvent) {
    e.preventDefault();
    if (code.replace(/[^A-Za-z0-9]/g, "").length !== 8 || redeeming) return;
    setRedeeming(true);
    setError(null);
    try {
      await redeemTransferCode(code);
      router.replace(next as never);
    } catch (err) {
      setError(err instanceof OfflineError ? "Você precisa de internet para entrar." : "Código inválido ou expirado. Gere um novo no navegador.");
    } finally {
      setRedeeming(false);
    }
  }

  if (!real) {
    return (
      <Main className="items-center text-center">
        <AuthBrand />
        <h1 className="text-h1">Prévia de demonstração</h1>
        <p className="text-body text-text-secondary">Esta versão usa dados ilustrativos e não tem login. No app de verdade, o acesso é por link enviado ao seu e-mail.</p>
        <Link href="/achados" className={buttonVariants({ fullWidth: true })}>
          Ver os achados de exemplo
        </Link>
      </Main>
    );
  }

  if (phase === "sent") {
    return (
      <Main className="text-center">
        <AuthIllustration>
          <MailCheck aria-hidden size={64} strokeWidth={1.5} className="size-16" />
        </AuthIllustration>
        <div className="flex flex-col gap-2" role="status">
          <h1 className="text-h1">Confira seu e-mail</h1>
          <p className="text-body text-text-secondary">Enviamos um link de acesso para:</p>
          <p className="text-body-strong break-all">{email.trim().toLowerCase()}</p>
          <p className="text-body text-text-secondary">Abra o link para entrar no Achados.</p>
        </div>
        {standalone && (
          <p className="rounded-lg bg-surface-muted p-3 text-caption text-text-secondary">
            Usando o app instalado? O link abre no navegador, e lá aparece um código para você digitar aqui.
          </p>
        )}
        {error && <p className="text-caption text-danger" role="alert">{error}</p>}
        <div className="flex flex-col gap-3">
          <Button variant="outline" fullWidth disabled={cooldown > 0 || sending} loading={sending} loadingLabel="Enviando link..." onClick={() => send()}>
            {cooldown > 0 ? `Reenviar em ${cooldown}s` : "Reenviar link"}
          </Button>
          <Button variant="ghost" fullWidth leadingIcon={KeyRound} onClick={() => (setPhase("code"), setError(null))}>
            Tenho um código
          </Button>
          <Button variant="ghost" fullWidth onClick={() => (setPhase("form"), setError(null))}>
            Usar outro e-mail
          </Button>
        </div>
      </Main>
    );
  }

  if (phase === "code") {
    return (
      <Main>
        <AuthIllustration>
          <KeyRound aria-hidden size={56} strokeWidth={1.5} />
        </AuthIllustration>
        <div className="flex flex-col gap-2 text-center">
          <h1 className="text-h1">Digite o código</h1>
          <p className="text-body text-text-secondary">Depois de abrir o link no navegador, aparece um código de 8 caracteres. Ele vale por 10 minutos.</p>
          <p className="text-caption text-text-secondary">Perdeu o código? No navegador em que você entrou, abra Ajustes › Instalar aplicativo e toque em “Mostrar código”. Ou peça um novo link por e-mail: ele mostra um código novo.</p>
        </div>
        <form onSubmit={redeem} className="flex flex-col gap-4" noValidate>
          <TextField
            label="Código de acesso"
            placeholder="ABCD-EFGH"
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            error={error}
            maxLength={9}
          />
          <Button type="submit" fullWidth disabled={code.replace(/[^A-Za-z0-9]/g, "").length !== 8 || !online} loading={redeeming} loadingLabel="Entrando...">
            Entrar com o código
          </Button>
          <Button variant="ghost" fullWidth onClick={() => (setPhase("form"), setError(null))}>
            Voltar
          </Button>
        </form>
      </Main>
    );
  }

  return (
    <Main>
      <AuthBrand />
      {params.get("expirou") && (
        <div role="status" className="rounded-lg bg-warning-soft p-3 text-caption">
          <p className="text-body-strong">Sua sessão expirou.</p>
          <p>Entre novamente para continuar.</p>
        </div>
      )}
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-h1">Boas oportunidades começam aqui.</h1>
        <p className="text-body text-text-secondary">Encontre o que vale a pena, sem precisar procurar o tempo todo.</p>
      </div>
      <form onSubmit={send} className="flex flex-col gap-4" noValidate>
        <TextField
          label="Seu e-mail"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="voce@email.com"
          leadingIcon={Mail}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={error}
          helperText="Enviaremos um link seguro para você entrar. Não precisa criar senha."
        />
        <Button type="submit" fullWidth disabled={!valid || !online} loading={sending} loadingLabel="Enviando link...">
          Receber link de acesso
        </Button>
        {!online && <p className="text-caption text-text-secondary">Você precisa de internet para receber seu link.</p>}
        <Button variant="ghost" fullWidth leadingIcon={KeyRound} onClick={() => (setPhase("code"), setError(null))}>
          Tenho um código
        </Button>
      </form>
      <footer className="mt-auto flex justify-center gap-6 pt-6 text-caption">
        <Link href="/privacidade" className="min-h-11 content-center underline underline-offset-2">
          Privacidade
        </Link>
      </footer>
    </Main>
  );
}
