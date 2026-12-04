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
        <p>Não guardamos senhas, dados de pagamento nem histórico de compras. Nada é vendido.</p>
        <h2 className="text-h3">Quem processa os dados</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Supabase: banco de dados e login;</li>
          <li>Vercel: hospedagem do app;</li>
          <li>GitHub Actions: o robô que consulta as lojas;</li>
          <li>Anthropic (Claude): só o texto que você escreve em “Descreva com suas palavras” e os encartes públicos das lojas.</li>
        </ul>
        <h2 className="text-h3">Tela de bloqueio</h2>
        <p>
          Em Ajustes › Notificações, você escolhe se os avisos mostram detalhes na tela de bloqueio. Desligado, o aviso diz só “Você tem um novo achado”.
        </p>
        <h2 className="text-h3">Ao sair da conta</h2>
        <p>Os dados da casa guardados neste aparelho são apagados, e ele deixa de receber avisos.</p>
      </Main>
    </>
  );
}
