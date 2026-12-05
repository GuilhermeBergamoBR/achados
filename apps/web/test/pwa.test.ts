import { describe, expect, it } from "vitest";
import { clickTarget, internalPath, notificationFor, parsePayload } from "@/lib/sw-logic";
import { PUSH_ENDPOINT_KEY, rememberEndpoint, syncAction, urlB64ToUint8 } from "@/lib/push-sync";

const O = "https://achados-rho.vercel.app";

describe("service worker: notificação", () => {
  it("monta a notificação do achado com ações 👍/👎 e dados para o toque", () => {
    const { title, options } = notificationFor({ title: "Air fryer por R$ 349", body: "Havan", url: "/achados/abc?n=1", tag: "m-1", urgent: true, image: "https://img/x.jpg", actions: [{ action: "up", title: "👍" }, { action: "down", title: "👎" }, { action: "x", title: "?" }] });
    expect(title).toBe("Air fryer por R$ 349");
    expect(options).toMatchObject({ body: "Havan", tag: "m-1", renotify: true, requireInteraction: true, image: "https://img/x.jpg", data: { url: "/achados/abc?n=1" } });
    expect(options.actions?.map((a) => a.action)).toEqual(["up", "down"]);
  });
  it("sem título/ações (iOS, texto privado) usa padrões seguros", () => {
    const { title, options } = notificationFor({ body: "Novo achado para você." });
    expect(title).toBe("Achados");
    expect(options.actions).toBeUndefined();
    expect(options.renotify).toBe(false);
    expect(options.data).toMatchObject({ url: "/achados" });
  });
  it("payload que não é JSON vira texto", () => {
    expect(parsePayload(() => { throw new Error("x"); }, () => "oi")).toEqual({ title: "Achados", body: "oi" });
  });
});

describe("service worker: toque na notificação", () => {
  it("abre o achado certo e nunca um site externo", () => {
    expect(clickTarget("/achados/abc?n=9", "", O)).toBe("/achados/abc?n=9");
    expect(clickTarget(`${O}/achados/abc`, "", O)).toBe("/achados/abc");
    expect(clickTarget("https://evil.example/achados/abc", "", O)).toBe("/achados");
    expect(internalPath("//evil.example/x", O)).toBe("/achados");
    expect(clickTarget(undefined, "", O)).toBe("/achados");
  });
  it("👍/👎 levam o feedback para o detalhe", () => {
    expect(clickTarget("/achados/abc?n=9", "up", O)).toBe("/achados/abc?n=9&fb=like");
    expect(clickTarget("/achados/abc", "down", O)).toBe("/achados/abc?fb=dislike");
  });
});

describe("ressincronização da inscrição", () => {
  it("respeita quem desconectou e só age quando algo mudou", () => {
    expect(syncAction(null, "https://push/a", "granted")).toBe("none"); // nunca conectado por aqui
    expect(syncAction("https://push/a", "https://push/a", "granted")).toBe("none"); // igual: não reativa
    expect(syncAction("https://push/a", "https://push/b", "granted")).toBe("register"); // renovada
    expect(syncAction("https://push/a", null, "granted")).toBe("resubscribe"); // o sistema limpou
    expect(syncAction("https://push/a", null, "denied")).toBe("none");
  });
  it("lembra e esquece o endpoint", () => {
    const m = new Map<string, string>();
    const st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage;
    rememberEndpoint("https://push/a", st);
    expect(m.get(PUSH_ENDPOINT_KEY)).toBe("https://push/a");
    rememberEndpoint(null, st);
    expect(m.has(PUSH_ENDPOINT_KEY)).toBe(false);
    expect(PUSH_ENDPOINT_KEY.startsWith("achados")).toBe(true); // sair da conta apaga (clearPrivateData)
  });
  it("decodifica a chave VAPID", () => {
    expect(Array.from(urlB64ToUint8("AQID_-8"))).toEqual([1, 2, 3, 255, 239]);
  });
});

describe("serviços sob demanda", () => {
  it("carrega uma vez, delega as chamadas e nunca parece uma Promise", async () => {
    const { lazyServices } = await import("@/services/lazy");
    let loads = 0;
    const s = lazyServices(async () => {
      loads++;
      return { offers: { feed: async (x: number) => x * 2 } } as never;
    });
    expect((s as unknown as { then?: unknown }).then).toBeUndefined();
    expect((s.offers as unknown as { then?: unknown }).then).toBeUndefined();
    expect(await (s.offers.feed as unknown as (x: number) => Promise<number>)(21)).toBe(42);
    await (s.offers.feed as unknown as (x: number) => Promise<number>)(1);
    expect(loads).toBe(1);
  });
});
