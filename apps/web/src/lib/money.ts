/** Dinheiro na UI sempre em centavos inteiros; desconhecido = null (nunca zero falso). */

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const plain = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatCents(cents: number, opts: { symbol?: boolean } = {}): string {
  const v = cents / 100;
  // Intl usa espaço não separável entre "R$" e o número; normalizamos para espaço comum em testes/leitores
  return (opts.symbol === false ? plain.format(v) : brl.format(v)).replace(/ /g, " ");
}

/** "1.200,50" → 120050 · "350" → 35000 · "350,5" → 35050 · "" → null */
export function parseBRLToCents(input: string): number | null {
  const s = input.trim();
  if (!s) return null;
  let normalized: string;
  if (s.includes(",")) normalized = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) normalized = s.replace(/\./g, "");
  else normalized = s;
  const n = Number(normalized);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

/** Converte reais do banco (numeric, pode vir como string) para centavos. */
export const reaisToCents = (v: number | string | null | undefined): number | null =>
  v === null || v === undefined || v === "" ? null : Math.round(Number(v) * 100);
