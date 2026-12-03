import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { Placeholder } from "@/components/layout/placeholder";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Detalhes da fonte" };

export default function Page() {
  return (
    <>
      <AppHeader title="Detalhes da fonte" variant="detail" />
      <Main>
        <Placeholder increment={5} what="O detalhe da fonte" />
      </Main>
    </>
  );
}
