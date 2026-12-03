// @vitest-environment node
/**
 * Tokens: o CSS gerado está em dia com design/tokens.json, e os pares de cor usados para TEXTO
 * e elementos de interface atendem ao contraste WCAG 2.2 AA nos dois temas.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generate, OUT_PATH, readTokens } from "../scripts/gen-tokens";

const tokens = readTokens();

function lum(hex: string): number {
  const h = hex.replace("#", "").slice(0, 6);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

// [texto/elemento, fundo, mínimo]
const PAIRS: [string, string, number][] = [
  ...["text-primary", "text-secondary", "text-tertiary"].flatMap((t) =>
    ["background", "surface", "surface-muted", "surface-raised"].map((bg) => [t, bg, 4.5] as [string, string, number]),
  ),
  // sobre surface-selected só text-primary/secondary: text-tertiary dá 4,29:1 no tema claro (ver regra abaixo)
  ["text-primary", "surface-selected", 4.5],
  ["text-secondary", "surface-selected", 4.5],
  ["text-primary", "primary-soft", 4.5],
  ["text-secondary", "primary-soft", 4.5],
  ["on-primary", "primary", 4.5],
  ["on-primary", "primary-hover", 4.5],
  ["primary", "background", 4.5],
  ["primary", "surface", 4.5],
  ["primary", "primary-soft", 4.5],
  ["success", "success-soft", 4.5],
  ["warning", "warning-soft", 4.5],
  ["danger", "danger-soft", 4.5],
  ["info", "info-soft", 4.5],
  ["persona-self", "persona-self-soft", 4.5],
  ["persona-partner", "persona-partner-soft", 4.5],
  ["persona-both", "persona-both-soft", 4.5],
  ["warning", "surface", 4.5],
  ["danger", "surface", 4.5],
  // componentes de interface (bordas de campos, foco, gráfico): 3:1
  ["border-strong", "surface", 3],
  ["border-strong", "background", 3],
  ["focus", "background", 3],
  ["focus", "surface", 3],
  ["chart-price", "surface", 3],
  ["chart-reference", "surface", 3],
];

describe("tokens", () => {
  it("regra de uso: text-tertiary NÃO é usado sobre surface-selected (contraste insuficiente no claro)", () => {
    expect(contrast(tokens.colors.light["text-tertiary"]!, tokens.colors.light["surface-selected"]!)).toBeLessThan(4.5);
  });

  it("tokens.css está em dia com design/tokens.json (rode pnpm tokens)", () => {
    expect(readFileSync(OUT_PATH, "utf8")).toBe(generate(tokens));
  });

  for (const theme of ["light", "dark"] as const) {
    it.each(PAIRS)(`${theme}: %s sobre %s ≥ %d:1`, (fg, bg, min) => {
      const c = tokens.colors[theme];
      expect(c[fg], fg).toBeDefined();
      expect(c[bg], bg).toBeDefined();
      expect(contrast(c[fg]!, c[bg]!)).toBeGreaterThanOrEqual(min);
    });
  }
});
