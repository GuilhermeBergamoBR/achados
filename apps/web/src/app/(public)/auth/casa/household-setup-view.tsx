"use client";

import { useQueryClient } from "@tanstack/react-query";
import { CircleCheck, Copy, House, UsersRound } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AuthIllustration } from "@/components/domain/auth-layout";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";
import { useToast } from "@/components/patterns/toast";
import { Button } from "@/components/primitives/button";
import { TextField } from "@/components/primitives/text-field";
import { useOnline } from "@/data/online";
import { bootstrapHousehold, hasSession, safeNext } from "@/lib/auth";
import { isStandalone } from "@/lib/platform";
import { dataSource, getSupabase } from "@/lib/supabase/client";
import { useServices } from "@/services/provider";
import { ServiceError } from "@/services/types";

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;
type Step = "loading" | "join" | "invite" | "sent";

/**
 * Primeiro acesso (screens §1C, flows §3): entrar na casa com o código de acesso e, opcionalmente,
 * convidar a outra pessoa. Casa com até dois membros; nunca junta casas automaticamente.
 */
export function HouseholdSetupView() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const online = useOnline();
  const services = useServices();
  const qc = useQueryClient();
  const toast = useToast();
  const [step, setStep] = useState<Step>("loading");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);

  const afterSetup = () => (isStandalone() ? "/configuracao/notificacoes" : "/configuracao/instalar");

  useEffect(() => {
    if (dataSource() !== "supabase") return router.replace("/ajustes/casa");
    void (async () => {
      if (!(await hasSession())) return router.replace(`/entrar?next=${encodeURIComponent(`/auth/casa?next=${next}`)}` as never);
      const sb = getSupabase();
      const { data } = await sb.auth.getSession();
      const { data: me } = await sb.from("profiles").select("id").eq("user_id", data.session!.user.id).maybeSingle();
      if (!me) return setStep("join");
      const s = await services.session.current();
      // já tem a outra pessoa (ou convite pendente): segue o fluxo
      if (s.household.members.length >= 2 || s.household.pendingInvite) return router.replace(next as never);
      setStep("invite");
    })();
  }, [router, next, services]);

  async function join(e: FormEvent) {
    e.preventDefault();
    if (!code.trim() || !name.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await bootstrapHousehold(code, name);
      await qc.invalidateQueries();
      setStep("invite");
    } catch (err) {
      setError(err instanceof ServiceError ? err.message : "Não conseguimos entrar na casa.");
    } finally {
      setBusy(false);
    }
  }

  async function invite(e: FormEvent) {
    e.preventDefault();
    if (!EMAIL.test(email.trim()) || busy) return;
    setBusy(true);
    setError(null);
    try {
      await services.household.invite(email.trim().toLowerCase());
      setStep("sent");
    } catch (err) {
      if (err instanceof ServiceError && err.code === "EMAIL_FAILED") {
        setLink(await services.household.inviteLink());
        setStep("sent");
        setError(err.message);
      } else setError(err instanceof ServiceError ? err.message : "Não conseguimos enviar o convite.");
    } finally {
      setBusy(false);
      void qc.invalidateQueries({ queryKey: ["session"] });
    }
  }

  async function copyLink() {
    const l = link ?? (await services.household.inviteLink());
    if (!l) return;
    if (navigator.share) await navigator.share({ title: "Convite para o Achados", url: l }).catch(() => undefined);
    else {
      await navigator.clipboard.writeText(l);
      toast({ message: "Link copiado.", variant: "success" });
    }
  }

  if (step === "loading") return <Main aria-busy="true"><span className="sr-only">Carregando…</span></Main>;

  if (step === "join") {
    return (
      <>
        <AppHeader title="Sua casa" variant="detail" backHref="/entrar" />
        <Main>
          <AuthIllustration>
            <House aria-hidden size={56} strokeWidth={1.5} />
          </AuthIllustration>
          <div className="flex flex-col gap-2 text-center">
            <h1 className="text-h1">Primeiro acesso</h1>
            <p className="text-body text-text-secondary">Digite o código de acesso da casa. Recebeu um convite? Abra o link do convite no seu e-mail.</p>
          </div>
          <form onSubmit={join} className="flex flex-col gap-4" noValidate>
            <TextField label="Seu nome" autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
            <TextField
              label="Código de acesso"
              autoCapitalize="characters"
              spellCheck={false}
              autoComplete="off"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              error={error}
              helperText="O código foi combinado na configuração do Achados."
            />
            <Button type="submit" fullWidth disabled={!code.trim() || !name.trim() || !online} loading={busy} loadingLabel="Entrando...">
              Entrar na casa
            </Button>
          </form>
        </Main>
      </>
    );
  }

  if (step === "sent") {
    return (
      <>
        <AppHeader title="Sua casa" variant="detail" />
        <Main className="text-center">
          <AuthIllustration>
            <CircleCheck aria-hidden size={56} strokeWidth={1.5} />
          </AuthIllustration>
          <div className="flex flex-col gap-2" role="status">
            <h1 className="text-h1">{error ? "Convite criado" : "Convite enviado!"}</h1>
            <p className="text-body text-text-secondary">{error ?? "A outra pessoa poderá entrar na sua casa pelo link recebido."}</p>
          </div>
          <Button variant="outline" fullWidth leadingIcon={Copy} onClick={copyLink}>
            Compartilhar link do convite
          </Button>
          <Button fullWidth onClick={() => router.replace(afterSetup() as never)}>
            Continuar
          </Button>
        </Main>
      </>
    );
  }

  return (
    <>
      <AppHeader title="Sua casa" variant="detail" />
      <Main>
        <div className="mx-auto mt-6 flex size-20 items-center justify-center rounded-full bg-primary-soft text-primary">
          <UsersRound aria-hidden size={48} strokeWidth={1.5} />
        </div>
        <div className="flex flex-col gap-2 text-center">
          <h1 className="text-h1">Melhor quando é a dois</h1>
          <p className="text-body text-text-secondary">Compartilhem achados e monitoramentos, mantendo as preferências de cada um.</p>
        </div>
        <form onSubmit={invite} className="flex flex-col gap-4" noValidate>
          <TextField label="E-mail da outra pessoa" type="email" inputMode="email" autoComplete="off" placeholder="email@exemplo.com" value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
          <Button type="submit" fullWidth disabled={!EMAIL.test(email.trim()) || !online} loading={busy} loadingLabel="Enviando convite...">
            Enviar convite
          </Button>
          <Button variant="ghost" fullWidth onClick={() => router.replace(afterSetup() as never)}>
            Agora não
          </Button>
        </form>
      </Main>
    </>
  );
}
