import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { Placeholder } from "@/components/layout/placeholder";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Vamos começar" };

export default function Page() {
  return (
    <>
      <AppHeader title="Vamos começar" variant="detail" />
      <Main>
        <Placeholder increment={4} what="O onboarding" />
      </Main>
    </>
  );
}
