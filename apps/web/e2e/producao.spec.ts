import { createClient, type Session } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import type { Database } from "@achados/shared/db-types";

/**
 * Produção de verdade (opt-in): E2E_BASE_URL + SUPABASE_URL/PUBLISHABLE/SECRET no ambiente.
 * Cria uma casa e um usuário temporários, entra com uma sessão real, percorre as telas e as rotas do
 * servidor, e apaga tudo no final. Nunca roda no CI.
 */
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const PUB = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const SECRET = process.env.SUPABASE_SECRET_KEY ?? "";
const BASE = process.env.E2E_BASE_URL ?? "";

test.describe.configure({ mode: "serial" });
test.skip(!BASE || !URL || !PUB || !SECRET, "só contra a produção, com chaves locais");

let householdId = "";
let userId = "";
let session: Session;
const email = `achados-e2e-${Date.now()}@example.com`;
const admin = () => createClient<Database>(URL, SECRET, { auth: { persistSession: false } });
const userClient = () => createClient<Database>(URL, PUB, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${session.access_token}` } } });

test.beforeAll(async () => {
  const a = admin();
  const u = await a.auth.admin.createUser({ email, email_confirm: true });
  if (u.error) throw u.error;
  userId = u.data.user.id;
  const hh = await a.from("households").insert({ name: "Casa E2E" }).select("id").single();
  householdId = hh.data!.id;
  const p = await a.from("profiles").insert({ household_id: householdId, name: "Pessoa E2E", role: "admin", user_id: userId }).select("id").single();
  await a.from("notification_prefs").upsert({ profile_id: p.data!.id });
  await a.rpc("copy_category_tree", { p_household: householdId });
  const link = await a.auth.admin.generateLink({ type: "magiclink", email });
  const c = createClient<Database>(URL, PUB, { auth: { persistSession: false } });
  const v = await c.auth.verifyOtp({ token_hash: link.data.properties!.hashed_token, type: "magiclink" });
  if (v.error || !v.data.session) throw v.error ?? new Error("sem sessão");
  session = v.data.session;
});

test.afterAll(async () => {
  const a = admin();
  if (householdId) await a.from("households").delete().eq("id", householdId);
  if (userId) await a.auth.admin.deleteUser(userId);
});

test("sem sessão: rota protegida leva ao login preservando o destino", async ({ page }) => {
  await page.goto("/ajustes/saude");
  await expect(page).toHaveURL(/\/entrar\?next=%2Fajustes%2Fsaude/);
  await expect(page.getByRole("heading", { name: "Boas oportunidades começam aqui." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Receber link de acesso" })).toBeDisabled();
});

test("com sessão: achados, monitoramentos, lojas e ajustes com dados reais", async ({ page }) => {
  await page.addInitScript((s) => localStorage.setItem("achados-auth", s), JSON.stringify(session));
  await page.goto("/achados");
  await expect(page.getByRole("heading", { level: 1, name: "Achados" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "O que vamos procurar?" })).toBeVisible();
  await page.goto("/lojas");
  await expect(page.getByRole("heading", { name: "Promobit" }).or(page.getByText("Promobit").first())).toBeVisible();
  await page.goto("/ajustes/casa");
  await expect(page.getByText("Pessoa E2E").first()).toBeVisible();
  await page.goto("/ajustes/notificacoes");
  await expect(page.getByText("Horário silencioso").first()).toBeVisible();
  await page.goto("/ajustes/saude");
  await expect(page.getByText("Promobit").first()).toBeVisible();
});

test("criar monitoramento pelo assistente grava no banco", async ({ page }) => {
  await page.addInitScript((s) => localStorage.setItem("achados-auth", s), JSON.stringify(session));
  await page.goto("/monitores/novo");
  await page.getByRole("radio", { name: "Casa" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("radio", { name: "Cozinha" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Nome do monitoramento").fill("Panelas E2E");
  await page.getByLabel("Produto ou objetivo da busca").fill("jogo de panelas");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("checkbox", { name: /^Promobit/ }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("textbox", { name: "Preço máximo total" }).fill("350");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Começar a monitorar" }).click();
  await expect(page.getByText("Pode deixar com a gente!")).toBeVisible();
  const rows = await userClient().from("watches").select("title, criteria, frequency").eq("household_id", householdId);
  expect(rows.data?.map((r) => r.title)).toContain("Panelas E2E");
});

test("rotas do servidor: interpretação, inscrição de push e passagem de sessão", async ({ request }) => {
  const auth = { Authorization: `Bearer ${session.access_token}` };
  const it = await request.post("/api/monitores/interpretar", { headers: auth, data: { text: "panelas até 300 reais", schema: "product" } });
  expect([200, 501]).toContain(it.status()); // 501 = sem ANTHROPIC_API_KEY (o app usa as regras)

  const sub = await request.post("/api/push/inscricao", { headers: auth, data: { endpoint: "https://push.example.com/e2e-fake", p256dh: "BExample", auth: "authExample", platform: "android" } });
  expect(sub.status()).toBe(200);
  const { id } = await sub.json();
  const test_ = await request.post("/api/push/teste", { headers: auth, data: { deviceId: id } });
  expect([502, 410]).toContain(test_.status()); // endpoint falso: falha tratada, sem vazar detalhes
  const del = await request.delete("/api/push/inscricao", { headers: auth, data: { id } });
  expect(del.status()).toBe(200);

  const code = await userClient().rpc("create_login_transfer");
  expect(code.error).toBeNull();
  const tr = await request.post("/api/auth/passagem", { data: { code: code.data } });
  expect(tr.status()).toBe(200);
  const { token_hash } = await tr.json();
  const c = createClient<Database>(URL, PUB, { auth: { persistSession: false } });
  const v = await c.auth.verifyOtp({ token_hash, type: "magiclink" });
  expect(v.data.user?.id).toBe(userId);
  // uso único
  expect((await request.post("/api/auth/passagem", { data: { code: code.data } })).status()).toBe(400);
});
