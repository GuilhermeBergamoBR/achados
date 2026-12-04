import { THEME_KEY } from "./theme";

/**
 * Ao sair da conta: apaga do aparelho os dados da casa (cache de consultas, rascunhos, dados de demonstração).
 * A preferência de tema é do aparelho, não da conta, e fica.
 */
export function clearPrivateData(storage: Storage = window.localStorage): string[] {
  const removed: string[] = [];
  for (let i = storage.length - 1; i >= 0; i--) {
    const k = storage.key(i);
    if (k && k.startsWith("achados") && k !== THEME_KEY) {
      storage.removeItem(k);
      removed.push(k);
    }
  }
  return removed;
}
