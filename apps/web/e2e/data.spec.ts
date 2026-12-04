import { expect, test } from "@playwright/test";

/** Incremento 2: serviços mock + simulação de estados (?estado=) passando pelo QueryView. */
test.describe("dados de demonstração e estados", () => {
  test("normal: lista os monitoramentos do screens.md", async ({ page }) => {
    await page.goto("/dev/ui?estado=normal");
    await expect(page.getByText("Panelas para casa")).toBeVisible();
    await expect(page.getByText("Air fryer")).toBeVisible();
  });

  test("erro: mensagem e tentar novamente", async ({ page }) => {
    await page.goto("/dev/ui?estado=erro");
    await expect(page.getByText("Não conseguimos carregar seus monitoramentos.")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("button", { name: "Tentar novamente" }).first()).toBeVisible();
    await expect(page.getByText("Simulação de estado: Erro")).toBeVisible();
  });

  test("vazio: estado vazio com orientação", async ({ page }) => {
    await page.goto("/dev/ui?estado=vazio");
    await expect(page.getByText("Vamos encontrar algo bom?")).toBeVisible();
  });

  test("offline sem cache: aviso de sem conexão", async ({ page }) => {
    await page.goto("/dev/ui?estado=offline");
    await expect(page.getByText("Sem conexão por enquanto.")).toBeVisible();
  });

  test("carregando: skeleton, e 'Sair' volta ao normal", async ({ page }) => {
    await page.goto("/dev/ui?estado=carregando");
    await expect(page.getByLabel("Carregando monitoramentos")).toBeVisible();
    await page.getByRole("button", { name: "Sair" }).click();
    await expect(page.getByText("Simulação de estado: Carregando")).toHaveCount(0);
  });

  test("offline com cache: mantém os dados e mostra o banner", async ({ page }) => {
    await page.goto("/dev/ui?estado=normal");
    await expect(page.getByText("Panelas para casa")).toBeVisible();
    // o cache é gravado no aparelho com throttle: espera ele existir de fato
    await page.waitForFunction(() => (localStorage.getItem("achados-query-cache") ?? "").includes("Panelas para casa"), null, { timeout: 15_000 });
    await page.goto("/dev/ui?estado=offline");
    // o catálogo também tem um banner de demonstração: olha só a seção da prévia de dados
    const preview = page.locator("section", { has: page.getByRole("heading", { name: "Simulação de estados" }) });
    await expect(preview.getByText("Você está offline.")).toBeVisible();
    await expect(preview.getByText("Panelas para casa")).toBeVisible();
  });
});
