import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { Placeholder } from "@/components/layout/placeholder";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Monitoramentos" };

export default function Page() {
  return (
    <>
      <AppHeader title="Monitoramentos" variant="root" />
      <Main>
        <Placeholder increment={4} what="A lista de monitoramentos" />
      </Main>
    </>
  );
}
