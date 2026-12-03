import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { Placeholder } from "@/components/layout/placeholder";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Saúde do sistema" };

export default function Page() {
  return (
    <>
      <AppHeader title="Saúde do sistema" variant="detail" />
      <Main>
        <Placeholder increment={5} what="A saúde das fontes" />
      </Main>
    </>
  );
}
