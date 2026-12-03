/**
 * Saúde das fontes: cadência/backoff e o aviso técnico
 * (1 aviso quando uma fonte essencial falha repetidamente + 1 aviso de recuperação).
 */
import { db, must, type SourceHealthRow } from "./db.ts";
import { log } from "./log.ts";
import type { SourceAdapter } from "./sources/types.ts";
import { notifyAdmins } from "./notify/dispatcher.ts";

const MIN = 60_000;
/** falhas seguidas até avisar (Promobit a cada 15 min → ~1h30) */
export const ALERT_AFTER_FAILURES = 6;

export async function recordSourceResult(a: SourceAdapter, h: SourceHealthRow | undefined, ok: boolean, error: string | null, now: Date) {
  const cadence = Math.max(h?.cadence_minutes ?? a.capabilities.minCadenceMinutes, a.capabilities.minCadenceMinutes);
  const failures = ok ? 0 : (h?.consecutive_failures ?? 0) + 1;
  // backoff exponencial em falha (máx. 6h), cadência normal em sucesso
  const wait = ok ? cadence : Math.min(cadence * 2 ** Math.min(failures - 1, 5), 360);
  const status = ok ? "ok" : failures >= 3 ? "down" : "degraded";
  must(
    await db()
      .from("source_health")
      .upsert({
        source: a.id,
        status,
        cadence_minutes: cadence,
        next_due_at: new Date(now.getTime() + wait * MIN).toISOString(),
        consecutive_failures: failures,
        ...(ok ? { last_ok_at: now.toISOString() } : { last_error_at: now.toISOString(), last_error: error?.slice(0, 500) ?? null }),
        updated_at: now.toISOString(),
      }),
    "source_health upsert",
  );
  await db().from("sites").update({ health: status }).eq("adapter", a.id);
}

export async function checkSourceAlerts(now: Date) {
  const rows = must(await db().from("source_health").select("*").eq("essential", true), "health") as SourceHealthRow[];
  for (const h of rows) {
    if (h.consecutive_failures >= ALERT_AFTER_FAILURES && !h.alerted_at) {
      await notifyAdmins(`⚠️ Fonte com problema: ${h.source}`, `${h.consecutive_failures} falhas seguidas. Último erro: ${h.last_error ?? "?"}`.slice(0, 240), `src-${h.source}`);
      await db().from("source_health").update({ alerted_at: now.toISOString() }).eq("source", h.source);
      log("warn", "aviso técnico enviado", { source: h.source });
    } else if (h.alerted_at && h.consecutive_failures === 0) {
      await notifyAdmins(`✅ Fonte voltou: ${h.source}`, "Voltou a funcionar normalmente.", `src-${h.source}`);
      await db().from("source_health").update({ alerted_at: null, recovered_at: now.toISOString() }).eq("source", h.source);
      log("info", "aviso de recuperação enviado", { source: h.source });
    }
  }
}
