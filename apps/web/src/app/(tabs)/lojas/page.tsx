import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { Placeholder } from "@/components/layout/placeholder";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Lojas e sites" };

export default function Page() {
  return (
    <>
      <AppHeader title="Lojas e sites" variant="root" />
      <Main>
        <Placeholder increment={5} what="O catálogo de lojas" />
      </Main>
    </>
  );
}
