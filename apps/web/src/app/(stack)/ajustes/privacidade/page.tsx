import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";
import { PrivacyText } from "@/components/domain/privacy-text";

export const metadata: Metadata = { title: "Privacidade" };

/** Texto provisório (a revisar pelo casal): descreve o que o app guarda de fato. */
export default function PrivacyPage() {
  return (
    <>
      <AppHeader title="Privacidade" variant="detail" backHref="/ajustes" />
      <Main className="gap-4 text-body">
        <PrivacyText />
      </Main>
    </>
  );
}
