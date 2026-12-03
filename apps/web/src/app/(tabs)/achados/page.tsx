import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { Placeholder } from "@/components/layout/placeholder";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: { absolute: "Achados" } };

export default function Page() {
  return (
    <>
      <AppHeader title="Achados" variant="root" />
      <Main>
        <Placeholder increment={3} what="O feed de achados" />
      </Main>
    </>
  );
}
