import { log } from "./log.ts";

export const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export class HttpError extends Error {
  constructor(
    public status: number,
    public url: string,
    public blocked = false,
  ) {
    super(`HTTP ${status}${blocked ? " (bloqueado: anti-bot)" : ""} em ${new URL(url).host}`);
  }
}

const lastHit = new Map<string, number>();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface FetchOpts {
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  retries?: number;
  /** intervalo mínimo entre requisições ao mesmo host (educação com o servidor) */
  minIntervalMs?: number;
}

/** fetch com timeout, retries com backoff exponencial (429/5xx/rede) e espaçamento por host. */
export async function fetchRaw(url: string, o: FetchOpts = {}): Promise<Response> {
  const host = new URL(url).host;
  const retries = o.retries ?? 3;
  for (let attempt = 0; ; attempt++) {
    const wait = (lastHit.get(host) ?? 0) + (o.minIntervalMs ?? 800) - Date.now();
    if (wait > 0) await sleep(wait);
    lastHit.set(host, Date.now());
    try {
      const res = await fetch(url, {
        method: o.method ?? "GET",
        body: o.body,
        headers: { "User-Agent": USER_AGENT, "Accept-Language": "pt-BR,pt;q=0.9", ...o.headers },
        signal: AbortSignal.timeout(o.timeoutMs ?? 30_000),
        redirect: "follow",
      });
      if (res.ok) return res;
      const blocked =
        (res.status === 403 || res.status === 503) &&
        (res.headers.has("cf-ray") || res.headers.get("server")?.toLowerCase().includes("cloudflare") === true || res.headers.has("x-amzn-waf-action"));
      const retryable = res.status === 429 || (res.status >= 500 && !blocked);
      if (!retryable || attempt >= retries) throw new HttpError(res.status, url, blocked);
      const ra = Number(res.headers.get("retry-after"));
      await sleep(Number.isFinite(ra) && ra > 0 ? Math.min(ra * 1000, 60_000) : 1000 * 2 ** attempt + Math.random() * 500);
    } catch (e) {
      if (e instanceof HttpError) throw e;
      if (attempt >= retries) throw e;
      log("debug", "http retry", { host, attempt, error: (e as Error).name });
      await sleep(1000 * 2 ** attempt);
    }
  }
}

export async function fetchText(url: string, o: FetchOpts = {}): Promise<string> {
  return (await fetchRaw(url, o)).text();
}

export async function fetchJson<T = unknown>(url: string, o: FetchOpts = {}): Promise<T> {
  const res = await fetchRaw(url, { ...o, headers: { Accept: "application/json", ...o.headers } });
  return (await res.json()) as T;
}
