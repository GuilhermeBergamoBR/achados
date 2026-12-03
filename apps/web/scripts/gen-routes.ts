/**
 * Gera as páginas-placeholder do mapa de rotas (design/flows.md §1) que ainda não existem.
 * Uso único/idempotente: nunca sobrescreve uma página já implementada.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const APP = fileURLToPath(new URL("../src/app/", import.meta.url));

type Group = "(public)" | "(setup)" | "(tabs)" | "(stack)" | "(wizard)";
const ROUTES: [Group, string, string, string, number, "root" | "detail" | "wizard"][] = [
  ["(public)", "entrar", "Entrar", "O login por link mágico", 7, "detail"],
  ["(public)", "auth/confirmar", "Confirmando acesso", "A confirmação do link de acesso", 7, "detail"],
  ["(public)", "convite/[token]", "Convite", "O aceite de convite", 7, "detail"],
  ["(setup)", "configuracao/instalar", "Instalar o Achados", "O guia de instalação", 7, "detail"],
  ["(setup)", "configuracao/notificacoes", "Notificações", "A ativação de notificações", 7, "detail"],
  ["(setup)", "onboarding", "Vamos começar", "O onboarding", 4, "detail"],
  ["(tabs)", "achados", "Achados", "O feed de achados", 3, "root"],
  ["(tabs)", "monitores", "Monitoramentos", "A lista de monitoramentos", 4, "root"],
  ["(tabs)", "lojas", "Lojas e sites", "O catálogo de lojas", 5, "root"],
  ["(stack)", "achados/[id]", "Detalhe do achado", "O detalhe do achado", 3, "detail"],
  ["(stack)", "resumos/[id]", "Seu resumo", "O resumo agrupado", 5, "detail"],
  ["(stack)", "lojas/[id]", "Detalhes da fonte", "O detalhe da fonte", 5, "detail"],
  ["(stack)", "lojas/adicionar", "Adicionar site", "O teste de novos sites", 5, "detail"],
  ["(stack)", "ajustes/categorias", "Categorias", "A árvore de categorias", 5, "detail"],
  ["(stack)", "ajustes/notificacoes", "Notificações", "As preferências de notificação", 5, "detail"],
  ["(stack)", "ajustes/notificacoes/historico", "Histórico de notificações", "O histórico de notificações", 5, "detail"],
  ["(stack)", "ajustes/casa", "Casa e dispositivos", "A gestão da casa e dos aparelhos", 5, "detail"],
  ["(stack)", "ajustes/saude", "Saúde do sistema", "A saúde das fontes", 5, "detail"],
  ["(stack)", "ajustes/instalacao", "Instalar o Achados", "O guia de instalação", 7, "detail"],
  ["(wizard)", "monitores/novo", "Novo monitoramento", "O assistente de criação", 4, "wizard"],
  ["(wizard)", "monitores/[id]/editar", "Editar monitoramento", "A edição de monitoramentos", 4, "wizard"],
];

for (const [group, path, title, what, inc, variant] of ROUTES) {
  const file = join(APP, group, path, "page.tsx");
  if (existsSync(file)) continue;
  mkdirSync(dirname(file), { recursive: true });
  const isRoot = variant === "root";
  writeFileSync(
    file,
    `import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { Placeholder } from "@/components/layout/placeholder";
import { AppHeader } from "@/components/patterns/app-header";

export const metadata: Metadata = { title: ${JSON.stringify(title)} };

export default function Page() {
  return (
    <>
      <AppHeader title=${JSON.stringify(title)} variant=${JSON.stringify(variant)}${isRoot ? "" : variant === "wizard" ? ' backKind="close" backHref="/monitores"' : ""} />
      <Main>
        <Placeholder increment={${inc}} what=${JSON.stringify(what)} />
      </Main>
    </>
  );
}
`,
  );
  console.log("criado", group, path);
}
