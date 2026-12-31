"use client";

import { KeyRound, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/primitives/button";
import { Spinner } from "@/components/primitives/spinner";
import { createTransferCode, hasSession } from "@/lib/auth";
import { isStandalone } from "@/lib/platform";
import { dataSource } from "@/lib/supabase/client";
import { ServiceError } from "@/services/types";

const VALID_S = 10 * 60;

/**
 * Código para entrar no app instalado (iPhone: Safari e Tela de Início não compartilham sessão).
 * Pode ser gerado quantas vezes for preciso enquanto o navegador estiver logado; cada novo código invalida o anterior.
 * Só aparece no navegador com sessão real (no app instalado não faz sentido).
 */
export function TransferCodeCard({ autoStart = false, title = "Entrar no app instalado" }: { autoStart?: boolean; title?: string }) {
  const [visible, setVisible] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [left, setLeft] = useState(0);

  const generate = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      setCode(await createTransferCode());
      setLeft(VALID_S);
    } catch (e) {
      setError(e instanceof ServiceError ? e.message : "Não conseguimos gerar o código.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (dataSource() !== "supabase" || isStandalone()) return;
    void hasSession().then((s) => {
      if (!s) return;
      setVisible(true);
      if (autoStart) void generate();
    });
  }, [autoStart, generate]);

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  if (!visible) return null;
  const expired = code !== null && left <= 0;
  const mmss = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;

  return (
    <section aria-labelledby="transfer-code-title" className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 text-center">
      <h2 id="transfer-code-title" className="flex items-center justify-center gap-2 text-body-strong">
        <KeyRound aria-hidden size={18} />
        {title}
      </h2>
      <p className="text-caption text-text-secondary">Abra o Achados pela Tela de Início, toque em “Tenho um código” e digite o código abaixo.</p>
      {code && !expired && (
        <>
          <p className="text-display tracking-[0.2em]" aria-live="polite" aria-label={`Código ${code.split("").join(" ")}`}>
            {code}
          </p>
          <p className="text-caption text-text-secondary">Vale por mais {mmss} e só pode ser usado uma vez.</p>
        </>
      )}
      {!code && busy && <Spinner className="mx-auto size-6" />}
      {expired && <p className="text-caption text-text-secondary" role="status">O código expirou. Gere outro quando for digitar.</p>}
      {error && <p role="alert" className="text-caption text-danger">{error}</p>}
      <Button variant={code && !expired ? "ghost" : "outline"} fullWidth leadingIcon={code ? RefreshCw : KeyRound} loading={busy} loadingLabel="Gerando código..." onClick={generate}>
        {code ? "Gerar outro código" : "Mostrar código"}
      </Button>
    </section>
  );
}
