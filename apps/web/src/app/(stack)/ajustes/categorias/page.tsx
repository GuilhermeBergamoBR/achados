import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { Placeholder } from "@/components/layout/placeholder";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Categorias" };

export default function Page() {
  return (
    <>
      <AppHeader title="Categorias" variant="detail" />
      <Main>
        <Placeholder increment={5} what="A árvore de categorias" />
      </Main>
    </>
  );
}
