/** Datas em pt-BR, fuso America/Sao_Paulo. */
export const TZ = "America/Sao_Paulo";

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, ...opts });
const dayKey = (d: Date) => fmt({ year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/** dd/MM/yyyy */
export const formatDate = (d: Date) => dayKey(d);
/** dd/MM */
export const formatDayMonth = (d: Date) => fmt({ day: "2-digit", month: "2-digit" }).format(d);
/** HH:mm */
export const formatTime = (d: Date) => fmt({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
/** "hoje às 14h32" / "ontem às 09h10" / "20/11/2026 às 18h00" (absoluto, para dados em cache) */
export function formatAbsolute(d: Date, now = new Date()): string {
  const t = formatTime(d).replace(":", "h");
  if (dayKey(d) === dayKey(now)) return `hoje às ${t}`;
  if (dayKey(d) === dayKey(new Date(now.getTime() - 86_400_000))) return `ontem às ${t}`;
  return `${formatDate(d)} às ${t}`;
}

/** "Agora", "Há 12 min", "Há 2 horas", "Ontem", "Há 3 dias", "20/11/2026" */
export function formatRelative(d: Date, now = new Date()): string {
  const s = Math.max(0, (now.getTime() - d.getTime()) / 1000);
  if (s < 60) return "Agora";
  const m = Math.floor(s / 60);
  if (m < 60) return `Há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24 && dayKey(d) === dayKey(now)) return h === 1 ? "Há 1 hora" : `Há ${h} horas`;
  if (dayKey(d) === dayKey(new Date(now.getTime() - 86_400_000))) return "Ontem";
  const days = Math.floor(h / 24);
  if (days < 7) return `Há ${Math.max(days, 2)} dias`;
  return formatDate(d);
}
