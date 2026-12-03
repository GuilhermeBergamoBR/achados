/**
 * Decisão de entrega por pessoa (pura, testável com relógio simulado).
 * Fuso fixo da casa (America/Sao_Paulo); horários "HH:MM" locais.
 */
import type { NotificationPrefs, NotifyMode } from "./schemas.ts";

export const DEFAULT_TZ = "America/Sao_Paulo";

/** Partes da data no fuso dado. */
export function localParts(d: Date, tz = DEFAULT_TZ) {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  return {
    y: Number(p.year),
    m: Number(p.month),
    d: Number(p.day),
    hh: Number(p.hour),
    mm: Number(p.minute),
    ss: Number(p.second),
    date: `${p.year}-${p.month}-${p.day}`,
    minutes: Number(p.hour) * 60 + Number(p.minute),
  };
}

/** Deslocamento do fuso (ms) em relação ao UTC no instante dado. */
function tzOffsetMs(d: Date, tz: string): number {
  const p = localParts(d, tz);
  const asUtc = Date.UTC(p.y, p.m - 1, p.d, p.hh, p.mm, p.ss);
  return asUtc - Math.floor(d.getTime() / 1000) * 1000;
}

/** Instante UTC de uma data local (YYYY-MM-DD) + minutos do dia, no fuso. */
export function fromLocal(date: string, minutesOfDay: number, tz = DEFAULT_TZ): Date {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const guess = new Date(Date.UTC(y, m - 1, d, Math.floor(minutesOfDay / 60), minutesOfDay % 60));
  return new Date(guess.getTime() - tzOffsetMs(guess, tz));
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Está no horário silencioso? (suporta janela que cruza a meia-noite) */
export function inQuietHours(prefs: Pick<NotificationPrefs, "quiet_start" | "quiet_end">, now: Date, tz = DEFAULT_TZ): boolean {
  if (!prefs.quiet_start || !prefs.quiet_end) return false;
  const s = toMinutes(prefs.quiet_start);
  const e = toMinutes(prefs.quiet_end);
  if (s === e) return false;
  const t = localParts(now, tz).minutes;
  return s < e ? t >= s && t < e : t >= s || t < e;
}

/** Próximo fim do horário silencioso (instante em que a fila pode sair). */
export function quietEndsAt(prefs: Pick<NotificationPrefs, "quiet_start" | "quiet_end">, now: Date, tz = DEFAULT_TZ): Date {
  const e = toMinutes(prefs.quiet_end ?? "07:00");
  const p = localParts(now, tz);
  const today = fromLocal(p.date, e, tz);
  return today > now ? today : fromLocal(addDays(p.date, 1), e, tz);
}

/**
 * Próximo horário de envio de resumo, estritamente depois de `after`.
 * - digest_daily: todo dia em digest_time.
 * - digest_hours: a cada N horas alinhadas à meia-noite local (0h, 4h, 8h...), pulando o silêncio.
 * - instant / urgent_only: resumo diário (para o excedente do limite diário) em digest_time.
 */
export function nextDigestAt(prefs: NotificationPrefs, after: Date, tz = DEFAULT_TZ): Date {
  const p = localParts(after, tz);
  let candidate: Date;
  if (prefs.mode === "digest_hours") {
    const step = prefs.digest_every_hours * 60;
    const nextSlot = (Math.floor(p.minutes / step) + 1) * step;
    candidate = nextSlot >= 1440 ? fromLocal(addDays(p.date, 1), 0, tz) : fromLocal(p.date, nextSlot, tz);
    if (inQuietHours(prefs, candidate, tz)) candidate = quietEndsAt(prefs, candidate, tz);
  } else {
    const t = toMinutes(prefs.digest_time);
    const today = fromLocal(p.date, t, tz);
    candidate = today > after ? today : fromLocal(addDays(p.date, 1), t, tz);
  }
  return candidate;
}

export interface DispatchItem {
  urgent: boolean;
  categoryId?: string | null;
  watchId?: string | null;
  score: number;
  /** limiar do monitoramento usado na avaliação (score >= threshold passou) */
  threshold: number;
}

export interface DispatchCounters {
  /** pushes individuais já enviados hoje (dia local) */
  sentToday: number;
  urgentSentToday: number;
}

export type DispatchDecision =
  | { action: "send"; reason: string }
  | { action: "schedule"; at: Date; reason: string }
  | { action: "digest"; reason: string }
  | { action: "suppress"; reason: string };

/** Decide o que fazer com UM achado para UMA pessoa. */
export function decideDelivery(
  prefs: NotificationPrefs,
  item: DispatchItem,
  counters: DispatchCounters,
  now: Date,
  tz = DEFAULT_TZ,
): DispatchDecision {
  const ov = item.watchId ? prefs.watch_overrides[item.watchId] : undefined;
  if (ov?.muted) return { action: "suppress", reason: "monitoramento silenciado" };
  if (item.categoryId && prefs.muted_category_ids.includes(item.categoryId))
    return { action: "suppress", reason: "categoria silenciada" };

  const personal = (prefs.threshold_adjust ?? 0) + (ov?.threshold_adjust ?? 0);
  // o ajuste pessoal (feedback) só afeta não-urgentes e é somado ao limiar do monitoramento
  if (!item.urgent && item.score < item.threshold + personal)
    return { action: "suppress", reason: "abaixo do limiar pessoal" };

  if (item.urgent) {
    if (counters.urgentSentToday < prefs.urgent_daily_limit) return { action: "send", reason: "urgente" };
    return { action: "digest", reason: "limite diário de urgentes" };
  }

  const mode: NotifyMode = ov?.mode ?? prefs.mode;
  if (mode === "urgent_only") return { action: "suppress", reason: "só urgentes" };
  if (mode === "digest_hours" || mode === "digest_daily") return { action: "digest", reason: "modo resumo" };

  if (counters.sentToday >= prefs.daily_limit) return { action: "digest", reason: "limite diário" };
  if (inQuietHours(prefs, now, tz)) return { action: "schedule", at: quietEndsAt(prefs, now, tz), reason: "horário silencioso" };
  return { action: "send", reason: "instantâneo" };
}

/** Texto da notificação de resumo. */
export function digestText(count: number, topTitles: string[]): { title: string; body: string } {
  const title = count === 1 ? "1 achado novo" : `${count} achados novos`;
  const body = topTitles.slice(0, 3).map((t) => `• ${t.slice(0, 60)}`).join("\n") + (count > 3 ? `\n+${count - 3}…` : "");
  return { title, body: body.slice(0, 240) };
}
