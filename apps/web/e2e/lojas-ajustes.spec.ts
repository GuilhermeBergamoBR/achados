import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** Incremento 5: lojas e ajustes (screens §2, §9–15). */

async function ready(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

async function axe(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
}

const toast = (page: Page, text: string) => page.getByText(text, { exact: false }).first();

test.describe("lojas e sites", () => {
  test("catálogo: busca, categoria, níveis de suporte", async ({ page }) => {
    await ready(page, "/lojas");
    const list = page.getByRole("list", { name: "Lojas e sites" });
    await expect(list.getByRole("link", { name: /Promobit/ })).toBeVisible();
    await page.getByRole("searchbox", { name: "Buscar loja ou site" }).fill("havan");
    await expect(list.getByRole("link")).toHaveCount(2);
    await expect(page).toHaveURL(/q=havan/);
    await page.getByRole("searchbox", { name: "Buscar loja ou site" }).fill("lojaquenaoexiste");
    await expect(page.getByText("Não encontramos lojas com esse nome.")).toBeVisible();
    await page.getByRole("searchbox", { name: "Buscar loja ou site" }).fill("");
    await page.getByRole("button", { name: "Viagens" }).click();
    await expect(list.getByRole("link", { name: /Azul/ })).toBeVisible();
    await expect(list.getByRole("link", { name: /Promobit/ })).toBeVisible(); // Promobit também tem viagens
    await expect(list.getByRole("link", { name: /iFood/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Entenda os níveis de suporte" }).click();
    await expect(page.getByRole("dialog").getByText("Fonte em testes, sujeita a falhas.")).toBeVisible();
  });

  test("detalhe: capacidades, monitoramentos e fonte indisponível", async ({ page }) => {
    await ready(page, "/lojas/promobit");
    await expect(page.getByRole("heading", { name: "O que conseguimos verificar" })).toBeVisible();
    await expect(page.getByText(/Preço: verificado/)).toBeAttached();
    await expect(page.getByRole("link", { name: "Panelas para casa" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Remover fonte" })).toHaveCount(0);
    await ready(page, "/lojas/loja-do-centro");
    await expect(page.getByText("Indisponível", { exact: true })).toBeVisible();
    await expect(page.getByText("Por enquanto, nada: esta fonte ainda não é monitorada.")).toBeVisible();
    await ready(page, "/lojas/nao-existe");
    await expect(page.getByText("Esta fonte não está mais disponível.")).toBeVisible();
  });

  test("adicionar site: validação, etapas, prévia, salvar e remover", async ({ page }) => {
    await ready(page, "/lojas/adicionar");
    const field = page.getByLabel("Endereço do site");
    await field.fill("http://localhost:3000/ofertas");
    await page.getByRole("button", { name: "Testar site" }).click();
    await expect(page.getByText("Use o endereço público de uma loja ou site de ofertas.")).toBeVisible();
    await field.fill("https://usuario:senha@loja.com.br");
    await page.getByRole("button", { name: "Testar site" }).click();
    await expect(page.getByText("Não inclua usuário ou senha no endereço.")).toBeVisible();

    await field.fill("www.lojaexemplo.com.br/ofertas");
    await page.getByRole("button", { name: "Testar site" }).click();
    await expect(page.getByRole("heading", { name: "Conhecendo este site..." })).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "Verificando o endereço" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Encontramos estas ofertas" })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("3 ofertas detectadas")).toBeVisible();
    await expect(page.getByText("O teste funcionou, mas ainda não sabemos se este site poderá ser monitorado regularmente.")).toBeVisible();
    await page.getByRole("button", { name: "Salvar site" }).click();
    await expect(page).toHaveURL(/\/lojas\/custom-lojaexemplo\.com\.br/);
    await expect(page.getByText("Experimental", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Remover fonte" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Remover" }).click();
    await expect(page).toHaveURL(/\/lojas$/);
    await expect(toast(page, "Fonte removida.")).toBeVisible();
  });

  test("adicionar site: falha explicada, sem contornar login", async ({ page }) => {
    await ready(page, "/lojas/adicionar");
    await page.getByLabel("Endereço do site").fill("https://www.loja.com.br/minha-conta");
    await page.getByRole("button", { name: "Testar site" }).click();
    await expect(page.getByRole("heading", { name: "Não conseguimos ler as ofertas" })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("Este endereço exige login.")).toBeVisible();
    await page.getByRole("button", { name: "Tentar outro endereço" }).click();
    await expect(page.getByLabel("Endereço do site")).toBeFocused();
  });
});

test.describe("ajustes", () => {
  test("raiz: perfil, seções e sair da conta", async ({ page }) => {
    await ready(page, "/ajustes");
    await expect(page.getByRole("region", { name: "Seu perfil" })).toContainText("Nossa casa · 2 membros");
    for (const l of ["Notificações", "Categorias", "Aparência", "Casa e dispositivos", "Instalar aplicativo", "Histórico de notificações", "Saúde do sistema", "Privacidade", "Sobre o Achados"])
      await expect(page.getByRole("link", { name: l, exact: true })).toBeVisible();
    const dlg = page.getByRole("alertdialog", { name: "Sair da conta?" });
    await expect(async () => {
      await page.getByRole("button", { name: "Sair da conta" }).click();
      await expect(dlg).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await expect(dlg.getByRole("button", { name: "Cancelar" })).toBeFocused();
    await dlg.getByRole("button", { name: "Sair" }).click();
    await expect(page).toHaveURL(/\/entrar$/);
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("achados") && k !== "achados-theme"))).toEqual([]);
  });

  test("categorias: expandir, criar subcategoria e excluir movendo os monitoramentos", async ({ page }) => {
    await ready(page, "/ajustes/categorias");
    const casa = page.getByRole("button", { name: /^Casa/ });
    await expect(casa).toHaveAttribute("aria-expanded", "false");
    await casa.click();
    await expect(casa).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByText("Cozinha", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Adicionar subcategoria" }).click();
    const sheet = page.getByRole("dialog", { name: "Nova subcategoria" });
    await sheet.getByLabel("Nome").fill("Pets");
    await sheet.getByRole("button", { name: "Salvar" }).click();
    await expect(sheet.getByText("Escolha o tipo de busca.")).toBeVisible(); // o tipo nunca é deduzido do nome
    await sheet.getByLabel("Tipo de busca").selectOption("product");
    await sheet.getByRole("radio", { name: "Pets" }).click();
    await sheet.getByRole("button", { name: "Salvar" }).click();
    await expect(toast(page, "Categoria criada.")).toBeVisible();
    await expect(page.getByText("Pets", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Opções de Cozinha" }).click();
    await page.getByRole("button", { name: "Excluir" }).click();
    const dlg = page.getByRole("alertdialog", { name: "Esta categoria tem 1 monitoramento." });
    await dlg.getByLabel("Mover para").selectOption({ label: "Casa › Móveis" });
    await dlg.getByRole("button", { name: "Mover monitoramentos e excluir" }).click();
    await expect(toast(page, "Categoria excluída.")).toBeVisible();
    await expect(page.getByText("Cozinha", { exact: true })).toHaveCount(0);

    // o assistente usa a árvore da casa: "Pets" aparece, "Cozinha" não
    await page.goto("/monitores/novo");
    await page.getByRole("radio", { name: "Casa" }).click();
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page.getByRole("radio", { name: "Pets" })).toBeVisible();
    await expect(page.getByRole("radio", { name: "Cozinha" })).toHaveCount(0);
    await page.getByRole("radio", { name: "Pets" }).click();
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page.getByLabel("Nome do monitoramento")).toBeVisible();
  });

  test("notificações: salvar explícito, prévia com privacidade, sair com alterações", async ({ page }) => {
    await ready(page, "/ajustes/notificacoes");
    const save = page.getByRole("button", { name: "Salvar preferências" });
    await expect(save).toBeDisabled();
    await expect(page.getByText("Das 22h às 8h (atravessa a meia-noite), horário de Brasília.")).toBeVisible();
    await expect(page.getByRole("checkbox", { name: /Permitir achados urgentes/ })).not.toBeChecked();
    await expect(page.getByLabel("Limite de avisos por dia")).toHaveValue("5");

    const preview = page.getByRole("figure", { name: "Prévia da notificação" });
    await expect(preview).toContainText("Panelas Tramontina por R$ 289,90");
    await page.getByRole("radio", { name: "Resumo" }).click();
    await expect(preview).toContainText("3 achados para vocês");
    await page.getByRole("switch", { name: /Mostrar detalhes na tela de bloqueio/ }).click();
    await expect(preview).toContainText("Você tem um novo achado");
    await expect(save).toBeEnabled();

    await page.getByLabel("Até", { exact: true }).fill("22:00");
    await expect(page.getByText("O fim precisa ser diferente do início.")).toBeVisible();
    await page.getByLabel("Até", { exact: true }).fill("07:00");

    await page.getByRole("button", { name: "Voltar" }).click();
    const dlg = page.getByRole("alertdialog", { name: "Descartar alterações?" });
    await dlg.getByRole("button", { name: "Continuar editando" }).click();
    await save.click();
    await expect(toast(page, "Preferências salvas.")).toBeVisible();
    await expect(save).toBeDisabled();
    await ready(page, "/ajustes/notificacoes");
    await expect(page.getByRole("switch", { name: /Mostrar detalhes na tela de bloqueio/ })).toHaveAttribute("aria-checked", "false");
  });

  test("notificações: situação deste aparelho e envio de teste", async ({ page, context }, info) => {
    if (info.project.name === "iphone") {
      // iPhone fora da Tela de Início: push não funciona, e o app diz isso
      await ready(page, "/ajustes/notificacoes");
      // o perfil do Playwright é iOS 16.0 (sem Web Push); no 16.4+ fora da Tela de Início, pede instalação
      await expect(page.getByRole("region", { name: "Este aparelho" })).toContainText(/Instale o Achados para receber notificações\.|Seu navegador não oferece suporte a notificações\./);
      await expect(page.getByRole("button", { name: "Enviar teste para este celular" })).toBeDisabled();
      return;
    }
    // o Chromium headless sempre responde "denied": primeiro esse caminho, depois simulamos a permissão concedida
    await ready(page, "/ajustes/notificacoes");
    await expect(page.getByText("A permissão foi negada nas configurações do aparelho.")).toBeVisible();
    await page.getByRole("button", { name: "Como ativar" }).click();
    await expect(page.getByRole("dialog", { name: "Como ativar as notificações" })).toContainText("Configurações do site");
    await page.keyboard.press("Escape");
    await context.addInitScript(() => Object.defineProperty(Notification, "permission", { get: () => "granted" }));
    await ready(page, "/ajustes/notificacoes");
    await expect(page.getByText("Notificações ativadas neste aparelho")).toBeVisible();
    await page.getByRole("button", { name: "Enviar teste para este celular" }).click();
    await expect(toast(page, "Notificação de teste enviada.")).toBeVisible();
  });

  test("histórico: grupos por dia, não lidas, filtro e marcar todas", async ({ page }) => {
    await ready(page, "/ajustes/notificacoes/historico");
    await expect(page.getByRole("heading", { name: /^Hoje, / })).toBeVisible();
    await expect(page.getByText("Não lida")).toHaveCount(2);
    await page.getByRole("button", { name: "Urgentes" }).click();
    await expect(page.getByRole("link", { name: /Delivery com entrega grátis/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Panelas por R\$ 289,90/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Todas", exact: true }).click();
    await page.getByRole("button", { name: "Marcar todas como lidas" }).click();
    await expect(page.getByText("Não lida")).toHaveCount(0);
    await page.getByRole("link", { name: /3 achados para vocês/ }).click();
    await expect(page).toHaveURL(/\/resumos\/digest-001$/);
  });

  test("resumo: agrupado por categoria, sem soma de economia; resumo inexistente", async ({ page }) => {
    await ready(page, "/resumos/digest-001");
    await expect(page.getByRole("heading", { name: "3 achados que valem a pena" })).toBeVisible();
    for (const c of ["Casa", "Viagens", "Comida"]) await expect(page.getByRole("heading", { level: 3, name: c })).toBeVisible();
    await expect(page.getByText("2 são para vocês dois.")).toBeVisible();
    await expect(page.getByText(/economi/i)).toHaveCount(0);
    await page.getByRole("link", { name: "Ver todos os achados" }).click();
    await expect(page).toHaveURL(/\/achados$/);
    await ready(page, "/resumos/antigo");
    await expect(page.getByText("Este resumo não está mais disponível.")).toBeVisible();
  });

  test("casa e dispositivos: membros, teste, renomear e o que se sabe da outra pessoa", async ({ page }) => {
    await ready(page, "/ajustes/casa");
    await expect(page.getByText("Você", { exact: true })).toBeVisible();
    await expect(page.getByText("Membro da casa")).toBeVisible();
    const iphone = page.getByRole("listitem").filter({ hasText: "Meu iPhone" });
    const android = page.getByRole("listitem").filter({ hasText: "Celular Android" });
    await expect(android.getByRole("button", { name: "Enviar teste" })).toBeDisabled();
    await iphone.getByRole("button", { name: "Enviar teste" }).click();
    await expect(toast(page, "Notificação de teste enviada.")).toBeVisible();
    await iphone.getByRole("button", { name: "Renomear" }).click();
    await page.getByRole("dialog", { name: "Renomear aparelho" }).getByLabel("Nome").fill("iPhone do Gui");
    await page.getByRole("dialog", { name: "Renomear aparelho" }).getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("iPhone do Gui")).toBeVisible();
    await expect(page.getByText("1 aparelho conectado")).toBeVisible();
  });

  test("saúde: situação real, detalhes da fonte, limite de nova verificação", async ({ page }) => {
    await ready(page, "/ajustes/saude");
    await expect(page.getByRole("heading", { name: "Algumas fontes precisam de atenção" })).toBeVisible();
    const row = page.getByRole("button", { name: /Havan Marília/ });
    await row.click();
    await expect(row).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByText(/faltam as chaves do Apify e da Anthropic/)).toBeVisible();
    await page.getByRole("button", { name: "Verificar novamente" }).click();
    await expect(toast(page, "Verificação pedida.")).toBeVisible();
    await page.getByRole("button", { name: "Verificar novamente" }).click();
    await expect(toast(page, "verificada há pouco")).toBeVisible();
    await expect(page.getByRole("progressbar", { name: "Consultas de passagens (SerpApi)" })).toBeVisible();
    await expect(page.getByText("Limite não informado pela fonte.")).toBeVisible();
    await page.getByText("Detalhes técnicos").click();
    await expect(page.getByText(/aguarda configuração/)).toBeVisible();
  });

  test("saúde em erro nunca mostra 'Tudo funcionando'", async ({ page }) => {
    await ready(page, "/ajustes/saude?estado=erro");
    await expect(page.getByText("Não conseguimos consultar a saúde do sistema.")).toBeVisible();
    await expect(page.getByText("Tudo funcionando")).toHaveCount(0);
  });

  test("instalação: guia conforme o aparelho", async ({ page }, info) => {
    await ready(page, "/ajustes/instalacao");
    if (info.project.name === "iphone") {
      await expect(page.getByText("Toque em Compartilhar")).toBeVisible();
      await page.getByRole("button", { name: "Entendi" }).click();
      await expect(page.getByText("Agora saia do navegador e abra o Achados pelo ícone na Tela de Início.")).toBeVisible();
    } else {
      await expect(page.getByText("Abra o menu do Chrome")).toBeVisible();
      await expect(page.getByText("Instale o Achados para acessar suas ofertas sem precisar abrir o navegador.")).toBeVisible();
    }
  });

  test("estados: lojas carregando e vazias, categorias com erro", async ({ page }) => {
    await page.goto("/lojas?estado=carregando");
    await expect(page.getByRole("status", { name: "Carregando lojas" })).toBeVisible();
    await page.goto("/lojas?estado=vazio");
    await expect(page.getByText("Nenhuma fonte cadastrada.")).toBeVisible();
    await page.goto("/ajustes/categorias?estado=erro");
    await expect(page.getByText("Não conseguimos carregar as categorias.")).toBeVisible();
    await page.goto("/ajustes/notificacoes/historico?estado=vazio");
    await expect(page.getByText("Você ainda não recebeu notificações.")).toBeVisible();
  });
});

for (const scheme of ["light", "dark"] as const) {
  test(`${scheme}: telas do incremento 5 sem violações de acessibilidade`, async ({ browser }, info) => {
    test.skip(info.project.name !== "pixel", "uma vez por esquema basta");
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    const base = info.project.use.baseURL;
    for (const path of ["/lojas", "/lojas/promobit", "/lojas/adicionar", "/ajustes", "/ajustes/categorias", "/ajustes/notificacoes", "/ajustes/notificacoes/historico", "/resumos/digest-001", "/ajustes/casa", "/ajustes/saude", "/ajustes/instalacao", "/ajustes/privacidade"]) {
      await page.goto(`${base}${path}`);
      await page.waitForLoadState("networkidle");
      await expect(page.locator("[aria-busy=true]")).toHaveCount(0);
      await test.step(path, () => axe(page));
    }
    await ctx.close();
  });
}
