import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { Placeholder } from "@/components/layout/placeholder";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Adicionar site" };

export default function Page() {
  return (
    <>
      <AppHeader title="Adicionar site" variant="detail" />
      <Main>
        <Placeholder increment={5} what="O teste de novos sites" />
      </Main>
    </>
  );
}
