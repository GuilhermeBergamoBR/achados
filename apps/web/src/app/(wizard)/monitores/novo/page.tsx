import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { Placeholder } from "@/components/layout/placeholder";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Novo monitoramento" };

export default function Page() {
  return (
    <>
      <AppHeader title="Novo monitoramento" variant="wizard" backKind="close" backHref="/monitores" />
      <Main>
        <Placeholder increment={4} what="O assistente de criação" />
      </Main>
    </>
  );
}
