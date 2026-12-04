import { WifiOff } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sem conexão" };

/** Fallback do service worker para páginas que ainda não estão no cache. */
export default function OfflinePage() {
  return (
    <main id="conteudo" className="mx-auto flex min-h-dvh max-w-(--app-content-max-width) flex-col items-center justify-center gap-3 px-4 text-center">
      <WifiOff aria-hidden size={48} strokeWidth={1.5} className="text-text-secondary" />
      <h1 className="text-h1">Sem conexão por enquanto.</h1>
      <p className="text-body text-text-secondary">Conecte-se à internet para carregar esta página.</p>
      <a href="/achados" className="min-h-11 content-center text-body-strong text-primary underline underline-offset-2">
        Tentar novamente
      </a>
    </main>
  );
}
