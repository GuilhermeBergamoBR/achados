/**
 * Teste de contrato: schemas Zod (packages/shared) × colunas do banco (migrations).
 * Se alguém mudar um lado sem o outro, quebra aqui.
 */
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { OfferInput, NotificationPrefs, Watch, CRITERIA_KINDS } from "@achados/shared";

const dir = new URL("../../../supabase/migrations/", import.meta.url);
const sql = readdirSync(dir).sort().map((f) => readFileSync(new URL(f, dir), "utf8")).join("\n");

function columns(table: string): Set<string> {
  const m = sql.match(new RegExp(String.raw`create table ${table} \(([\s\S]*?)\n\);`));
  if (!m?.[1]) throw new Error(`tabela ${table} não encontrada`);
  const cols = m[1]
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => /^[a-z_]+ /.test(l) && !/^(unique|primary|constraint|check)\b/.test(l))
    .map((l) => l.split(" ")[0]!);
  // colunas acrescentadas depois (alter table ... add column [if not exists] x)
  for (const st of sql.matchAll(new RegExp(String.raw`alter table ${table}\b([\s\S]*?);`, "g")))
    for (const c of st[1]!.matchAll(/add column (?:if not exists )?([a-z_]+)/g)) cols.push(c[1]!);
  return new Set(cols);
}

const enumValues = (name: string) => {
  const m = sql.match(new RegExp(String.raw`create type ${name} as enum \(([^)]*)\)`));
  return (m?.[1] ?? "").split(",").map((s) => s.trim().replace(/'/g, ""));
};

describe("contrato Zod × banco", () => {
  it("OfferInput → offers (exceto published_at, que não é persistido)", () => {
    const cols = columns("offers");
    const missing = Object.keys(OfferInput.shape).filter((k) => k !== "published_at" && !cols.has(k));
    expect(missing).toEqual([]);
  });

  it("Watch → watches", () => {
    const cols = columns("watches");
    expect(Object.keys(Watch.shape).filter((k) => !cols.has(k))).toEqual([]);
  });

  it("NotificationPrefs → notification_prefs (e vice-versa)", () => {
    const cols = columns("notification_prefs");
    const keys = Object.keys(NotificationPrefs.shape);
    expect(keys.filter((k) => !cols.has(k))).toEqual([]);
    expect([...cols].filter((c) => c !== "updated_at" && !keys.includes(c))).toEqual([]);
  });

  it("enums iguais", () => {
    expect(enumValues("notify_mode")).toEqual(NotificationPrefs.shape.mode.unwrap().options);
    expect(enumValues("sensitivity")).toEqual(Watch.shape.sensitivity.unwrap().options);
    expect(enumValues("offer_condition")).toEqual(OfferInput.shape.condition.unwrap().options);
  });

  it("todo criteria_kind usado nos seeds tem schema", () => {
    const kinds = [...sql.matchAll(/'(common|flight|package|hotel|delivery|grocery|[a-z_]+)', \d+\)/g)].map((m) => m[1]);
    for (const k of new Set(kinds)) expect(CRITERIA_KINDS).toContain(k);
  });
});
