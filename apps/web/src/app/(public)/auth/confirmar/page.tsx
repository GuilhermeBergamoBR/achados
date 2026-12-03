import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { Placeholder } from "@/components/layout/placeholder";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Confirmando acesso" };

export default function Page() {
  return (
    <>
      <AppHeader title="Confirmando acesso" variant="detail" />
      <Main>
        <Placeholder increment={7} what="A confirmação do link de acesso" />
      </Main>
    </>
  );
}
