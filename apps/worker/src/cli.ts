/**
 * CLI do worker. Uso: pnpm worker <comando> [--opções]
 *   tick [--trigger x] [--source id] [--force] [--dry-run]
 *   backfill [--source id]
 *   send-test [--profile <id|nome>] [--title t] [--body b]
 *   pair --profile <id|nome>              (código para inscrever um dispositivo de teste)
 *   watch-add --title t --query q [--category slug] [--keywords a,b] [--max 300] [--sensitivity balanced] [--no-baseline]
 *   healthcheck
 *   site-test --id <site_test_id>
 *   vapid                                 (gera um par de chaves VAPID; rode localmente)
 */
import { randomBytes } from "node:crypto";
import * as webpush from "web-push";
import { DeepLinks } from "@achados/shared";
import { db, must, getLimits, setConfig } from "./db.ts";
import { env } from "./env.ts";
import { log, errMsg } from "./log.ts";
import { runTick } from "./pipeline.ts";
import { deliver, loadPrefs } from "./notify/dispatcher.ts";
import { ADAPTERS } from "./sources/registry.ts";
import { recordSourceResult } from "./health.ts";
import { addUsage, monthKey } from "./quota.ts";
import type { SourceHealthRow } from "./db.ts";

function args(argv: string[]) {
  const out: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (!a.startsWith("--")) continue;
    const k = a.slice(2);
    const v = argv[i + 1];
    if (v === undefined || v.startsWith("--")) out[k] = true;
    else (out[k] = v), i++;
  }
  return out;
}

async function findProfile(ref: string | boolean | undefined) {
  const all = must(await db().from("profiles").select("id, name, household_id, role").order("created_at"), "profiles") as { id: string; name: string; household_id: string }[];
  if (!ref || ref === true || ref === "all") return all;
  const r = String(ref).toLowerCase();
  const hit = all.filter((p) => p.id === ref || p.name.toLowerCase() === r);
  if (!hit.length) throw new Error(`perfil não encontrado: ${ref}`);
  return hit;
}

const commands: Record<string, (a: Record<string, string | boolean>) => Promise<void>> = {
  async tick(a) {
    await runTick({
      trigger: String(a.trigger ?? "manual"),
      onlySource: typeof a.source === "string" ? a.source : undefined,
      force: !!a.force,
      dryRun: a["dry-run"] ? true : undefined,
    });
  },

  async backfill(a) {
    await runTick({ trigger: "backfill", depth: "backfill", force: true, onlySource: typeof a.source === "string" ? a.source : undefined });
  },

  async "send-test"(a) {
    const profiles = await findProfile(a.profile);
    const prefs = await loadPrefs(profiles.map((p) => p.id));
    let ok = 0;
    for (const p of profiles) {
      const n = must(
        await db()
          .from("notifications")
          .insert({
            profile_id: p.id,
            kind: "test",
            status: "queued",
            title: String(a.title ?? "🔔 Achados: teste de notificação"),
            body: String(a.body ?? `Olá, ${p.name}! Se você está lendo isto, o push pelo GitHub Actions funcionou.`),
            url: DeepLinks.home(),
            tag: "test",
          })
          .select("*")
          .single(),
        "test notification",
      );
      const sent = await deliver(n as never, prefs.get(p.id));
      const after = must(await db().from("notifications").select("status, deliveries, error").eq("id", (n as { id: string }).id).single(), "reload") as { status: string; deliveries: unknown[]; error: string | null };
      log(sent ? "info" : "warn", "push de teste", { profile: p.name, status: after.status, deliveries: after.deliveries, error: after.error });
      if (sent) ok++;
    }
    if (!ok) throw new Error("nenhum push de teste foi aceito (há inscrições? VAPID configurado?)");
  },

  async pair(a) {
    const [p] = await findProfile(a.profile ?? "all");
    if (!p) throw new Error("sem perfis");
    const code = randomBytes(6).toString("base64url");
    await setConfig("push_pairing", { code, profile_id: p.id, expires_at: new Date(Date.now() + 2 * 3600_000).toISOString() });
    const base = process.env.PUSH_TEST_URL ?? "(URL da página de teste)";
    // o código é de uso único e expira em 2h; vai para o log de propósito (é o que a pessoa digita)
    log("info", "código de pareamento criado", { profile: p.name, code_for_user: code, url: `${base}?code=${code}` });
    console.log(`\nAbra no celular: ${base}?code=${code}\n(perfil: ${p.name}; válido por 2h, uso único)\n`);
  },

  async "watch-add"(a) {
    const [owner] = await findProfile("all");
    if (!owner) throw new Error("sem perfis");
    const slug = String(a.category ?? "casa");
    const cat = must(await db().from("categories").select("id, parent_id").eq("slug", slug).eq("household_id", owner.household_id).single(), "categoria") as { id: string; parent_id: string | null };
    const criteria: Record<string, unknown> = {};
    if (a.max) criteria.max_total_price = Number(a.max);
    const row = {
      household_id: owner.household_id,
      title: String(a.title ?? a.query),
      category_id: cat.parent_id ?? cat.id,
      subcategory_id: cat.parent_id ? cat.id : null,
      query_text: typeof a.query === "string" ? a.query : null,
      keywords: typeof a.keywords === "string" ? a.keywords.split(",").map((s) => s.trim()).filter(Boolean) : [],
      criteria,
      sensitivity: String(a.sensitivity ?? "balanced"),
      cadence_minutes: Number(a.cadence ?? 60),
      ...(a["no-baseline"] ? { baseline_until: new Date().toISOString() } : {}),
    };
    const w = must(await db().from("watches").insert(row).select("id, title").single(), "watch insert");
    log("info", "monitoramento criado", w as Record<string, unknown>);
  },

  async healthcheck() {
    const now = new Date();
    const health = new Map((must(await db().from("source_health").select("*"), "health") as SourceHealthRow[]).map((h) => [h.source, h]));
    const results: Record<string, unknown> = {};
    for (const a of ADAPTERS) {
      const missing = (a.capabilities.requiresEnv ?? []).filter((k) => !process.env[k]);
      if (missing.length) {
        results[a.id] = { ok: false, detail: `não configurada: ${missing.join(", ")}` };
        continue;
      }
      try {
        const r = await a.health({ now, firstRun: false, depth: "normal" });
        results[a.id] = r;
        // o healthcheck só registra falha; sucesso fica por conta do tick (não mexe na cadência)
        if (!r.ok) await recordSourceResult(a, health.get(a.id), false, r.detail, now);
      } catch (e) {
        results[a.id] = { ok: false, detail: errMsg(e) };
        await recordSourceResult(a, health.get(a.id), false, errMsg(e), now);
      }
    }
    log("info", "healthcheck fontes", results);
    await measureActionsMinutes();
  },

  async "site-test"(a) {
    const id = String(a.id ?? "");
    if (!id) throw new Error("--id obrigatório");
    // Fase 3: adaptador genérico. Por enquanto registra o pedido como não suportado.
    await db()
      .from("site_tests")
      .update({ status: "failed", stage: "failed", error: "Ainda não conseguimos testar sites novos.", finished_at: new Date().toISOString() })
      .eq("id", id);
  },

  async vapid() {
    const k = webpush.generateVAPIDKeys();
    console.log(JSON.stringify(k, null, 2));
  },
};

/** Minutos do Actions no mês (cobrança arredondada por job) → quota_usage github_actions. */
async function measureActionsMinutes() {
  const e = env();
  if (!e.GITHUB_TOKEN || !e.GITHUB_REPOSITORY) return;
  const month = monthKey();
  const since = `${month}-01`;
  let page = 1;
  let minutes = 0;
  let runs = 0;
  for (;;) {
    const res = await fetch(`https://api.github.com/repos/${e.GITHUB_REPOSITORY}/actions/runs?created=>=${since}&per_page=100&page=${page}`, {
      headers: { Authorization: `Bearer ${e.GITHUB_TOKEN}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    });
    if (!res.ok) throw new Error(`GitHub API ${res.status}`);
    const j = (await res.json()) as { workflow_runs: { run_started_at: string; updated_at: string; status: string }[] };
    for (const r of j.workflow_runs) {
      if (r.status !== "completed") continue;
      const ms = new Date(r.updated_at).getTime() - new Date(r.run_started_at).getTime();
      minutes += Math.max(1, Math.ceil(ms / 60_000));
      runs++;
    }
    if (j.workflow_runs.length < 100 || page >= 60) break;
    page++;
  }
  const limits = await getLimits();
  const cur = must(await db().from("quota_usage").select("units").eq("provider", "github_actions").eq("period", month).maybeSingle(), "q") as { units: number } | null;
  await addUsage("github_actions", { units: minutes - Number(cur?.units ?? 0) }, { limit_units: limits.actions_minutes_month });
  log("info", "minutos do Actions no mês", { month, runs, minutes_billed_equivalent: minutes });
}

async function main() {
  const [cmd = "tick", ...rest] = process.argv.slice(2);
  const fn = commands[cmd];
  if (!fn) {
    console.error(`comando desconhecido: ${cmd}. Disponíveis: ${Object.keys(commands).join(", ")}`);
    process.exit(2);
  }
  try {
    await fn(args(rest));
  } catch (e) {
    log("error", `${cmd} falhou`, { error: errMsg(e) });
    process.exitCode = 1;
  }
}

await main();
