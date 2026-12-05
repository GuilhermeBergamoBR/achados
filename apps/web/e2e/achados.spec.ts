import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** Incremento 3: feed e detalhe do achado (screens §5 e §6), com dados de demonstração. */

async function ready(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

test.describe("feed", () => {
  test("cards com preço, desconto real, loja, score e pessoa", async ({ page }) => {
    await ready(page, "/achados");
    const card = page.getByRole("link", { name: /Jogo de panelas Tramontina 5 peças, R\$ 289,90, 23% abaixo do normal/ });
    await expect(card).toBeVisible();
    await expect(card.getByText("Normal: R$ 376,50")).toBeVisible();
    await expect(card.getByText("Havan Marília")).toBeVisible();
    await expect(card.getByText("Ambos")).toBeVisible();
    // desconhecido nunca vira 0%
    await expect(page.getByRole("link", { name: /Air fryer Mondial 4L/ }).getByText("Ainda sem histórico suficiente", { exact: true })).toBeVisible();
    await expect(page.getByText("Oferta encerrada", { exact: true })).toBeVisible();
  });

  test("filtro de categoria vai para a URL e sobrevive ao voltar do detalhe", async ({ page }) => {
    await ready(page, "/achados");
    await page.getByRole("button", { name: "Viagens", exact: true }).click();
    await expect(page).toHaveURL(/categoria=viagens/);
    await expect(page.getByRole("link", { name: /São Paulo → Recife/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Jogo de panelas/ })).toHaveCount(0);
    await page.getByRole("link", { name: /São Paulo → Recife/ }).click();
    await expect(page).toHaveURL(/\/achados\/offer-002/);
    await page.goBack();
    await expect(page).toHaveURL(/categoria=viagens/);
    await expect(page.getByRole("button", { name: "Viagens", exact: true })).toHaveAttribute("aria-pressed", "true");
  });

  test("filtro de pessoa: 'Para ambos' só mostra os compartilhados", async ({ page }) => {
    await ready(page, "/achados");
    await page.getByRole("button", { name: "Todos da casa" }).click();
    await page.getByRole("radio", { name: "Para ambos" }).click();
    await expect(page).toHaveURL(/pessoa=both/);
    await expect(page.getByRole("link", { name: /Combo de hambúrguer/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Jogo de panelas/ })).toBeVisible();
  });

  test("filtro sem resultado oferece limpar filtros", async ({ page }) => {
    await ready(page, "/achados?categoria=moda");
    await expect(page.getByText("Nenhum achado com esses filtros")).toBeVisible();
    await page.getByRole("button", { name: "Limpar filtros" }).click();
    await expect(page).toHaveURL(/\/achados$/);
    await expect(page.getByRole("link", { name: /Jogo de panelas/ })).toBeVisible();
  });

  test("ordenar por desconto real deixa os sem histórico no fim", async ({ page }) => {
    await ready(page, "/achados");
    await page.getByRole("button", { name: /Ordenar/ }).click();
    await page.getByRole("radio", { name: /Maior desconto real/ }).click();
    await expect(page).toHaveURL(/ordem=discount/);
    await expect(page.locator("main li > a").first()).toBeVisible();
    const titles = await page.locator("main li > a").evaluateAll((as) => as.map((a) => a.getAttribute("aria-label") ?? ""));
    expect(titles.at(-1)).toMatch(/Air fryer/);
  });

  test("filtro de lojas pelo sheet", async ({ page }) => {
    await ready(page, "/achados");
    await page.getByRole("button", { name: "Todas as lojas" }).click();
    await page.getByRole("checkbox", { name: /Havan Marília/ }).click();
    await page.getByRole("button", { name: "Aplicar filtros" }).click();
    await expect(page).toHaveURL(/lojas=havan-marilia/);
    await expect(page.getByRole("link", { name: /Jogo de panelas/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /São Paulo → Recife/ })).toHaveCount(0);
  });
});

test("puxar para atualizar (toque, com a página no topo)", async ({ page }) => {
  await ready(page, "/achados");
  const ind = page.getByTestId("pull-indicator");
  await expect(ind).toHaveCSS("opacity", "0");
  const touch = (type: string, y: number) =>
    page.evaluate(
      ([t, yy]) => {
        const ev = new Event(t as string, { bubbles: true, cancelable: true }) as Event & { touches: { clientY: number }[] };
        Object.defineProperty(ev, "touches", { value: t === "touchend" ? [] : [{ clientY: yy }] });
        window.dispatchEvent(ev);
      },
      [type, y] as const,
    );
  await touch("touchstart", 100);
  await touch("touchmove", 320);
  await expect(ind).toHaveCSS("opacity", "1");
  const refetch = page.waitForResponse(() => true, { timeout: 1500 }).catch(() => null); // mock: sem rede; basta não quebrar
  await touch("touchend", 0);
  await refetch;
  await expect(ind).toHaveCSS("opacity", "0", { timeout: 5000 });
  await expect(page.getByRole("heading", { level: 1, name: "Achados" })).toBeVisible();
});

test.describe("detalhe do achado", () => {
  test("preço, descontos real × anunciado, evidências, histórico, critérios e lojas", async ({ page }) => {
    await ready(page, "/achados/offer-001");
    await expect(page.getByRole("heading", { level: 2, name: "Jogo de panelas Tramontina 5 peças" })).toBeVisible();
    await expect(page.getByText("23% abaixo do normal").first()).toBeVisible();
    await expect(page.getByText("Preço normal: R$ 376,50")).toBeVisible();
    // o preço normal não é riscado
    const strike = await page.getByText("Preço normal: R$ 376,50").evaluate((el) => getComputedStyle(el).textDecorationLine);
    expect(strike).not.toContain("line-through");
    await page.getByRole("button", { name: "Entenda a diferença" }).click();
    await expect(page.getByRole("dialog", { name: "Dois descontos diferentes" })).toContainText("R$ 449,90");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("heading", { name: "Por que vale a pena?" })).toBeVisible();
    await page.getByRole("button", { name: "Ver dados do histórico" }).click();
    await expect(page.getByRole("table")).toContainText("R$ 289,90");
    await expect(page.getByText("Não verificado")).toBeVisible();
    await expect(page.getByText("Melhor preço verificado")).toBeVisible();
    await expect(page.getByText("R$ 349,80")).toBeVisible(); // ML: 329,90 + 19,90 de frete
    await expect(page.getByRole("link", { name: "Abrir na loja" })).toHaveAttribute("target", "_blank");
  });

  test("score: sheet com os 4 grupos", async ({ page }) => {
    await ready(page, "/achados/offer-001");
    await page.getByRole("button", { name: "Como avaliamos" }).click();
    const dialog = page.getByRole("dialog", { name: "Como avaliamos este achado" });
    for (const g of ["Economia", "Preferências", "Confiabilidade", "Atualidade"]) await expect(dialog.getByText(g)).toBeVisible();
    await expect(dialog).toContainText("Não é uma garantia");
  });

  test("feedback: Gostei alterna e persiste; tocar de novo limpa", async ({ page }) => {
    await ready(page, "/achados/offer-002");
    const like = page.getByRole("button", { name: "Gostei", exact: true });
    await like.click();
    await expect(like).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "Não gostei", exact: true })).toHaveAttribute("aria-pressed", "false");
    // a escolha só está salva quando o serviço confirma (o mock tem latência simulada)
    await page.waitForFunction(() => (localStorage.getItem("achados-mock-v1") ?? "").includes('"offer-002":"like"'));
    await page.reload();
    await expect(page.getByRole("button", { name: "Gostei", exact: true })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Gostei", exact: true }).click();
    await expect(page.getByRole("button", { name: "Gostei", exact: true })).toHaveAttribute("aria-pressed", "false");
  });

  test("mostrar menos disso pede o motivo", async ({ page }) => {
    await ready(page, "/achados/offer-001");
    await page.getByRole("button", { name: "Mostrar menos disso" }).click();
    const save = page.getByRole("button", { name: "Salvar preferência" });
    await expect(save).toBeDisabled();
    await page.getByRole("radio", { name: "Ainda está caro" }).click();
    await save.click();
    await expect(page.getByText("Preferência salva.")).toBeVisible();
  });

  test("pausar monitoramento compartilhado confirma o impacto para os dois", async ({ page }) => {
    await ready(page, "/achados/offer-001");
    await page.getByRole("button", { name: "Pausar monitoramento" }).click();
    const dlg = page.getByRole("alertdialog");
    await expect(dlg).toContainText("Pausar para vocês dois?");
    await expect(dlg.getByRole("button", { name: "Cancelar" })).toBeFocused();
    await dlg.getByRole("button", { name: "Silenciar só para mim" }).click();
    await expect(page.getByText("Silenciado só para você.")).toBeVisible();
  });

  test("sem histórico e encerrado", async ({ page }) => {
    await ready(page, "/achados/offer-003");
    await expect(page.getByText("Ainda estamos acompanhando este preço.")).toBeVisible();
    await ready(page, "/achados/offer-005");
    await expect(page.getByText("Essa oferta não está mais disponível.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Consultar na loja" })).toBeVisible();
  });

  test("achado inexistente (deep link antigo)", async ({ page }) => {
    await ready(page, "/achados/nao-existe");
    await expect(page.getByText("Não encontramos este achado.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Voltar aos achados" })).toBeVisible();
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`${scheme}: detalhe sem violações de acessibilidade`, async ({ browser }) => {
      const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
      const page = await ctx.newPage();
      await page.goto(`${test.info().project.use.baseURL}/achados/offer-001`);
      await expect(page.getByRole("heading", { name: "Por que vale a pena?" })).toBeVisible();
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
      await ctx.close();
    });
  }
});
