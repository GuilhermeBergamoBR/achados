import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { Placeholder } from "@/components/layout/placeholder";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Casa e dispositivos" };

export default function Page() {
  return (
    <>
      <AppHeader title="Casa e dispositivos" variant="detail" />
      <Main>
        <Placeholder increment={5} what="A gestão da casa e dos aparelhos" />
      </Main>
    </>
  );
}
