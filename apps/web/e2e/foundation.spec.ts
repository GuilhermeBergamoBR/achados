import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const TAB_ROUTES = ["/achados", "/monitores", "/lojas", "/ajustes"];
const STACK_ROUTES = [
  "/achados/offer-001",
  "/resumos/digest-001",
  "/lojas/havan",
  "/lojas/adicionar",
  "/ajustes/categorias",
  "/ajustes/notificacoes",
  "/ajustes/notificacoes/historico",
  "/ajustes/casa",
  "/ajustes/saude",
  "/ajustes/aparencia",
  "/ajustes/instalacao",
  "/ajustes/privacidade",
  "/ajustes/sobre",
  "/monitores/novo",
  "/monitores/m1/editar",
  "/entrar",
  "/onboarding",
  "/configuracao/instalar",
  "/configuracao/notificacoes",
  "/dev/ui",
];

async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, "overflow horizontal da página").toBeLessThanOrEqual(0);
}

async function axe(page: Page) {
  // espera animações de entrada terminarem (opacidade parcial distorce o cálculo de contraste)
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity) // shimmer do skeleton é infinito
        .map((a) => a.finished.catch(() => null)),
    ),
  );
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  const serious = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
}

test.describe("rotas do mapa (flows.md §1)", () => {
  for (const path of TAB_ROUTES) {
    test(`aba ${path}: h1, navegação inferior com aria-current e sem overflow`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const nav = page.getByRole("navigation", { name: "Navegação principal" });
      await expect(nav).toBeVisible();
      await expect(nav.locator('[aria-current="page"]')).toHaveAttribute("href", path);
      await expect(nav.getByRole("link", { name: "Criar monitoramento" })).toBeVisible();
      await noHorizontalOverflow(page);
    });
  }
  for (const path of STACK_ROUTES) {
    test(`tela ${path}: h1, sem navegação inferior, sem overflow`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Navegação principal" })).toHaveCount(0);
      await noHorizontalOverflow(page);
    });
  }
  test("raiz redireciona para /achados", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/achados$/);
  });
  test("rota inexistente mostra erro contextual", async ({ page }) => {
    await page.goto("/nao-existe");
    await expect(page.getByText("Esta página não está mais disponível.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Voltar aos achados" })).toBeVisible();
  });
});

test.describe("navegação", () => {
  test("bottom nav navega e move o foco para o título", async ({ page }) => {
    await page.goto("/achados");
    await page.getByRole("link", { name: "Monitores" }).click();
    await expect(page).toHaveURL(/\/monitores$/);
    await expect(page.getByRole("heading", { level: 1, name: "Monitoramentos" })).toBeFocused();
    await page.getByRole("link", { name: "Criar monitoramento" }).click();
    await expect(page).toHaveURL(/\/monitores\/novo$/);
    await expect(page.getByRole("navigation", { name: "Navegação principal" })).toHaveCount(0);
  });

  test("alvos de toque da navegação ≥ 44px", async ({ page }) => {
    await page.goto("/achados");
    const links = page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link");
    for (const l of await links.all()) {
      const b = await l.boundingBox();
      expect(b!.height).toBeGreaterThanOrEqual(44);
      expect(b!.width).toBeGreaterThanOrEqual(44);
    }
  });

  test("foco visível no teclado", async ({ page }) => {
    await page.goto("/ajustes");
    await page.keyboard.press("Tab");
    const outline = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
    expect(outline).not.toBe("none");
  });
});

test.describe("tema", () => {
  test("escuro persiste após recarregar (definido antes da pintura)", async ({ page }) => {
    await page.goto("/ajustes/aparencia");
    await page.waitForLoadState("networkidle");
    await page.getByRole("radio", { name: "Escuro", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    // o script inline define o tema antes da hidratação
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe("rgb(16, 26, 21)");
  });

  test("Sistema segue prefers-color-scheme", async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: "dark" });
    const page = await ctx.newPage();
    await page.goto(`${test.info().project.use.baseURL}/achados`);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await ctx.close();
  });
});

test.describe("acessibilidade (axe, WCAG 2.2 AA)", () => {
  for (const scheme of ["light", "dark"] as const) {
    for (const path of ["/achados", "/ajustes", "/ajustes/aparencia", "/dev/ui", "/monitores/novo"]) {
      test(`${scheme}: ${path} sem violações sérias`, async ({ browser }) => {
        const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
        const page = await ctx.newPage();
        await page.goto(`${test.info().project.use.baseURL}${path}`);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        // o catálogo tem uma prévia de dados: analisa depois que ela carregar
        if (path === "/dev/ui") await expect(page.getByText("Panelas para casa")).toBeVisible({ timeout: 15_000 });
        await axe(page);
        await ctx.close();
      });
    }
  }

  test("sheet: foco preso, Escape fecha e devolve o foco", async ({ page }) => {
    await page.goto("/dev/ui");
    await page.waitForLoadState("networkidle"); // hidratação concluída
    const opener = page.getByRole("button", { name: "Abrir sheet" });
    // pelo teclado: é o fluxo em que o foco precisa voltar ao gatilho
    const dialog = page.getByRole("dialog", { name: "Dois descontos diferentes" });
    // repete até a hidratação ligar o botão (networkidle não garante hidratação sob carga)
    await expect(async () => {
      await opener.focus();
      await page.keyboard.press("Enter");
      await expect(dialog).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await axe(page);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  });

  test("diálogo destrutivo foca a ação segura", async ({ page }) => {
    await page.goto("/dev/ui");
    await page.waitForLoadState("networkidle");
    await expect(async () => {
      await page.getByRole("button", { name: "Abrir diálogo destrutivo" }).click();
      await expect(page.getByRole("alertdialog")).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await expect(page.getByRole("button", { name: "Cancelar" })).toBeFocused();
  });
});
