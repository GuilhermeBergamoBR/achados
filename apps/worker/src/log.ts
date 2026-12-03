/** Logs estruturados (1 JSON por linha) com redação de segredos. */
type Level = "debug" | "info" | "warn" | "error";
const SECRET_KEY = /(key|token|secret|authorization|password|p256dh|auth$|cookie)/i;
const SECRET_VALUE = /(sk-ant-[\w-]+|apify_api_\w+|eyJ[\w-]{20,}\.[\w-]+\.[\w-]+|gh[pous]_\w{20,}|github_pat_\w+)/g;

function redact(v: unknown, depth = 0): unknown {
  if (depth > 4) return "[…]";
  if (typeof v === "string") return v.replace(SECRET_VALUE, "[redacted]").slice(0, 2000);
  if (Array.isArray(v)) return v.slice(0, 50).map((x) => redact(x, depth + 1));
  if (v && typeof v === "object") {
    if (v instanceof Error) return { name: v.name, message: redact(v.message, depth + 1) };
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, SECRET_KEY.test(k) ? "[redacted]" : redact(x, depth + 1)]));
  }
  return v;
}

const minLevel: Level = (process.env.LOG_LEVEL as Level) ?? "info";
const order: Record<Level, number> = { debug: 0, info: 1, warn: 2, error: 3 };

export function log(level: Level, msg: string, fields: Record<string, unknown> = {}): void {
  if (order[level] < order[minLevel]) return;
  const line = JSON.stringify({ ts: new Date().toISOString(), level, msg, ...(redact(fields) as object) });
  (level === "error" || level === "warn" ? process.stderr : process.stdout).write(line + "\n");
}

export const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e)).replace(SECRET_VALUE, "[redacted]").slice(0, 500);
