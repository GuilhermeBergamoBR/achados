"use client";

/**
 * Hooks de dados por tela. Chaves centralizadas em `keys`; mutações invalidam o que mudou.
 * Feedback é otimista com rollback (components.md §10); criar/editar/excluir monitores só
 * confirma depois do servidor.
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CategorySchema, FeedbackValue, FeedFilters, LessLikeThisReason, MonitorDraft, OfferDetail, PersonalNotificationSettings } from "@/domain/types";
import { useServices } from "@/services/provider";

export const keys = {
  session: ["session"] as const,
  feed: (f: FeedFilters) => ["offers", "feed", f] as const,
  offer: (id: string) => ["offers", "detail", id] as const,
  monitors: ["monitors", "list"] as const,
  monitor: (id: string) => ["monitors", "detail", id] as const,
  stores: ["stores", "list"] as const,
  store: (id: string) => ["stores", "detail", id] as const,
  siteTest: (id: string) => ["stores", "test", id] as const,
  categories: ["categories"] as const,
  settings: ["notifications", "settings"] as const,
  history: (f: string) => ["notifications", "history", f] as const,
  digest: (id: string) => ["notifications", "digest", id] as const,
  devices: ["household", "devices"] as const,
  health: ["health"] as const,
};

// ---------------------------------------------------------------- sessão
export function useSession() {
  const s = useServices();
  return useQuery({ queryKey: keys.session, queryFn: () => s.session.current(), staleTime: 5 * 60_000 });
}

// ---------------------------------------------------------------- achados
export function useFeed(filters: FeedFilters) {
  const s = useServices();
  return useInfiniteQuery({
    queryKey: keys.feed(filters),
    queryFn: ({ pageParam }) => s.offers.feed(filters, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
  });
}

export function useOffer(id: string) {
  const s = useServices();
  return useQuery({ queryKey: keys.offer(id), queryFn: () => s.offers.get(id) });
}

export function useSetFeedback(id: string) {
  const s = useServices();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (value: FeedbackValue | null) => s.offers.setFeedback(id, value),
    onMutate: async (value) => {
      await qc.cancelQueries({ queryKey: keys.offer(id) });
      const prev = qc.getQueryData<OfferDetail>(keys.offer(id));
      if (prev) qc.setQueryData<OfferDetail>(keys.offer(id), { ...prev, myFeedback: value });
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(keys.offer(id), ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.offer(id) }),
  });
}

export function useLessLikeThis(id: string) {
  const s = useServices();
  return useMutation({ mutationFn: (reason: LessLikeThisReason) => s.offers.lessLikeThis(id, reason) });
}

export function useMarkOpened() {
  const s = useServices();
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => s.offers.markOpened(id), onSuccess: () => qc.invalidateQueries({ queryKey: ["offers", "feed"] }) });
}

// ---------------------------------------------------------------- monitoramentos
export function useMonitors() {
  const s = useServices();
  return useQuery({ queryKey: keys.monitors, queryFn: () => s.monitors.list() });
}

export function useMonitor(id: string | null) {
  const s = useServices();
  return useQuery({ queryKey: keys.monitor(id ?? "-"), queryFn: () => s.monitors.get(id!), enabled: !!id });
}

export function useMonitorMutations() {
  const s = useServices();
  const qc = useQueryClient();
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["monitors"] }), qc.invalidateQueries({ queryKey: ["offers"] }), qc.invalidateQueries({ queryKey: keys.categories })]);
  return {
    create: useMutation({ mutationFn: (d: MonitorDraft) => s.monitors.create(d), onSuccess: refresh }),
    update: useMutation({ mutationFn: ({ id, draft }: { id: string; draft: MonitorDraft }) => s.monitors.update(id, draft), onSuccess: refresh }),
    setPaused: useMutation({ mutationFn: ({ id, paused }: { id: string; paused: boolean }) => s.monitors.setPaused(id, paused), onSuccess: refresh }),
    muteForMe: useMutation({ mutationFn: ({ id, muted }: { id: string; muted: boolean }) => s.monitors.muteForMe(id, muted) }),
    archive: useMutation({ mutationFn: (id: string) => s.monitors.archive(id), onSuccess: refresh }),
    interpret: useMutation({ mutationFn: ({ text, schema }: { text: string; schema: CategorySchema }) => s.monitors.interpret(text, schema) }),
  };
}

// ---------------------------------------------------------------- lojas
export function useStores() {
  const s = useServices();
  return useQuery({ queryKey: keys.stores, queryFn: () => s.stores.list() });
}

export function useStore(id: string) {
  const s = useServices();
  return useQuery({ queryKey: keys.store(id), queryFn: () => s.stores.get(id) });
}

/** Acompanha o teste de site até terminar (o real vem pelo Realtime no inc. 7; aqui, polling). */
export function useSiteTest(id: string | null) {
  const s = useServices();
  return useQuery({
    queryKey: keys.siteTest(id ?? "-"),
    queryFn: () => s.stores.getSiteTest(id!),
    enabled: !!id,
    refetchInterval: (q) => (q.state.data && (q.state.data.stage === "complete" || q.state.data.stage === "failed") ? false : 600),
    gcTime: 0,
  });
}

export function useStoreMutations() {
  const s = useServices();
  const qc = useQueryClient();
  return {
    startTest: useMutation({ mutationFn: (url: string) => s.stores.startSiteTest(url) }),
    save: useMutation({ mutationFn: (testId: string) => s.stores.saveSite(testId), onSuccess: () => qc.invalidateQueries({ queryKey: ["stores"] }) }),
    remove: useMutation({ mutationFn: (id: string) => s.stores.remove(id), onSuccess: () => qc.invalidateQueries({ queryKey: ["stores"] }) }),
  };
}

// ---------------------------------------------------------------- categorias
export function useCategories() {
  const s = useServices();
  return useQuery({ queryKey: keys.categories, queryFn: () => s.categories.tree() });
}

// ---------------------------------------------------------------- notificações
export function useNotificationSettings() {
  const s = useServices();
  return useQuery({ queryKey: keys.settings, queryFn: () => s.notifications.getSettings() });
}

export function useSaveNotificationSettings() {
  const s = useServices();
  const qc = useQueryClient();
  return useMutation({ mutationFn: (v: PersonalNotificationSettings) => s.notifications.saveSettings(v), onSuccess: (v) => qc.setQueryData(keys.settings, v) });
}

export function useNotificationHistory(filter: "all" | "individual" | "urgent" | "digest") {
  const s = useServices();
  return useQuery({ queryKey: keys.history(filter), queryFn: () => s.notifications.history(filter) });
}

export function useDigest(id: string) {
  const s = useServices();
  return useQuery({ queryKey: keys.digest(id), queryFn: () => s.notifications.digest(id) });
}

// ---------------------------------------------------------------- casa e saúde
export function useDevices() {
  const s = useServices();
  return useQuery({ queryKey: keys.devices, queryFn: () => s.household.devices() });
}

export function useHealth() {
  const s = useServices();
  return useQuery({ queryKey: keys.health, queryFn: () => s.health.overview(), refetchInterval: 60_000 });
}
