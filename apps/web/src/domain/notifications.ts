/** Preferências pessoais, prévias de push, histórico e resumos (screens §11, §12, §17.3). */
import { formatTime, TZ } from "@/lib/dates";
import type { MaxFrequency, NotificationHistoryItem, OfferSummary, PersonalNotificationSettings } from "./types";

export const MAX_FREQUENCY_OPTIONS: { value: MaxFrequency; label: string }[] = [
  { value: "per_monitor", label: "Conforme cada monitoramento" },
  { value: "every_2h", label: "No máximo a cada 2 horas" },
  { value: "every_4h", label: "No máximo a cada 4 horas" },
  { value: "daily_digest", label: "Apenas um resumo diário" },
  { value: "urgent_only", label: "Só urgentes" },
];

/** "none" = sem limite; "custom" = campo numérico */
export const DAILY_LIMIT_OPTIONS = ["none", "1", "2", "3", "5", "10", "custom"] as const;
export type DailyLimitChoice = (typeof DAILY_LIMIT_OPTIONS)[number];
export const DAILY_LIMIT_LABEL: Record<DailyLimitChoice, string> = { none: "Sem limite", "1": "1", "2": "2", "3": "3", "5": "5 (sugerido)", "10": "10", custom: "Personalizado" };

export function dailyLimitChoice(limit: number | null): DailyLimitChoice {
  if (limit === null) return "none";
  return (["1", "2", "3", "5", "10"] as const).find((x) => Number(x) === limit) ?? "custom";
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Erros por campo; objeto vazio = válido. */
export function validateSettings(s: PersonalNotificationSettings): Partial<Record<"digestTime" | "dailyLimit" | "quietStart" | "quietEnd", string>> {
  const e: ReturnType<typeof validateSettings> = {};
  if (s.maxFrequency === "daily_digest" && !TIME.test(s.digestTime)) e.digestTime = "Informe o horário do resumo.";
  if (s.dailyLimit !== null && (!Number.isInteger(s.dailyLimit) || s.dailyLimit < 1 || s.dailyLimit > 50)) e.dailyLimit = "Use um número de 1 a 50.";
  if (s.quietHours.enabled) {
    if (!TIME.test(s.quietHours.start)) e.quietStart = "Informe o início.";
    if (!TIME.test(s.quietHours.end)) e.quietEnd = "Informe o fim.";
    if (!e.quietStart && !e.quietEnd && s.quietHours.start === s.quietHours.end) e.quietEnd = "O fim precisa ser diferente do início.";
  }
  return e;
}

export const settingsEqual = (a: PersonalNotificationSettings, b: PersonalNotificationSettings) => JSON.stringify(a) === JSON.stringify(b);

const h = (t: string) => t.replace(":", "h").replace(/h00$/, "h");
/** "Das 22h às 8h (atravessa a meia-noite)" */
export function quietHoursSummary(start: string, end: string): string {
  const fmt = (t: string) => h(t).replace(/^0(\d)/, "$1");
  return `Das ${fmt(start)} às ${fmt(end)}${end < start ? " (atravessa a meia-noite)" : ""}`;
}

export type PreviewVariant = "individual" | "urgent" | "digest";
/** Payloads do screens §17.3. Com privacidade, o texto é genérico (o app controla o payload; o sistema pode esconder mais). */
export function notificationPreview(variant: PreviewVariant, lockscreenDetails: boolean): { title: string; body: string } {
  if (!lockscreenDetails) return { title: "Você tem um novo achado", body: "Abra o Achados para ver os detalhes." };
  if (variant === "urgent") return { title: "Só até 21h: delivery por R$ 49,90", body: "29% abaixo do normal. Entrega grátis." };
  if (variant === "digest") return { title: "3 achados para vocês", body: "Panelas, passagens e delivery com bons preços." };
  return { title: "Panelas Tramontina por R$ 289,90", body: "23% abaixo do normal na Havan Marília." };
}

const dayFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit", month: "long" });
const keyFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });

/** "Hoje, 03 de dezembro" / "Ontem, 02 de dezembro" / "28 de novembro" (fuso de Brasília). */
export function dayGroupLabel(d: Date, now: Date): string {
  const label = dayFmt.format(d);
  if (keyFmt.format(d) === keyFmt.format(now)) return `Hoje, ${label}`;
  if (keyFmt.format(d) === keyFmt.format(new Date(now.getTime() - 86_400_000))) return `Ontem, ${label}`;
  return label;
}

export function groupHistoryByDay(items: NotificationHistoryItem[], now: Date): { label: string; items: NotificationHistoryItem[] }[] {
  const out: { key: string; label: string; items: NotificationHistoryItem[] }[] = [];
  for (const it of [...items].sort((a, b) => b.sentAt.getTime() - a.sentAt.getTime())) {
    const key = keyFmt.format(it.sentAt);
    const g = out.find((x) => x.key === key);
    if (g) g.items.push(it);
    else out.push({ key, label: dayGroupLabel(it.sentAt, now), items: [it] });
  }
  return out.map(({ label, items }) => ({ label, items }));
}

export const NOTIFICATION_TYPE_LABEL = { individual: "Individual", urgent: "Urgente", digest: "Resumo" } as const;
/** "Enviada" = entregue ao serviço de push; nunca afirmamos que apareceu na tela sem sinal. */
export const DELIVERY_LABEL = { queued: "Na fila", sent: "Enviada", failed: "Falhou", opened: "Aberta", unknown: "Situação desconhecida" } as const;

/** "Hoje · 8h às 18h" */
export function digestPeriodLabel(start: Date, end: Date, now: Date): string {
  const hh = (d: Date) => h(formatTime(d)).replace(/^0(\d)/, "$1");
  const day = dayGroupLabel(end, now).split(",")[0]!;
  return `${day} · ${hh(start)} às ${hh(end)}`;
}

export function digestHeadline(n: number): string {
  return n === 1 ? "1 achado que vale a pena" : `${n} achados que valem a pena`;
}

/** Agrupa por categoria, na ordem em que aparecem; sem somar "economia potencial" (screens §12A). */
export function groupDigest(offers: OfferSummary[]): { categoryId: string; label: string; offers: OfferSummary[] }[] {
  const out: { categoryId: string; label: string; offers: OfferSummary[] }[] = [];
  for (const o of offers) {
    const g = out.find((x) => x.categoryId === o.categoryId);
    if (g) g.offers.push(o);
    else out.push({ categoryId: o.categoryId, label: o.categoryLabel, offers: [o] });
  }
  return out;
}

export function digestSubtitle(offers: OfferSummary[]): string[] {
  const cats = new Set(offers.map((o) => o.categoryId)).size;
  const both = offers.filter((o) => o.recipient === "both").length;
  const lines = [cats === 1 ? "Encontramos oportunidades em 1 categoria." : `Encontramos oportunidades em ${cats} categorias.`];
  if (both) lines.push(both === 1 ? "1 é para vocês dois." : `${both} são para vocês dois.`);
  return lines;
}
