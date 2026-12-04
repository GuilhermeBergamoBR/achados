import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);

/** Perfis de celular do critério de pronto: iPhone (390×844), Pixel (412×915) e o mínimo de 360px. */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
    // o service worker (cache) é testado à parte; nos fluxos ele só atrapalharia o isolamento
    serviceWorkers: "block",
  },
  projects: [
    // Chromium com o perfil do iPhone (o WebKit real é validado no aparelho; aqui garantimos layout e a11y)
    { name: "iphone", use: { ...devices["iPhone 14"], browserName: "chromium" } },
    { name: "pixel", use: { ...devices["Pixel 7"] } },
    { name: "small-360", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 800 } } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: `pnpm start --port ${PORT}`, port: PORT, reuseExistingServer: !process.env.CI, timeout: 120_000 },
});
