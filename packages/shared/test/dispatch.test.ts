import { describe, expect, it } from "vitest";
import { decideDelivery, inQuietHours, nextDigestAt, NotificationPrefs, quietEndsAt, localParts, digestText } from "../src/index.ts";

// Relógio simulado: horários em America/Sao_Paulo (UTC−3, sem horário de verão)
const at = (local: string) => new Date(`${local}-03:00`);
const prefs = (over: Partial<NotificationPrefs> = {}) =>
  NotificationPrefs.parse({ profile_id: "00000000-0000-4000-8000-000000000001", ...over });
const item = { urgent: false, score: 70, threshold: 60, watchId: "w1", categoryId: "c0000000-0000-4000-8000-000000000001" };
const zero = { sentToday: 0, urgentSentToday: 0 };

describe("horário silencioso", () => {
  it("janela que cruza a meia-noite", () => {
    const p = prefs();
    expect(inQuietHours(p, at("2026-12-03T23:30:00"))).toBe(true);
    expect(inQuietHours(p, at("2026-12-04T06:59:00"))).toBe(true);
    expect(inQuietHours(p, at("2026-12-04T07:00:00"))).toBe(false);
    expect(inQuietHours(p, at("2026-12-03T12:00:00"))).toBe(false);
  });
  it("fim do silêncio é o próximo 07:00 local", () => {
    expect(quietEndsAt(prefs(), at("2026-12-03T23:30:00")).toISOString()).toBe("2026-12-04T10:00:00.000Z");
    expect(quietEndsAt(prefs(), at("2026-12-04T02:00:00")).toISOString()).toBe("2026-12-04T10:00:00.000Z");
  });
  it("sem silêncio configurado", () => expect(inQuietHours(prefs({ quiet_start: null, quiet_end: null }), at("2026-12-03T23:30:00"))).toBe(false));
});

describe("decideDelivery", () => {
  it("instantâneo durante o dia envia", () => expect(decideDelivery(prefs(), item, zero, at("2026-12-03T14:00:00")).action).toBe("send"));

  it("instantâneo à noite agenda para o fim do silêncio", () => {
    const d = decideDelivery(prefs(), item, zero, at("2026-12-03T23:00:00"));
    expect(d.action).toBe("schedule");
    if (d.action === "schedule") expect(localParts(d.at).hh).toBe(7);
  });

  it("urgente ignora silêncio e modo resumo, mas respeita o limite absoluto", () => {
    const p = prefs({ mode: "digest_daily" });
    expect(decideDelivery(p, { ...item, urgent: true }, zero, at("2026-12-03T23:00:00")).action).toBe("send");
    expect(decideDelivery(p, { ...item, urgent: true }, { sentToday: 9, urgentSentToday: 5 }, at("2026-12-03T23:00:00")).action).toBe("digest");
  });

  it("limite diário manda para o resumo", () =>
    expect(decideDelivery(prefs({ daily_limit: 3 }), item, { sentToday: 3, urgentSentToday: 0 }, at("2026-12-03T14:00:00")).action).toBe("digest"));

  it("modos resumo e só urgentes", () => {
    expect(decideDelivery(prefs({ mode: "digest_hours" }), item, zero, at("2026-12-03T14:00:00")).action).toBe("digest");
    expect(decideDelivery(prefs({ mode: "urgent_only" }), item, zero, at("2026-12-03T14:00:00")).action).toBe("suppress");
  });

  it("silenciar categoria ou monitoramento", () => {
    expect(decideDelivery(prefs({ muted_category_ids: ["c0000000-0000-4000-8000-000000000001"] }), item, zero, at("2026-12-03T14:00:00")).action).toBe("suppress");
    expect(decideDelivery(prefs({ watch_overrides: { w1: { muted: true } } }), item, zero, at("2026-12-03T14:00:00")).action).toBe("suppress");
  });

  it("ajuste por monitoramento troca o modo", () =>
    expect(decideDelivery(prefs({ watch_overrides: { w1: { mode: "digest_daily" } } }), item, zero, at("2026-12-03T14:00:00")).action).toBe("digest"));

  it("limiar pessoal (feedback) filtra não-urgentes", () => {
    const p = prefs({ watch_overrides: { w1: { threshold_adjust: 15 } } });
    expect(decideDelivery(p, item, zero, at("2026-12-03T14:00:00")).action).toBe("suppress");
    expect(decideDelivery(p, { ...item, urgent: true }, zero, at("2026-12-03T14:00:00")).action).toBe("send");
  });
});

describe("nextDigestAt", () => {
  it("diário às 20:00", () => {
    const p = prefs({ mode: "digest_daily", digest_time: "20:00" });
    expect(nextDigestAt(p, at("2026-12-03T14:00:00")).toISOString()).toBe("2026-12-03T23:00:00.000Z");
    expect(nextDigestAt(p, at("2026-12-03T20:00:00")).toISOString()).toBe("2026-12-04T23:00:00.000Z");
  });
  it("a cada 4h, pulando o silêncio", () => {
    const p = prefs({ mode: "digest_hours", digest_every_hours: 4 });
    expect(localParts(nextDigestAt(p, at("2026-12-03T13:10:00"))).hh).toBe(16);
    // 20h → próximo slot 0h cai no silêncio → 07:00
    const n = nextDigestAt(p, at("2026-12-03T21:00:00"));
    expect(n.toISOString()).toBe("2026-12-04T10:00:00.000Z");
  });
});

describe("digestText", () => {
  it("resume em uma notificação", () => {
    const t = digestText(5, ["Air fryer", "TV 55", "Panelas", "Fone"]);
    expect(t.title).toBe("5 achados novos");
    expect(t.body.split("\n")).toHaveLength(4);
  });
});
