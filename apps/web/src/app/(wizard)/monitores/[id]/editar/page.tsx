import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { Placeholder } from "@/components/layout/placeholder";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Editar monitoramento" };

export default function Page() {
  return (
    <>
      <AppHeader title="Editar monitoramento" variant="wizard" backKind="close" backHref="/monitores" />
      <Main>
        <Placeholder increment={4} what="A edição de monitoramentos" />
      </Main>
    </>
  );
}
