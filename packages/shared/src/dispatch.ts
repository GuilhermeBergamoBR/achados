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

/** Frequência configurada no monitoramento (contrato v2). */
export interface MonitorFrequency {
  frequency: "instant" | "interval" | "daily" | "urgent_only";
  interval_hours?: number | null;
  daily_time?: string | null;
  /** máximo de avisos deste monitoramento por pessoa por dia; null = sem limite próprio */
  daily_limit?: number | null;
}

export interface DispatchItem {
  urgent: boolean;
  categoryId?: string | null;
  watchId?: string | null;
  score: number;
  /** limiar do monitoramento usado na avaliação (score >= threshold passou) */
  threshold: number;
  monitor?: MonitorFrequency;
}

export interface DispatchCounters {
  /** mensagens despachadas hoje (dia local): individuais + urgentes + resumos (cada resumo conta 1) */
  sentToday: number;
  urgentSentToday: number;
  /** avisos individuais deste monitoramento hoje (para o limite do monitoramento) */
  watchSentToday?: number;
}

export type DispatchDecision =
  | { action: "send"; reason: string }
  | { action: "schedule"; at: Date; reason: string }
  | { action: "digest"; dueAt: Date; reason: string }
  | { action: "suppress"; reason: string };

/** Frequência efetiva (a mais restritiva entre a pessoa e o monitoramento). */
export type EffectiveFrequency =
  | { kind: "instant" }
  | { kind: "interval"; hours: number }
  | { kind: "daily"; time: string }
  | { kind: "urgent_only" };

const rank = (f: EffectiveFrequency) =>
  f.kind === "instant" ? 0 : f.kind === "interval" ? 1 + f.hours / 100 : f.kind === "daily" ? 2 : 3;

export function personalFrequency(prefs: NotificationPrefs, mode: NotifyMode = prefs.mode): EffectiveFrequency {
  if (mode === "digest_hours") return { kind: "interval", hours: prefs.digest_every_hours };
  if (mode === "digest_daily") return { kind: "daily", time: prefs.digest_time };
  if (mode === "urgent_only") return { kind: "urgent_only" };
  return { kind: "instant" };
}

export function monitorFrequency(m: MonitorFrequency | undefined, fallbackTime: string): EffectiveFrequency {
  if (!m) return { kind: "instant" };
  if (m.frequency === "interval") return { kind: "interval", hours: m.interval_hours ?? 4 };
  if (m.frequency === "daily") return { kind: "daily", time: (m.daily_time ?? fallbackTime).slice(0, 5) };
  if (m.frequency === "urgent_only") return { kind: "urgent_only" };
  return { kind: "instant" };
}

/** A restrição mais estrita prevalece (flows §9). Empate em "diário": vale o horário da pessoa. */
export function mostRestrictive(a: EffectiveFrequency, b: EffectiveFrequency): EffectiveFrequency {
  if (rank(a) === rank(b)) return a;
  return rank(a) > rank(b) ? a : b;
}

/** Preferências com o silêncio desligado quando a pessoa o desativou. */
const quietOf = (prefs: NotificationPrefs) =>
  prefs.quiet_enabled === false ? { ...prefs, quiet_start: null, quiet_end: null } : prefs;

/** Quando sai o resumo de um item agrupado com esta frequência. */
export function digestDueAt(prefs: NotificationPrefs, f: EffectiveFrequency, now: Date, tz = DEFAULT_TZ): Date {
  const p = quietOf(prefs);
  if (f.kind === "interval") return nextDigestAt({ ...p, mode: "digest_hours", digest_every_hours: f.hours }, now, tz);
  if (f.kind === "daily") return nextDigestAt({ ...p, mode: "digest_daily", digest_time: f.time }, now, tz);
  // excedente do limite (instantâneo): resumo diário no horário da pessoa
  return nextDigestAt({ ...p, mode: "digest_daily" }, now, tz);
}

/**
 * Decide o que fazer com UM achado para UMA pessoa (flows §9 e §12):
 * notificações ligadas → silenciado → limiar pessoal → urgente → frequência efetiva → limites → silêncio.
 * Urgente: ignora a frequência (pode expirar antes do resumo), mas respeita o limite diário e só fura
 * o horário silencioso com opt-in (allow_urgent_in_quiet).
 */
export function decideDelivery(
  prefs: NotificationPrefs,
  item: DispatchItem,
  counters: DispatchCounters,
  now: Date,
  tz = DEFAULT_TZ,
): DispatchDecision {
  if (prefs.enabled === false) return { action: "suppress", reason: "notificações desligadas" };
  const ov = item.watchId ? prefs.watch_overrides[item.watchId] : undefined;
  if (ov?.muted) return { action: "suppress", reason: "monitoramento silenciado" };
  if (item.categoryId && prefs.muted_category_ids.includes(item.categoryId))
    return { action: "suppress", reason: "categoria silenciada" };

  const personal = (prefs.threshold_adjust ?? 0) + (ov?.threshold_adjust ?? 0);
  // o ajuste pessoal (feedback) só afeta não-urgentes e é somado ao limiar do monitoramento
  if (!item.urgent && item.score < item.threshold + personal)
    return { action: "suppress", reason: "abaixo do limiar pessoal" };

  const q = quietOf(prefs);
  const quiet = inQuietHours(q, now, tz);
  const overDaily = prefs.daily_limit != null && counters.sentToday >= prefs.daily_limit;
  const eff = mostRestrictive(personalFrequency(prefs, ov?.mode ?? prefs.mode), monitorFrequency(item.monitor, prefs.digest_time));

  if (item.urgent) {
    if (overDaily || counters.urgentSentToday >= prefs.urgent_daily_limit)
      return { action: "digest", dueAt: digestDueAt(prefs, eff.kind === "urgent_only" ? { kind: "instant" } : eff, now, tz), reason: "limite diário" };
    if (quiet && !prefs.allow_urgent_in_quiet) return { action: "schedule", at: quietEndsAt(q, now, tz), reason: "horário silencioso (urgente sem exceção)" };
    return { action: "send", reason: "urgente" };
  }

  if (eff.kind === "urgent_only") return { action: "suppress", reason: "só urgentes" };
  if (eff.kind === "interval" || eff.kind === "daily") return { action: "digest", dueAt: digestDueAt(prefs, eff, now, tz), reason: "resumo" };

  const monitorLimit = item.monitor?.daily_limit;
  if (monitorLimit != null && (counters.watchSentToday ?? 0) >= monitorLimit)
    return { action: "digest", dueAt: digestDueAt(prefs, eff, now, tz), reason: "limite do monitoramento" };
  if (overDaily) return { action: "digest", dueAt: digestDueAt(prefs, eff, now, tz), reason: "limite diário" };
  if (quiet) return { action: "schedule", at: quietEndsAt(q, now, tz), reason: "horário silencioso" };
  return { action: "send", reason: "instantâneo" };
}

/** Payload da tela de bloqueio quando a pessoa desligou os detalhes (screens §11). */
export const PRIVATE_PUSH_TEXT = { title: "Você tem um novo achado", body: "Abra o Achados para ver os detalhes." } as const;

/** Texto da notificação de resumo. */
export function digestText(count: number, topTitles: string[]): { title: string; body: string } {
  const title = count === 1 ? "1 achado novo" : `${count} achados novos`;
  const body = topTitles.slice(0, 3).map((t) => `• ${t.slice(0, 60)}`).join("\n") + (count > 3 ? `\n+${count - 3}…` : "");
  return { title, body: body.slice(0, 240) };
}
