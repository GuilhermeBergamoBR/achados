// @vitest-environment node
/**
 * Integração REAL com o Supabase (opt-in: INTEGRATION=1 + chaves no ambiente). Cria uma casa e um usuário
 * temporários, exercita os serviços contra o schema v2 e a RLS, e apaga tudo no final.
 * Nunca roda no CI (o repositório é público e o CI não tem a chave secreta).
 */
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@achados/shared/db-types";
import { emptyDraft } from "@/domain/wizard";
import { createSupabaseServices } from "@/services/supabase/supabase-services";
import type { Services } from "@/services/types";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const PUB = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const SECRET = process.env.SUPABASE_SECRET_KEY ?? "";
const run = process.env.INTEGRATION === "1" && URL && PUB && SECRET;

describe.skipIf(!run)("serviços Supabase (integração)", () => {
  let admin: ReturnType<typeof createClient<Database>>;
  const email = `achados-it-${Date.now()}@example.com`;
  let userId = "";
  let householdId = "";
  let s: Services;

  beforeAll(async () => {
    admin = createClient<Database>(URL, SECRET, { auth: { persistSession: false } });
    const u = await admin.auth.admin.createUser({ email, email_confirm: true });
    if (u.error) throw u.error;
    userId = u.data.user.id;
    const hh = await admin.from("households").insert({ name: "Casa de teste" }).select("id").single();
    if (hh.error) throw hh.error;
    householdId = hh.data.id;
    const p = await admin.from("profiles").insert({ household_id: householdId, name: "Teste", role: "admin", user_id: userId }).select("id").single();
    if (p.error) throw p.error;
    await admin.from("notification_prefs").upsert({ profile_id: p.data.id });
    const t = await admin.rpc("copy_category_tree", { p_household: householdId });
    if (t.error) throw t.error;
    // sessão de verdade para o usuário de teste (sem e-mail)
    const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
    if (link.error) throw link.error;
    const client = createClient<Database>(URL, PUB, { auth: { persistSession: false, autoRefreshToken: false } });
    const v = await client.auth.verifyOtp({ token_hash: link.data.properties.hashed_token, type: "magiclink" });
    if (v.error) throw v.error;
    s = createSupabaseServices(client);
  }, 60_000);

  afterAll(async () => {
    if (householdId) await admin.from("households").delete().eq("id", householdId);
    if (userId) await admin.auth.admin.deleteUser(userId);
  }, 60_000);

  it("sessão, casa e categorias do design", async () => {
    const ses = await s.session.current();
    expect(ses.member.name).toBe("Teste");
    expect(ses.household.members).toHaveLength(1);
    const tree = await s.categories.tree();
    expect(tree.map((c) => c.id)).toEqual(["casa", "viagens", "comida", "eletronicos", "moda", "lazer", "saude", "outros"]);
    expect(tree[0]!.children.map((c) => c.id)).toContain("cozinha");
  });

  it("lojas com o estado real e saúde", async () => {
    const stores = await s.stores.list();
    expect(stores.find((x) => x.id === "promobit")?.supportStatus).toBe("supported");
    expect(stores.find((x) => x.id === "ifood")?.supportStatus).toBe("unavailable");
    const h = await s.health.overview();
    expect(h.sourcesTotal).toBeGreaterThan(0);
  });

  it("monitoramento: criar, listar, pausar, arquivar", async () => {
    const m = await s.monitors.create({
      ...emptyDraft(),
      name: "Air fryer (teste)",
      categoryId: "casa",
      subcategoryId: "eletrodomesticos",
      schema: "product",
      query: "air fryer",
      storeIds: ["promobit", "havan"],
      criteria: { max_total_price: 450 },
      required: ["max_total_price"],
      recipient: "self",
      frequency: { mode: "daily", intervalHours: null, dailyTime: "19:00", dailyLimit: null },
    });
    expect(m).toMatchObject({ name: "Air fryer (teste)", subcategoryId: "eletrodomesticos", storeIds: ["promobit", "havan"], required: ["max_total_price"], recipient: "self" });
    expect(m.frequency).toMatchObject({ mode: "daily", dailyTime: "19:00" });
    expect((await s.monitors.list()).map((x) => x.id)).toContain(m.id);
    expect((await s.monitors.setPaused(m.id, true)).status).toBe("paused");
    await s.monitors.muteForMe(m.id, true);
    await s.monitors.archive(m.id);
    expect((await s.monitors.list()).map((x) => x.id)).not.toContain(m.id);
  });

  it("categoria: criar e excluir movendo dependentes", async () => {
    const c = await s.categories.create({ name: "Jardim", icon: "House", parentId: "casa", schema: "product" });
    expect(c).toMatchObject({ id: "jardim", parentId: "casa", custom: true });
    const m = await s.monitors.create({ ...emptyDraft(), name: "Mangueira", categoryId: "casa", subcategoryId: "jardim", schema: "product", query: "mangueira", storeIds: ["promobit"], criteria: {}, required: [], recipient: "both" });
    await expect(s.categories.remove("jardim")).rejects.toThrow(/1 monitoramento/);
    await s.categories.remove("jardim", "decoracao");
    expect((await s.monitors.get(m.id)).subcategoryId).toBe("decoracao");
  });

  it("preferências pessoais: padrões do design e salvar", async () => {
    const p = await s.notifications.getSettings();
    expect(p).toMatchObject({ dailyLimit: 5, quietHours: { start: "22:00", end: "08:00", allowUrgent: false }, lockscreenDetails: true });
    const saved = await s.notifications.saveSettings({ ...p, maxFrequency: "every_2h", dailyLimit: null, mutedCategoryIds: ["viagens"] });
    expect(saved).toMatchObject({ maxFrequency: "every_2h", dailyLimit: null, mutedCategoryIds: ["viagens"] });
    expect(await s.notifications.history("all")).toEqual([]);
  });

  it("achados e aparelhos vazios para uma casa nova", async () => {
    expect((await s.offers.feed({ category: "all", person: "all", storeIds: [], monitorId: null, sort: "recent" })).items).toEqual([]);
    expect(await s.household.devices()).toEqual([]);
    expect(await s.household.partnerDevices()).toEqual({ connected: 0 });
  });

  it.skipIf(process.env.DISPATCH !== "1")("testar site e verificar novamente disparam o robô (GitHub Actions)", async () => {
    const t = await s.stores.startSiteTest("https://www.havan.com.br/");
    expect(["validating_url", "connecting", "detecting_offers", "building_preview", "complete", "failed"]).toContain(t.stage);
    await s.health.recheck("havan");
    let cur = t;
    for (let i = 0; i < 60 && cur.stage !== "complete" && cur.stage !== "failed"; i++) {
      await new Promise((r) => setTimeout(r, 10_000));
      cur = await s.stores.getSiteTest(t.id);
    }
    console.log("site test:", cur.stage, cur.detectedStoreName, cur.failureReason, cur.preview.length, "itens");
    expect(["complete", "failed"]).toContain(cur.stage); // o workflow rodou e gravou um resultado
  }, 660_000);
});
