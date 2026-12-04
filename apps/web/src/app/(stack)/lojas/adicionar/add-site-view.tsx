"use client";

import { CircleAlert, ClipboardPaste, FlaskConical, Globe, Search, WifiOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SourcePreview, SourceTestProgress } from "@/components/domain/stores";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";
import { EmptyState } from "@/components/patterns/states";
import { StickyActionBar, StickyActionBarSpacer } from "@/components/patterns/sticky-action-bar";
import { useToast } from "@/components/patterns/toast";
import { Button, buttonVariants } from "@/components/primitives/button";
import { IconButton } from "@/components/primitives/icon-button";
import { StatusBadge } from "@/components/primitives/status-badge";
import { TextField } from "@/components/primitives/text-field";
import { useSiteTest, useStoreMutations } from "@/data/hooks";
import { useOnline } from "@/data/online";
import { checkSiteUrl } from "@/domain/urls";

/**
 * Adicionar site (screens §9C–9F · flows §8): endereço → teste em etapas reais → prévia ou falha.
 * A validação aqui é só para resposta rápida; a autoritativa (DNS, IP privado, redirecionamentos) é no servidor.
 */
export function AddSiteView() {
  const router = useRouter();
  const toast = useToast();
  const online = useOnline();
  const { startTest, save } = useStoreMutations();
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [testId, setTestId] = useState<string | null>(null);
  const test = useSiteTest(testId);
  const inputRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const canPaste = typeof navigator !== "undefined" && !!navigator.clipboard?.readText;

  const phase = !testId ? "url" : test.error ? "error" : !test.data || !["complete", "failed"].includes(test.data.stage) ? "testing" : test.data.stage === "complete" ? "preview" : "failure";

  // muda de fase → leva o foco ao título da nova fase (leitores de tela e teclado)
  useEffect(() => {
    if (phase !== "url") headingRef.current?.focus();
  }, [phase]);

  const submit = () => {
    const c = checkSiteUrl(url);
    if (!c.ok) {
      setError(c.reason);
      inputRef.current?.focus();
      return;
    }
    setError(null);
    startTest.mutate(c.normalized, {
      onSuccess: (t) => setTestId(t.id),
      onError: (e) => setError(e.message || "Não conseguimos iniciar o teste."),
    });
  };
  const reset = () => {
    setTestId(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  };
  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t) setUrl(t.trim());
    } catch {
      toast({ message: "Não conseguimos acessar a área de transferência.", variant: "warning" });
    }
  };

  if (!online && phase === "url")
    return (
      <>
        <AppHeader title="Adicionar site" variant="detail" backHref="/lojas" />
        <Main>
          <EmptyState icon={WifiOff} title="Sem conexão por enquanto." description="Conecte-se à internet para testar um novo site." />
        </Main>
      </>
    );

  return (
    <>
      <AppHeader title="Adicionar site" variant="detail" backHref="/lojas" />
      <Main className="gap-5">
        {phase === "url" && (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="flex flex-col gap-5"
          >
            <div className="flex flex-col gap-1">
              <h2 className="text-h2">Vamos testar um novo site</h2>
              <p className="text-body text-text-secondary">Cole o endereço de uma loja ou página de ofertas que você quer acompanhar.</p>
            </div>
            <TextField
              ref={inputRef}
              label="Endereço do site"
              type="url"
              inputMode="url"
              autoComplete="url"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="https://www.exemplo.com.br/ofertas"
              leadingIcon={Globe}
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (error) setError(null);
              }}
              error={error}
              helperText="De preferência, use uma página que mostre produtos ou preços."
              trailingAction={canPaste ? <IconButton icon={ClipboardPaste} accessibleLabel="Colar" onClick={paste} /> : undefined}
            />
            <p className="text-caption text-text-secondary">
              Só testamos páginas públicas. Não entramos em contas nem contornamos bloqueios dos sites.
            </p>
            <StickyActionBarSpacer />
            <StickyActionBar>
              <Button type="submit" loading={startTest.isPending} loadingLabel="Iniciando teste">
                Testar site
              </Button>
            </StickyActionBar>
          </form>
        )}

        {phase === "testing" && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col items-center gap-3 pt-4 text-center">
              <span className="flex size-20 items-center justify-center rounded-full bg-primary-soft text-primary">
                <Search aria-hidden size={40} strokeWidth={1.5} />
              </span>
              <h2 ref={headingRef} tabIndex={-1} className="text-h2 outline-none">
                Conhecendo este site...
              </h2>
              <p className="text-caption text-text-secondary break-all">{test.data?.url}</p>
            </div>
            <SourceTestProgress stage={test.data?.stage ?? "validating_url"} />
            <StickyActionBarSpacer />
            <StickyActionBar>
              <Button variant="outline" onClick={reset}>
                Cancelar
              </Button>
            </StickyActionBar>
          </div>
        )}

        {phase === "preview" && test.data && (
          <div className="flex flex-col gap-5">
            <h2 ref={headingRef} tabIndex={-1} className="sr-only outline-none">
              Teste concluído
            </h2>
            <SourcePreview test={test.data} />
            <div className="flex flex-col items-start gap-2 rounded-md bg-persona-partner-soft p-4">
              <StatusBadge label="Experimental" variant="experimental" icon={FlaskConical} className="bg-surface" />
              <p className="text-body">O teste funcionou, mas ainda não sabemos se este site poderá ser monitorado regularmente.</p>
            </div>
            <StickyActionBarSpacer withCaption />
            <StickyActionBar
              caption={
                <button type="button" onClick={reset} className="min-h-11 underline underline-offset-4">
                  Testar outro endereço
                </button>
              }
            >
              <Button
                loading={save.isPending}
                loadingLabel="Salvando"
                onClick={() =>
                  save.mutate(test.data!.id, {
                    onSuccess: (s) => {
                      toast({ message: "Site salvo como experimental.", variant: "success" });
                      router.replace(`/lojas/${s.id}` as never);
                    },
                    onError: (e) => toast({ message: e.message || "Não conseguimos salvar o site.", variant: "error" }),
                  })
                }
              >
                Salvar site
              </Button>
            </StickyActionBar>
          </div>
        )}

        {(phase === "failure" || phase === "error") && (
          <div className="flex flex-col items-center gap-3 pt-4 text-center">
            <span className="flex size-20 items-center justify-center rounded-full bg-danger-soft text-danger">
              <CircleAlert aria-hidden size={40} strokeWidth={1.5} />
            </span>
            <h2 ref={headingRef} tabIndex={-1} className="text-h2 outline-none">
              Não conseguimos ler as ofertas
            </h2>
            <p className="text-body">{phase === "failure" ? test.data?.failureReason : "O teste foi interrompido."}</p>
            <p className="max-w-80 text-body text-text-secondary">Tente o endereço de uma categoria ou de uma página de produtos.</p>
            <div className="mt-2 flex w-full flex-col gap-2">
              <Button onClick={reset}>Tentar outro endereço</Button>
              <Link href="/lojas" className={buttonVariants({ variant: "outline", fullWidth: true })}>
                Voltar às lojas
              </Link>
            </div>
          </div>
        )}
      </Main>
    </>
  );
}
