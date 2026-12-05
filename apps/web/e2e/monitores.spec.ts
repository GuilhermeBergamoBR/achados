import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** Incremento 4: monitoramentos, assistente de 7 etapas e onboarding (screens §4, §7, §8). */

async function ready(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}
const cont = (page: Page) => page.getByRole("button", { name: "Continuar" });

async function axe(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
}

test.describe("lista de monitoramentos", () => {
  test("resumo, status e filtros", async ({ page }) => {
    await ready(page, "/monitores");
    await expect(page.getByRole("heading", { level: 3, name: "Panelas para casa" })).toBeVisible();
    await expect(page.getByText("Até R$ 350 · Economia ≥ 20%")).toBeVisible();
    await expect(page.getByText("Uma fonte está indisponível.")).toBeVisible();
    await page.getByRole("button", { name: "Pausados", exact: true }).click();
    await expect(page.getByRole("heading", { level: 3, name: "Air fryer" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 3, name: "Panelas para casa" })).toHaveCount(0);
    await page.getByRole("button", { name: "Com atenção" }).click();
    await expect(page.getByRole("heading", { level: 3, name: "Monitor ultrawide" })).toBeVisible();
  });

  test("pausar e reativar pelo menu", async ({ page }) => {
    await ready(page, "/monitores");
    await page.getByRole("button", { name: "Opções de Delivery com desconto" }).click();
    await page.getByRole("button", { name: "Pausar" }).click();
    await expect(page.getByText("Monitoramento pausado.")).toBeVisible();
    await page.getByRole("button", { name: "Opções de Delivery com desconto" }).click();
    await page.getByRole("button", { name: "Reativar" }).click();
    await expect(page.getByText("Monitoramento reativado.")).toBeVisible();
  });

  test("arquivar confirma (com aviso de compartilhado) e some da lista", async ({ page }) => {
    await ready(page, "/monitores");
    await page.getByRole("button", { name: "Opções de Viagem para o Nordeste" }).click();
    await page.getByRole("button", { name: "Arquivar" }).click();
    const dlg = page.getByRole("alertdialog");
    await expect(dlg).toContainText("Os achados anteriores continuarão no histórico.");
    await expect(dlg).toContainText("vale para vocês dois");
    await dlg.getByRole("button", { name: "Arquivar" }).click();
    await expect(page.getByText("Monitoramento arquivado.")).toBeVisible();
    await expect(page.getByRole("heading", { level: 3, name: "Viagem para o Nordeste" })).toHaveCount(0);
  });

  test("duplicar abre o assistente preenchido como novo", async ({ page }) => {
    await ready(page, "/monitores");
    await page.getByRole("button", { name: "Opções de Panelas para casa" }).click();
    await page.getByRole("button", { name: "Duplicar" }).click();
    await expect(page).toHaveURL(/\/monitores\/novo\?duplicar=m1/);
    await page.goto("/monitores/novo?duplicar=m1&step=3");
    await expect(page.getByLabel("Nome do monitoramento")).toHaveValue("Panelas para casa (cópia)");
  });
});

test.describe("assistente de criação", () => {
  test("fluxo completo: categoria → … → revisão → criado", async ({ page }) => {
    await ready(page, "/monitores/novo");
    await expect(page.getByText("Etapa 1 de 7 · Categoria")).toBeVisible();
    await page.getByRole("radio", { name: "Casa" }).click();
    await cont(page).click();

    await expect(page.getByText("Etapa 2 de 7 · Subcategoria")).toBeVisible();
    await page.getByRole("radio", { name: "Eletrodomésticos" }).click();
    await cont(page).click();

    // etapa 3: validação e interpretação por regras (sem IA)
    await expect(page.getByText("Etapa 3 de 7 · Busca")).toBeVisible();
    await cont(page).click();
    await expect(page.getByText("Preencha o nome do monitoramento.").first()).toBeVisible();
    await page.getByLabel("Nome do monitoramento").fill("Air fryer grande");
    await page.getByLabel("Produto ou objetivo da busca").fill("Air fryer 5 litros");
    await page.getByLabel("Descreva com suas palavras").fill("Uma air fryer Mondial ou Philco por até R$ 450 com frete grátis");
    await page.getByRole("button", { name: "Sugerir critérios" }).click();
    await expect(page.getByText("Entendemos que você procura:")).toBeVisible();
    await page.getByRole("button", { name: "Usar sugestões" }).click();
    await cont(page).click();

    // etapa 4: lojas com status real; indisponível desabilitada
    await expect(page.getByText("Etapa 4 de 7 · Lojas")).toBeVisible();
    await expect(page.getByRole("checkbox", { name: /Loja do Centro/ })).toBeDisabled();
    await cont(page).click();
    await expect(page.getByText("Selecione pelo menos uma fonte disponível.")).toBeVisible();
    await page.getByRole("checkbox", { name: /^Havan Suportado/ }).click();
    await page.getByRole("checkbox", { name: /^Promobit/ }).click();
    await expect(page.getByText("2 lojas selecionadas")).toBeVisible();
    await cont(page).click();

    // etapa 5: formulário gerado; sugestões aplicadas; suporte parcial explicado; cashback indisponível
    await expect(page.getByText("Etapa 5 de 7 · Critérios")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Preço máximo total" })).toHaveValue("450,00");
    await expect(page.getByText(/Disponível em 1 das 2 lojas selecionadas/).first()).toBeVisible();
    await expect(page.getByRole("checkbox", { name: /Só com cashback/ })).toBeDisabled();
    await expect(page.getByText(/Nenhuma das lojas selecionadas permite verificar só com cashback/)).toBeVisible();
    await page.getByRole("radio", { name: "Obrigatório" }).first().click();
    await cont(page).click();

    // etapa 6: frequência
    await expect(page.getByText("Etapa 6 de 7 · Destinatários")).toBeVisible();
    await page.getByRole("radio", { name: /Resumo diário/ }).click();
    await page.getByLabel("Horário do resumo").fill("19:00");
    await cont(page).click();

    // etapa 7: revisão
    await expect(page.getByText("Etapa 7 de 7 · Revisão")).toBeVisible();
    await expect(page.getByText("Air fryer grande")).toBeVisible();
    await expect(page.getByText("Resumo diário · 19h")).toBeVisible();
    await expect(page.getByText("Alguns critérios não são verificáveis em todas as lojas selecionadas.")).toBeVisible();
    await page.getByRole("button", { name: "Começar a monitorar" }).click();
    await expect(page.getByText("Pode deixar com a gente!")).toBeVisible();
    await page.getByRole("link", { name: "Ver monitoramentos" }).click();
    await expect(page.getByRole("heading", { level: 3, name: "Air fryer grande" })).toBeVisible();
  });

  test("sair com alterações salva o rascunho e oferece retomar", async ({ page }) => {
    await ready(page, "/monitores/novo");
    await page.getByRole("radio", { name: "Comida" }).click();
    await page.getByRole("button", { name: "Fechar" }).click();
    const dlg = page.getByRole("alertdialog", { name: "Sair da configuração?" });
    await expect(dlg.getByRole("button", { name: "Continuar editando" })).toBeFocused();
    await dlg.getByRole("button", { name: "Salvar rascunho e sair" }).click();
    await expect(page).toHaveURL(/\/monitores$/);
    await ready(page, "/monitores/novo");
    await page.getByRole("alertdialog", { name: "Continuar rascunho?" }).getByRole("button", { name: "Retomar" }).click();
    await expect(page.getByRole("radio", { name: "Comida" })).toHaveAttribute("aria-checked", "true");
  });

  test("trocar de categoria com rascunho pede confirmação", async ({ page }) => {
    await ready(page, "/monitores/novo?modelo=panelas&step=1");
    await page.getByRole("radio", { name: "Viagens" }).click();
    await expect(page.getByRole("alertdialog", { name: "Alterar categoria?" })).toBeVisible();
  });

  test("não pula etapas pela URL", async ({ page }) => {
    await ready(page, "/monitores/novo?step=5");
    await expect(page).toHaveURL(/step=2/);
  });

  test("editar mantém os valores e salva", async ({ page }) => {
    await ready(page, "/monitores/m1/editar?step=3");
    await expect(page.getByLabel("Nome do monitoramento")).toHaveValue("Panelas para casa");
    await page.getByLabel("Nome do monitoramento").fill("Panelas novas");
    await page.goto("/monitores/m1/editar?step=7");
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page).toHaveURL(/\/monitores$/);
    await expect(page.getByRole("heading", { level: 3, name: "Panelas novas" })).toBeVisible();
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`${scheme}: etapas 4 e 5 sem violações de acessibilidade`, async ({ browser }) => {
      const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
      const page = await ctx.newPage();
      const base = test.info().project.use.baseURL;
      await page.goto(`${base}/monitores/novo?modelo=panelas&step=4`);
      await expect(page.getByText("Etapa 4 de 7 · Lojas")).toBeVisible();
      await axe(page);
      await page.goto(`${base}/monitores/novo?modelo=panelas&step=5`);
      await expect(page.getByText("Etapa 5 de 7 · Critérios")).toBeVisible();
      await axe(page);
      await ctx.close();
    });
  }
});

test.describe("onboarding", () => {
  test("interesses → sugestão abre o assistente preenchido para revisar", async ({ page }) => {
    await ready(page, "/onboarding");
    await expect(cont(page)).toBeDisabled();
    await page.getByRole("button", { name: "Casa" }).click();
    await cont(page).click();
    await expect(page.getByRole("heading", { name: "Deixe a gente procurar por você" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Uma viagem a dois/ })).toHaveCount(0);
    await page.getByRole("link", { name: /Panelas para casa/ }).click();
    await expect(page).toHaveURL(/modelo=panelas/);
    await expect(page.getByLabel("Nome do monitoramento")).toHaveValue("Panelas para casa");
  });
});
