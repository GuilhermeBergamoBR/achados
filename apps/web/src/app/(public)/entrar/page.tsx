import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { Placeholder } from "@/components/layout/placeholder";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Entrar" };

export default function Page() {
  return (
    <>
      <AppHeader title="Entrar" variant="detail" />
      <Main>
        <Placeholder increment={7} what="O login por link mágico" />
      </Main>
    </>
  );
}
