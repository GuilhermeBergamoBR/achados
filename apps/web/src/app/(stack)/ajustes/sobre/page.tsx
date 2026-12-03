import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Sobre o Achados" };

export default function AboutPage() {
  return (
    <>
      <AppHeader title="Sobre o Achados" variant="detail" backHref="/ajustes" />
      <Main className="gap-4 text-body">
        <p className="text-h2">O que vale a pena, encontra você.</p>
        <p>O Achados acompanha as lojas e sites que vocês escolhem e avisa só quando aparece algo que realmente vale a pena, comparando com o histórico de preços em vez de confiar no desconto anunciado.</p>
        <p className="text-caption text-text-secondary">Versão {process.env.NEXT_PUBLIC_BUILD_ID ?? "dev"}</p>
      </Main>
    </>
  );
}
