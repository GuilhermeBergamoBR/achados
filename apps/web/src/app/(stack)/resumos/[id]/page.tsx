import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { Placeholder } from "@/components/layout/placeholder";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Seu resumo" };

export default function Page() {
  return (
    <>
      <AppHeader title="Seu resumo" variant="detail" />
      <Main>
        <Placeholder increment={5} what="O resumo agrupado" />
      </Main>
    </>
  );
}
