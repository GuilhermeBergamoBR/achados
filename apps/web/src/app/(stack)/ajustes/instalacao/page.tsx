import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { Placeholder } from "@/components/layout/placeholder";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Instalar o Achados" };

export default function Page() {
  return (
    <>
      <AppHeader title="Instalar o Achados" variant="detail" />
      <Main>
        <Placeholder increment={7} what="O guia de instalação" />
      </Main>
    </>
  );
}
