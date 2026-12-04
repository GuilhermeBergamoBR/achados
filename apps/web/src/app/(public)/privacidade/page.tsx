import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { PrivacyText } from "@/components/domain/privacy-text";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Privacidade" };

/** Versão pública (link do rodapé do login). */
export default function PublicPrivacyPage() {
  return (
    <>
      <AppHeader title="Privacidade" variant="detail" backHref="/entrar" />
      <Main className="gap-4 text-body">
        <PrivacyText />
      </Main>
    </>
  );
}
