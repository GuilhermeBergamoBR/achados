"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { PushResync, RealtimeSync } from "@/data/realtime";
import { hasSession } from "@/lib/auth";
import { dataSource, getSupabase } from "@/lib/supabase/client";

/**
 * Telas autenticadas (flows §3): sem sessão → /entrar preservando o destino.
 * Na demonstração (dados mock) não há login: o conteúdo aparece direto.
 * A falta de casa (primeiro acesso) é tratada pelas consultas (NoHouseholdError → /auth/casa).
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const real = dataSource() === "supabase";
  const [ok, setOk] = useState(!real);
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (!real) return;
    let alive = true;
    const toLogin = () => router.replace(`/entrar?next=${encodeURIComponent(location.pathname + location.search)}` as never);
    void hasSession().then((s) => {
      if (!alive) return;
      if (s) setOk(true);
      else toLogin();
    });
    const { data } = getSupabase().auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") toLogin();
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [real, router, path]);

  if (!ok) return <div aria-busy="true" aria-live="polite" className="sr-only">Carregando…</div>;
  return (
    <>
      {real && <RealtimeSync />}
      {real && <PushResync />}
      {children}
    </>
  );
}
