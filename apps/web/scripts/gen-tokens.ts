/**
 * design/tokens.json (fonte da verdade visual) → src/styles/tokens.css
 *  - cores claro/escuro como --app-{token} em :root/[data-theme]
 *  - @theme inline expõe ao Tailwind v4: bg-surface, text-text-primary, text-h1, rounded-lg, shadow-md...
 * Rodado automaticamente antes de dev/build; o teste tokens.test.ts falha se o CSS estiver desatualizado.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const TOKENS_PATH = fileURLToPath(new URL("../../../design/tokens.json", import.meta.url));
export const OUT_PATH = fileURLToPath(new URL("../src/styles/tokens.css", import.meta.url));

interface TextStyle {
  size: string;
  "line-height": string;
  weight: number;
  tracking?: string;
  numeric?: string;
}
interface Tokens {
  colors: { light: Record<string, string>; dark: Record<string, string> };
  typography: { styles: Record<string, TextStyle> };
  radius: Record<string, string>;
  shadow: { light: Record<string, string>; dark: Record<string, string> };
  motion: { duration: Record<string, string>; easing: Record<string, string>; "press-scale": number };
  layout: Record<string, string | number>;
  "z-index": Record<string, number>;
}

export function generate(tokens: Tokens): string {
  const L: string[] = [];
  const block = (sel: string, theme: "light" | "dark") => {
    L.push(`${sel} {`);
    L.push(`  color-scheme: ${theme};`);
    for (const [k, v] of Object.entries(tokens.colors[theme])) L.push(`  --app-${k}: ${v};`);
    for (const [k, v] of Object.entries(tokens.shadow[theme])) L.push(`  --app-shadow-${k}: ${v};`);
    L.push("}");
  };
  L.push("/* GERADO por apps/web/scripts/gen-tokens.ts a partir de design/tokens.json. Não edite à mão. */");
  block(':root, [data-theme="light"]', "light");
  block('[data-theme="dark"]', "dark");
  // sem JS (o script de tema não rodou): segue o sistema
  L.push("@media (prefers-color-scheme: dark) {");
  L.push("  :root:not([data-theme]) {");
  L.push("    color-scheme: dark;");
  for (const [k, v] of Object.entries(tokens.colors.dark)) L.push(`    --app-${k}: ${v};`);
  for (const [k, v] of Object.entries(tokens.shadow.dark)) L.push(`    --app-shadow-${k}: ${v};`);
  L.push("  }");
  L.push("}");

  L.push(":root {");
  for (const [k, v] of Object.entries(tokens.motion.duration)) L.push(`  --app-duration-${k}: ${v};`);
  for (const [k, v] of Object.entries(tokens.motion.easing)) L.push(`  --app-ease-${k}: ${v};`);
  L.push(`  --app-press-scale: ${tokens.motion["press-scale"]};`);
  for (const [k, v] of Object.entries(tokens.layout)) L.push(`  --app-${k}: ${v};`);
  for (const [k, v] of Object.entries(tokens["z-index"])) L.push(`  --app-z-${k}: ${v};`);
  L.push("}");
  L.push("@media (prefers-reduced-motion: reduce) {");
  L.push("  :root {");
  for (const k of Object.keys(tokens.motion.duration)) L.push(`    --app-duration-${k}: 0ms;`);
  L.push("    --app-press-scale: 1;");
  L.push("  }");
  L.push("}");

  L.push("@theme inline {");
  for (const k of Object.keys(tokens.colors.light)) L.push(`  --color-${k}: var(--app-${k});`);
  L.push('  --font-sans: var(--font-jakarta), "Plus Jakarta Sans", system-ui, sans-serif;');
  for (const [k, s] of Object.entries(tokens.typography.styles)) {
    L.push(`  --text-${k}: ${s.size};`);
    L.push(`  --text-${k}--line-height: ${s["line-height"]};`);
    L.push(`  --text-${k}--font-weight: ${s.weight};`);
    if (s.tracking) L.push(`  --text-${k}--letter-spacing: ${s.tracking};`);
  }
  for (const [k, v] of Object.entries(tokens.radius)) L.push(`  --radius-${k}: ${v};`);
  for (const k of Object.keys(tokens.shadow.light)) L.push(`  --shadow-${k}: var(--app-shadow-${k});`);
  for (const k of Object.keys(tokens.motion.easing)) L.push(`  --ease-${k}: var(--app-ease-${k});`);
  L.push("}");
  return L.join("\n") + "\n";
}

export function readTokens(): Tokens {
  return JSON.parse(readFileSync(TOKENS_PATH, "utf8")) as Tokens;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  writeFileSync(OUT_PATH, generate(readTokens()));
  console.log("tokens.css gerado");
}
