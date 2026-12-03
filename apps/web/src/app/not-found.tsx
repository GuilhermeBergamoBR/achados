import Link from "next/link";
import { SearchX } from "lucide-react";
import { AppShell, Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";
import { EmptyState } from "@/components/patterns/states";
import { buttonVariants } from "@/components/primitives/button";

export default function NotFound() {
  return (
    <AppShell variant="stack">
      <AppHeader title="Página não encontrada" variant="detail" backHref="/achados" />
      <Main>
        <EmptyState
          icon={SearchX}
          title="Esta página não está mais disponível."
          action={
            <Link href="/achados" className={buttonVariants({ className: "mt-2" })}>
              Voltar aos achados
            </Link>
          }
        />
      </Main>
    </AppShell>
  );
}
