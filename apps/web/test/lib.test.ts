import { describe, expect, it } from "vitest";
import { cn } from "@/lib/cn";
import { formatAbsolute, formatRelative } from "@/lib/dates";
import { formatCents, parseBRLToCents, reaisToCents } from "@/lib/money";
import { resolveTheme } from "@/lib/theme";

describe("dinheiro em centavos", () => {
  it.each([
    ["350", 35000],
    ["350,5", 35050],
    ["1.200,00", 120000],
    ["1.200", 120000],
    ["289,90", 28990],
    ["", null],
    ["abc", null],
  ])("%s → %s", (i, o) => expect(parseBRLToCents(i)).toBe(o));
  it("formata em pt-BR", () => {
    expect(formatCents(28990)).toBe("R$ 289,90");
    expect(formatCents(115650)).toBe("R$ 1.156,50");
    expect(formatCents(35000, { symbol: false })).toBe("350,00");
  });
  it("desconhecido continua null (nunca zero)", () => {
    expect(reaisToCents(null)).toBeNull();
    expect(reaisToCents("376.50")).toBe(37650);
  });
});

describe("datas (America/Sao_Paulo)", () => {
  const now = new Date("2026-12-03T17:35:00Z"); // 14h35 em Brasília
  it("relativas", () => {
    expect(formatRelative(new Date(now.getTime() - 30_000), now)).toBe("Agora");
    expect(formatRelative(new Date(now.getTime() - 12 * 60_000), now)).toBe("Há 12 min");
    expect(formatRelative(new Date(now.getTime() - 2 * 3600_000), now)).toBe("Há 2 horas");
    expect(formatRelative(new Date("2026-12-02T20:00:00Z"), now)).toBe("Ontem");
    expect(formatRelative(new Date("2026-11-20T12:00:00Z"), now)).toBe("20/11/2026");
  });
  it("absolutas (para dados em cache)", () => {
    expect(formatAbsolute(new Date("2026-12-03T17:32:00Z"), now)).toBe("hoje às 14h32");
    expect(formatAbsolute(new Date("2026-11-20T21:00:00Z"), now)).toBe("20/11/2026 às 18h00");
  });
});

describe("utilitários", () => {
  it("cn não confunde estilo de texto com cor de texto", () => {
    expect(cn("text-caption text-text-secondary", "text-text-primary")).toBe("text-caption text-text-primary");
    expect(cn("text-caption", "text-h1")).toBe("text-h1");
  });
  it("tema", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("light", true)).toBe("light");
  });
});
