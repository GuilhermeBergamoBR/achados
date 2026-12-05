import type { Services } from "./types";

/**
 * Serviços carregados sob demanda (desempenho): a implementação (Supabase ou mock, com Zod e dados de
 * demonstração) sai do pacote inicial e é baixada em paralelo, logo na abertura. Todo método dos
 * serviços é assíncrono, então cada chamada só espera o carregamento e delega.
 */
export function lazyServices(load: () => Promise<Services>): Services {
  let impl: Promise<Services> | null = null;
  const get = () => (impl ??= load());
  if (typeof window !== "undefined") void get();
  const namespaces = new Map<string, unknown>();
  return new Proxy({} as Services, {
    get(_, ns) {
      if (typeof ns !== "string" || ns === "then") return undefined; // nunca parecer uma Promise
      if (!namespaces.has(ns)) {
        namespaces.set(
          ns,
          new Proxy({}, {
            get(__, method) {
              if (typeof method !== "string" || method === "then") return undefined;
              return (...args: unknown[]) =>
                get().then((s) => (s[ns as keyof Services] as unknown as Record<string, (...a: unknown[]) => unknown>)[method]!(...args));
            },
          }),
        );
      }
      return namespaces.get(ns);
    },
  });
}
