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
    expect(inQuietHours(p, at("2026-12-04T07:59:00"))).toBe(true);
    expect(inQuietHours(p, at("2026-12-04T08:00:00"))).toBe(false);
    expect(inQuietHours(p, at("2026-12-03T12:00:00"))).toBe(false);
  });
  it("fim do silêncio é o próximo 08:00 local (padrão do design 22–08)", () => {
    expect(quietEndsAt(prefs(), at("2026-12-03T23:30:00")).toISOString()).toBe("2026-12-04T11:00:00.000Z");
    expect(quietEndsAt(prefs(), at("2026-12-04T02:00:00")).toISOString()).toBe("2026-12-04T11:00:00.000Z");
  });
  it("sem silêncio configurado", () => expect(inQuietHours(prefs({ quiet_start: null, quiet_end: null }), at("2026-12-03T23:30:00"))).toBe(false));
});

describe("decideDelivery", () => {
  it("instantâneo durante o dia envia", () => expect(decideDelivery(prefs(), item, zero, at("2026-12-03T14:00:00")).action).toBe("send"));

  it("instantâneo à noite agenda para o fim do silêncio", () => {
    const d = decideDelivery(prefs(), item, zero, at("2026-12-03T23:00:00"));
    expect(d.action).toBe("schedule");
    if (d.action === "schedule") expect(localParts(d.at).hh).toBe(8);
  });

  it("urgente ignora o modo resumo, mas só fura o silêncio com opt-in (decisão 1)", () => {
    const p = prefs({ mode: "digest_daily" });
    expect(decideDelivery(p, { ...item, urgent: true }, zero, at("2026-12-03T15:00:00")).action).toBe("send");
    const night = decideDelivery(p, { ...item, urgent: true }, zero, at("2026-12-03T23:00:00"));
    expect(night.action).toBe("schedule");
    expect(decideDelivery(prefs({ mode: "digest_daily", allow_urgent_in_quiet: true }), { ...item, urgent: true }, zero, at("2026-12-03T23:00:00")).action).toBe("send");
    expect(decideDelivery(p, { ...item, urgent: true }, { sentToday: 4, urgentSentToday: 5 }, at("2026-12-03T15:00:00")).action).toBe("digest");
  });

  it("o limite diário (padrão 5) vale também para urgentes; sem limite = null", () => {
    expect(prefs().daily_limit).toBe(5);
    expect(decideDelivery(prefs(), { ...item, urgent: true }, { sentToday: 5, urgentSentToday: 0 }, at("2026-12-03T15:00:00")).action).toBe("digest");
    expect(decideDelivery(prefs({ daily_limit: null }), item, { sentToday: 40, urgentSentToday: 0 }, at("2026-12-03T15:00:00")).action).toBe("send");
  });

  it("notificações desligadas: só no app", () =>
    expect(decideDelivery(prefs({ enabled: false }), { ...item, urgent: true }, zero, at("2026-12-03T15:00:00")).action).toBe("suppress"));

  it("horário silencioso desligado não agenda", () =>
    expect(decideDelivery(prefs({ quiet_enabled: false }), item, zero, at("2026-12-03T23:30:00")).action).toBe("send"));

  it("frequência do monitoramento × da pessoa: vale a mais restritiva", () => {
    const now = at("2026-12-03T14:10:00");
    const daily = decideDelivery(prefs(), { ...item, monitor: { frequency: "daily", daily_time: "18:00" } }, zero, now);
    expect(daily.action).toBe("digest");
    if (daily.action === "digest") expect(localParts(daily.dueAt).hh).toBe(18);
    const every2 = decideDelivery(prefs(), { ...item, monitor: { frequency: "interval", interval_hours: 2 } }, zero, now);
    if (every2.action === "digest") expect(localParts(every2.dueAt).hh).toBe(16);
    else throw new Error("esperava resumo");
    // pessoa em "só urgentes" vence o monitoramento instantâneo
    expect(decideDelivery(prefs({ mode: "urgent_only" }), { ...item, monitor: { frequency: "instant" } }, zero, now).action).toBe("suppress");
    // monitoramento "só urgentes" vence a pessoa instantânea
    expect(decideDelivery(prefs(), { ...item, monitor: { frequency: "urgent_only" } }, zero, now).action).toBe("suppress");
    // pessoa a cada 4h × monitor a cada 2h → 4h
    const p4 = decideDelivery(prefs({ mode: "digest_hours", digest_every_hours: 4 }), { ...item, monitor: { frequency: "interval", interval_hours: 2 } }, zero, now);
    if (p4.action === "digest") expect(localParts(p4.dueAt).hh).toBe(16);
  });

  it("limite diário do próprio monitoramento", () => {
    const d = decideDelivery(prefs(), { ...item, monitor: { frequency: "instant", daily_limit: 2 } }, { sentToday: 2, urgentSentToday: 0, watchSentToday: 2 }, at("2026-12-03T14:00:00"));
    expect(d.action).toBe("digest");
    if (d.action === "digest") expect(localParts(d.dueAt).hh).toBe(20); // resumo no horário da pessoa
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
    // 20h → próximo slot 0h cai no silêncio → 08:00
    const n = nextDigestAt(p, at("2026-12-03T21:00:00"));
    expect(n.toISOString()).toBe("2026-12-04T11:00:00.000Z");
  });
});

describe("digestText", () => {
  it("resume em uma notificação", () => {
    const t = digestText(5, ["Air fryer", "TV 55", "Panelas", "Fone"]);
    expect(t.title).toBe("5 achados novos");
    expect(t.body.split("\n")).toHaveLength(4);
  });
});
