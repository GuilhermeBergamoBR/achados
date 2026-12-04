"use client";

import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import { MutationCache, onlineManager, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useEffect, useState, type ReactNode } from "react";
import { useSimulation } from "@/services/provider";
import { AuthRequiredError, NoHouseholdError, OfflineError, NotFoundError, ServiceError } from "@/services/types";

/** Sessão expirada (ou sem casa) em qualquer consulta: leva ao login preservando o destino (flows §3). */
function onAuthError(err: unknown) {
  if (typeof window === "undefined") return;
  const next = encodeURIComponent(location.pathname + location.search);
  if (err instanceof AuthRequiredError && !location.pathname.startsWith("/entrar")) location.assign(`/entrar?expirou=1&next=${next}`);
  if (err instanceof NoHouseholdError && !location.pathname.startsWith("/auth/casa")) location.assign(`/auth/casa?next=${next}`);
}

/** Versão do cache persistido: mude quando o formato dos dados mudar (o cache antigo é descartado). */
export const CACHE_BUSTER = "achados-cache-v1";
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

function makeClient() {
  return new QueryClient({
    queryCache: new QueryCache({ onError: onAuthError }),
    mutationCache: new MutationCache({ onError: onAuthError }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // mantém o último dado bom por 7 dias (offline mostra o cache com timestamp)
        gcTime: 7 * 24 * 3600_000,
        retry: (count, err) =>
          !(err instanceof NotFoundError || err instanceof OfflineError || err instanceof AuthRequiredError || err instanceof NoHouseholdError || (err instanceof ServiceError && err.code === "VALIDATION")) && count < 2,
        refetchOnWindowFocus: true,
        networkMode: "offlineFirst",
      },
      mutations: { networkMode: "online", retry: 0 },
    },
  });
}

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(makeClient);
  const [persister] = useState(() =>
    typeof window === "undefined"
      ? undefined
      : createSyncStoragePersister({
          storage: window.localStorage,
          key: "achados-query-cache",
          throttleTime: 1000,
          // JSON perde o tipo Date: revive datas ISO ao ler o cache (offline)
          deserialize: (raw) => JSON.parse(raw, (_k, v) => (typeof v === "string" && ISO_DATE.test(v) ? new Date(v) : v)),
        }),
  );
  const sim = useSimulation();

  // a simulação "offline" também derruba o onlineManager, para a UI se comportar como sem rede
  useEffect(() => {
    if (sim === "offline") onlineManager.setOnline(false);
    else onlineManager.setOnline(typeof navigator === "undefined" ? true : navigator.onLine);
  }, [sim]);

  // no servidor (prerender) não há localStorage: provider simples, sem persistência
  if (!persister) return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return (
    <PersistQueryClientProvider
      client={client}
      // cache restaurado aparece na hora, mas é revalidado em seguida (o que foi salvo no servidor vence)
      onSuccess={() => client.invalidateQueries()}
      persistOptions={{
        persister,
        buster: CACHE_BUSTER,
        maxAge: 7 * 24 * 3600_000,
        // só consultas de leitura bem-sucedidas vão para o cache local; nada de dados de sessão sensíveis
        dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === "success" && q.queryKey[0] !== "session" },
      }}
    >
      {children}
    </PersistQueryClientProvider>
  );
}
