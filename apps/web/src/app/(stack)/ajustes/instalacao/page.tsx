import type { Metadata } from "next";
import { InstallGuide } from "@/components/domain/install-guide";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Instalar o Achados" };

export default function InstallPage() {
  return (
    <>
      <AppHeader title="Instalar o Achados" variant="detail" backHref="/ajustes" />
      <Main>
        <InstallGuide exitHref="/ajustes" />
      </Main>
    </>
  );
}
