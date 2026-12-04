/**
 * Dispatcher por pessoa. Regras puras em @achados/shared (decideDelivery, nextDigestAt);
 * aqui só a parte de banco e envio.
 *
 * Status em notifications:
 *   queued     → na fila (scheduled_for diz quando pode sair)
 *   sent       → push enviado
 *   grouped    → vai (ou foi, se digest_id preenchido) num resumo
 *   suppressed → não notifica (modo "só urgentes", silenciado, limiar pessoal); aparece no feed
 *   failed     → nenhum dispositivo aceitou
 *   opened     → a pessoa abriu (marcado pelo PWA)
 */
import {
  decideDelivery,
  digestDueAt,
  DeepLinks,
  digestText,
  fromLocal,
  localParts,
  nextDigestAt,
  NotificationPrefs,
  PRIVATE_PUSH_TEXT,
  type MonitorFrequency,
  type PushPayload,
} from "@achados/shared";
import { db, must, type ProfileRow } from "../db.ts";
import { log, errMsg } from "../log.ts";
import { sendToProfile, pushConfigured } from "./push.ts";
import { sendTelegram, telegramEnabled } from "./telegram.ts";

export async function loadPrefs(profileIds: string[]): Promise<Map<string, NotificationPrefs>> {
  if (!profileIds.length) return new Map();
  const rows = must(await db().from("notification_prefs").select("*").in("profile_id", profileIds), "notification_prefs") as Record<string, unknown>[];
  const map = new Map<string, NotificationPrefs>();
  for (const id of profileIds) {
    const row = rows.find((r) => r.profile_id === id) ?? { profile_id: id };
    const parsed = NotificationPrefs.safeParse(clean(row));
    map.set(id, parsed.success ? parsed.data : NotificationPrefs.parse({ profile_id: id }));
  }
  return map;
}

/** numeric do Postgres vem como string; time vem como "HH:MM:SS" */
function clean(r: Record<string, unknown>) {
  return {
    ...r,
    threshold_adjust: r.threshold_adjust != null ? Number(r.threshold_adjust) : undefined,
    digest_time: typeof r.digest_time === "string" ? r.digest_time.slice(0, 5) : undefined,
    quiet_start: typeof r.quiet_start === "string" ? r.quiet_start.slice(0, 5) : r.quiet_start,
    quiet_end: typeof r.quiet_end === "string" ? r.quiet_end.slice(0, 5) : r.quiet_end,
    telegram_chat_id: r.telegram_chat_id ?? null,
    daily_limit: r.daily_limit == null ? null : Number(r.daily_limit),
  };
}

/** Início do dia local (America/Sao_Paulo) em UTC. */
const startOfLocalDay = (now: Date) => fromLocal(localParts(now).date, 0);

/**
 * Mensagens despachadas hoje (dia local) pela pessoa: individuais, urgentes e resumos (cada resumo conta 1).
 * Teste manual não entra (screens §13).
 */
async function counters(profileId: string, now: Date, watchId?: string | null) {
  const since = startOfLocalDay(now).toISOString();
  const rows = must(
    await db()
      .from("notifications")
      .select("urgent, kind, matches(watch_id)")
      .eq("profile_id", profileId)
      .in("kind", ["match", "digest"])
      .in("status", ["sent", "opened"])
      .gte("sent_at", since),
    "notifications counters",
  ) as unknown as { urgent: boolean; kind: string; matches: { watch_id: string } | null }[];
  return {
    sentToday: rows.length,
    urgentSentToday: rows.filter((r) => r.urgent).length,
    watchSentToday: watchId ? rows.filter((r) => r.kind === "match" && r.matches?.watch_id === watchId).length : 0,
  };
}

export interface MatchForNotify {
  match_id: string;
  watch_id: string;
  watch_title: string;
  category_id: string | null;
  urgent: boolean;
  score: number;
  threshold: number;
  title: string;
  body: string;
  image_url: string | null;
  monitor?: MonitorFrequency;
}

/** Cria uma notificação por pessoa, já com a decisão de entrega. */
export async function enqueueMatch(m: MatchForNotify, recipients: string[], prefs: Map<string, NotificationPrefs>, now: Date) {
  for (const pid of recipients) {
    const p = prefs.get(pid) ?? NotificationPrefs.parse({ profile_id: pid });
    const d = decideDelivery(
      p,
      { urgent: m.urgent, categoryId: m.category_id, watchId: m.watch_id, score: m.score, threshold: m.threshold, monitor: m.monitor },
      await counters(pid, now, m.watch_id),
      now,
    );
    const status = d.action === "send" || d.action === "schedule" ? "queued" : d.action === "digest" ? "grouped" : "suppressed";
    const ins = await db()
      .from("notifications")
      .insert({
        profile_id: pid,
        match_id: m.match_id,
        kind: "match",
        status,
        urgent: m.urgent,
        title: m.title,
        body: m.body,
        url: "/", // corrigido abaixo com o id
        image_url: m.image_url,
        tag: `m-${m.match_id}`,
        scheduled_for: d.action === "schedule" ? d.at.toISOString() : now.toISOString(),
        digest_due_at: d.action === "digest" ? d.dueAt.toISOString() : null,
      })
      .select("id")
      .single();
    const row = must(ins, "notifications insert") as { id: string };
    await db().from("notifications").update({ url: DeepLinks.match(m.match_id, row.id) }).eq("id", row.id);
    log("info", "notificação", { profile: pid, match: m.match_id, decisao: d.action, motivo: d.reason });
  }
}

interface NotificationRow {
  id: string;
  profile_id: string;
  match_id: string | null;
  kind: "match" | "digest" | "system" | "test";
  urgent: boolean;
  title: string;
  body: string;
  url: string;
  image_url: string | null;
  tag: string | null;
  created_at: string;
}

function payloadOf(n: NotificationRow, prefs?: NotificationPrefs): PushPayload {
  // privacidade da tela de bloqueio: texto genérico, sem imagem (o link continua levando ao achado)
  const hide = prefs?.lockscreen_details === false && (n.kind === "match" || n.kind === "digest");
  return {
    v: 1,
    title: (hide ? PRIVATE_PUSH_TEXT.title : n.title).slice(0, 80),
    body: (hide ? PRIVATE_PUSH_TEXT.body : n.body).slice(0, 240),
    url: n.url,
    ...(n.image_url && !hide ? { image: n.image_url } : {}),
    tag: (n.tag ?? n.id).slice(0, 64),
    nid: n.id,
    kind: n.kind,
    urgent: n.urgent,
    ...(n.kind === "match"
      ? { actions: [{ action: "up", title: "👍" }, { action: "down", title: "👎" }, { action: "open", title: "Abrir" }] }
      : {}),
    ts: Date.now(),
  } as PushPayload;
}

/** Envia uma notificação já gravada; retorna true se algum dispositivo aceitou. */
export async function deliver(n: NotificationRow, prefs?: NotificationPrefs): Promise<boolean> {
  let ok = false;
  let deliveries: unknown[] = [];
  let error: string | null = null;
  try {
    if (pushConfigured()) {
      const d = await sendToProfile(n.profile_id, payloadOf(n, prefs));
      deliveries = d;
      ok = d.some((x) => x.status === "ok");
    } else error = "VAPID não configurado";
  } catch (e) {
    error = errMsg(e);
  }
  if (!ok && telegramEnabled(prefs?.telegram_chat_id)) {
    try {
      await sendTelegram(prefs!.telegram_chat_id!, `${n.title}\n${n.body}`);
      ok = true;
      deliveries.push({ channel: "telegram", status: "ok", at: new Date().toISOString() });
    } catch (e) {
      error = `${error ?? ""} telegram: ${errMsg(e)}`.trim();
    }
  }
  if (!ok && !error) error = "nenhum dispositivo inscrito";
  await db()
    .from("notifications")
    .update({ status: ok ? "sent" : "failed", sent_at: ok ? new Date().toISOString() : null, deliveries, error })
    .eq("id", n.id);
  return ok;
}

/** Envia a fila vencida e os resumos vencidos. */
export async function runDispatcher(now: Date, opts: { maxPushes: number; dryRun?: boolean }): Promise<{ sent: number; failed: number; digests: number; regrouped: number }> {
  const stats = { sent: 0, failed: 0, digests: 0, regrouped: 0 };
  const queued = must(
    await db()
      .from("notifications")
      .select("*")
      .eq("status", "queued")
      .lte("scheduled_for", now.toISOString())
      .order("urgent", { ascending: false })
      .order("scheduled_for")
      .limit(opts.maxPushes),
    "notifications queued",
  ) as NotificationRow[];

  const allProfiles = must(await db().from("profiles").select("id, household_id, name, role"), "profiles") as ProfileRow[];
  const prefs = await loadPrefs(allProfiles.map((p) => p.id));

  for (const n of queued) {
    const p = prefs.get(n.profile_id)!;
    // a fila agendada (horário silencioso) pode ter estourado o limite nesse meio-tempo
    if (n.kind === "match") {
      // revalida na hora de sair (flows §9): a pessoa pode ter desligado os avisos, e o limite pode ter estourado
      if (p.enabled === false) {
        await db().from("notifications").update({ status: "suppressed" }).eq("id", n.id);
        continue;
      }
      const c = await counters(n.profile_id, now);
      const overDaily = p.daily_limit != null && c.sentToday >= p.daily_limit;
      const over = overDaily || (n.urgent && c.urgentSentToday >= p.urgent_daily_limit);
      if (over) {
        await db().from("notifications").update({ status: "grouped", digest_due_at: digestDueAt(p, { kind: "instant" }, now).toISOString() }).eq("id", n.id);
        stats.regrouped++;
        continue;
      }
    }
    if (opts.dryRun) {
      log("info", "dry-run: enviaria", { id: n.id, title: n.title });
      continue;
    }
    (await deliver(n, p)) ? stats.sent++ : stats.failed++;
  }

  // ---- resumos
  for (const prof of allProfiles) {
    const p = prefs.get(prof.id)!;
    const pending = must(
      await db()
        .from("notifications")
        .select("id, title, created_at, match_id, digest_due_at")
        .eq("profile_id", prof.id)
        .eq("status", "grouped")
        .is("digest_id", null)
        .order("created_at"),
      "grouped",
    ) as { id: string; title: string; created_at: string; match_id: string | null; digest_due_at: string | null }[];
    if (!pending.length) continue;
    if (p.enabled === false) continue; // fica no app; sai se a pessoa religar
    // cada item sabe quando o seu resumo sai (frequência do monitoramento × da pessoa).
    // Itens antigos sem data: regra anterior (próximo horário de resumo da pessoa).
    const last = await db().from("digests").select("sent_at").eq("profile_id", prof.id).not("sent_at", "is", null).order("sent_at", { ascending: false }).limit(1).maybeSingle();
    const anchor = last.data?.sent_at ? new Date(last.data.sent_at as string) : new Date(new Date(pending[0]!.created_at).getTime() - 1000);
    const legacyDue = nextDigestAt(p, anchor);
    const ready = pending.filter((x) => (x.digest_due_at ? new Date(x.digest_due_at) : legacyDue) <= now);
    if (!ready.length) continue;
    pending.splice(0, pending.length, ...ready);
    if (opts.dryRun) {
      log("info", "dry-run: resumo", { profile: prof.id, itens: pending.length });
      continue;
    }

    const digest = must(
      await db()
        .from("digests")
        .insert({ profile_id: prof.id, period_start: pending[0]!.created_at, period_end: now.toISOString(), item_count: pending.length })
        .select("id")
        .single(),
      "digest insert",
    ) as { id: string };
    must(await db().from("notifications").update({ digest_id: digest.id }).in("id", pending.map((x) => x.id)), "digest link");

    // títulos por score
    const scores = must(await db().from("matches").select("id, score").in("id", pending.map((x) => x.match_id).filter((x): x is string => !!x)), "scores") as { id: string; score: number }[];
    const scoreOf = new Map(scores.map((s) => [s.id, s.score]));
    const top = [...pending].sort((a, b) => (scoreOf.get(b.match_id ?? "") ?? 0) - (scoreOf.get(a.match_id ?? "") ?? 0)).map((x) => x.title);
    const t = digestText(pending.length, top);

    const n = must(
      await db()
        .from("notifications")
        .insert({
          profile_id: prof.id,
          digest_id: digest.id,
          kind: "digest",
          status: "queued",
          title: t.title,
          body: t.body,
          url: DeepLinks.digest(digest.id),
          tag: "digest",
        })
        .select("*")
        .single(),
      "digest notification",
    ) as NotificationRow;
    const ok = await deliver(n, p);
    await db().from("digests").update({ sent_at: ok ? new Date().toISOString() : null }).eq("id", digest.id);
    stats.digests++;
  }
  return stats;
}

/** Aviso técnico/sistema para os administradores (sem passar pelo dispatcher de achados). */
export async function notifyAdmins(title: string, body: string, tag: string): Promise<void> {
  const admins = must(await db().from("profiles").select("id").eq("role", "admin"), "admins") as { id: string }[];
  const prefs = await loadPrefs(admins.map((a) => a.id));
  for (const a of admins) {
    const n = must(
      await db()
        .from("notifications")
        .insert({ profile_id: a.id, kind: "system", status: "queued", title, body, url: DeepLinks.health(), tag })
        .select("*")
        .single(),
      "system notification",
    ) as NotificationRow;
    await deliver(n, prefs.get(a.id));
  }
}
