import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { Placeholder } from "@/components/layout/placeholder";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Histórico de notificações" };

export default function Page() {
  return (
    <>
      <AppHeader title="Histórico de notificações" variant="detail" />
      <Main>
        <Placeholder increment={5} what="O histórico de notificações" />
      </Main>
    </>
  );
}
