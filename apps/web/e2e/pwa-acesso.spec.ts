import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** Incremento 7 (no build de demonstração): telas de acesso, permissão, offline, manifesto e service worker. */
async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
}

test("login na demonstração explica que não há acesso real", async ({ page }) => {
  await page.goto("/entrar");
  await expect(page.getByRole("heading", { name: "Prévia de demonstração" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver os achados de exemplo" })).toHaveAttribute("href", "/achados");
  await axe(page);
});

test("privacidade pública e página offline", async ({ page }) => {
  await page.goto("/privacidade");
  await expect(page.getByRole("heading", { name: "Quem processa os dados" })).toBeVisible();
  await page.goto("/offline");
  await expect(page.getByRole("heading", { name: "Sem conexão por enquanto." })).toBeVisible();
  await axe(page);
});

test("permissão de notificações: negada mostra como ativar e permite seguir", async ({ page }) => {
  await page.goto("/configuracao/notificacoes");
  // Chromium headless sempre informa "denied"; no iPhone 16.0 do perfil, o navegador não suporta
  const denied = page.getByRole("heading", { name: "Notificações desativadas" });
  const unsupported = page.getByRole("heading", { name: /não oferece suporte|Instale o Achados/ });
  await expect(denied.or(unsupported)).toBeVisible();
  if (await denied.isVisible()) {
    await page.getByRole("button", { name: "Como ativar" }).click();
    await expect(page.getByRole("dialog", { name: "Como ativar as notificações" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("link", { name: "Continuar sem notificações" })).toHaveAttribute("href", "/onboarding");
  }
  await axe(page);
});

test("permissão concedida antes: oferece ativar (sem prompt automático)", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Notification, "permission", { get: () => "default" });
  });
  await page.goto("/configuracao/notificacoes");
  const cta = page.getByRole("button", { name: "Ativar notificações" });
  const other = page.getByRole("heading", { name: /não oferece suporte|Instale o Achados/ });
  await expect(cta.or(other)).toBeVisible();
  if (await cta.isVisible()) {
    await expect(page.getByText("Respeitamos seu horário silencioso.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Agora não" })).toBeVisible();
  }
});

test("manifesto e service worker publicados", async ({ request }) => {
  const m = await request.get("/manifest.webmanifest");
  expect(m.ok()).toBe(true);
  const j = await m.json();
  expect(j).toMatchObject({ name: "Achados", display: "standalone", start_url: "/achados", lang: "pt-BR" });
  expect(j.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
  expect(j.shortcuts.map((x: { url: string }) => x.url)).toEqual(["/monitores/novo", "/achados"]);
  const sw = await request.get("/serwist/sw.js");
  expect(sw.ok()).toBe(true);
  expect(sw.headers()["service-worker-allowed"]).toBe("/");
  const body = await sw.text();
  expect(body).toContain("notificationclick");
  expect(body).toContain("/offline");
  expect(body).toContain("pushsubscriptionchange");
});
