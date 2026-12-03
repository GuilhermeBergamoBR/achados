"use client";

import { WifiOff, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useOnline } from "@/data/online";
import { NotFoundError, OfflineError } from "@/services/types";
import { EmptyState, ErrorState, OfflineBanner } from "./states";

export interface QueryLike<T> {
  data: T | undefined;
  error: Error | null;
  isPending: boolean;
  dataUpdatedAt: number;
  refetch: () => unknown;
}

/**
 * Precedência de estados (screens §0):
 *   offline sem cache → carregando sem cache → erro sem cache → vazio → conteúdo.
 * Com cache: mantém o conteúdo e mostra o banner (offline) com a hora da última atualização; nunca spinner de tela cheia.
 */
export function QueryView<T>({
  query,
  skeleton,
  isEmpty,
  empty,
  errorTitle,
  notFound,
  children,
}: {
  query: QueryLike<T>;
  skeleton: ReactNode;
  isEmpty?: (d: T) => boolean;
  empty?: { icon: LucideIcon; title: string; description?: string; action?: ReactNode };
  errorTitle?: string;
  /** conteúdo quando o item não existe (ex.: deep link antigo) */
  notFound?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  const online = useOnline();
  const { data, error, isPending } = query;
  const offline = !online || error instanceof OfflineError;
  const hasCache = data !== undefined;

  if (!hasCache) {
    if (offline) return <EmptyState icon={WifiOff} title="Sem conexão por enquanto." description="Conecte-se à internet para carregar esta página." />;
    if (error instanceof NotFoundError && notFound) return <>{notFound}</>;
    if (error) return <ErrorState title={errorTitle} onRetry={() => query.refetch()} technicalCode={(error as { code?: string }).code} />;
    if (isPending) return <>{skeleton}</>;
  }
  const d = data as T;
  return (
    <>
      {offline && hasCache && <OfflineBanner hasCachedData lastSyncedAt={query.dataUpdatedAt ? new Date(query.dataUpdatedAt) : null} onRetry={() => query.refetch()} />}
      {empty && isEmpty?.(d) ? <EmptyState icon={empty.icon} title={empty.title} description={empty.description} action={empty.action} /> : children(d)}
    </>
  );
}
