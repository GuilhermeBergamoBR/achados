import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: "Privacidade" };

/** Texto provisório (a revisar pelo casal): descreve o que o app guarda de fato. */
export default function PrivacyPage() {
  return (
    <>
      <AppHeader title="Privacidade" variant="detail" backHref="/ajustes" />
      <Main className="gap-4 text-body">
        <p>O Achados é de uso pessoal da casa. Guardamos apenas o necessário para procurar ofertas e avisar vocês:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>e-mail de acesso e nome de cada pessoa da casa;</li>
          <li>monitoramentos, critérios e preferências de notificação;</li>
          <li>a inscrição de notificação de cada aparelho (sem localização);</li>
          <li>ofertas públicas encontradas nas lojas e o histórico de preços delas.</li>
        </ul>
        <p>Não guardamos senhas, dados de pagamento nem histórico de compras. Nada é vendido ou compartilhado com terceiros.</p>
      </Main>
    </>
  );
}
