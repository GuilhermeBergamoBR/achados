import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { Placeholder } from "@/components/layout/placeholder";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Detalhe do achado" };

export default function Page() {
  return (
    <>
      <AppHeader title="Detalhe do achado" variant="detail" />
      <Main>
        <Placeholder increment={3} what="O detalhe do achado" />
      </Main>
    </>
  );
}
