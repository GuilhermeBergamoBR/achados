/**
 * Implementação MOCK das portas (inc. 2–5). Dados ilustrativos de fixtures.ts; mutações persistem
 * no localStorage do aparelho (para a demonstração sobreviver a recarregar). Simula latência e os
 * estados carregando/erro/vazio/offline pela chave de simulação.
 */
import { categoryLabel, CATEGORY_TREE, findSubcategory, treeFromNodes } from "@/domain/categories";
import { interpretText } from "@/domain/interpret";
import { criteriaSummary, deriveMonitorStatus } from "@/domain/monitors";
import { filterOffers, sortOffers } from "@/domain/offers";
import type {
  CategoryNode,
  Device,
  FeedbackValue,
  Monitor,
  MonitorDraft,
  OfferDetail,
  OfferSummary,
  PersonalNotificationSettings,
  RootCategoryId,
  SiteTest,
  SiteTestStage,
  Store,
} from "@/domain/types";
import { checkSiteUrl } from "@/domain/urls";
import { readSimulation, type SimulationState } from "../simulation";
import { NotAvailableError, NotFoundError, OfflineError, ServiceError, type Services } from "../types";
import * as fx from "./fixtures";

export interface MockOptions {
  /** latência simulada (ms); 0 nos testes */
  latencyMs?: number;
  now?: () => Date;
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;
  simulation?: () => SimulationState;
}

interface Persisted {
  v: 1;
  monitors?: Monitor[];
  feedback?: Record<string, FeedbackValue | null>;
  opened?: string[];
  lessLikeThis?: { id: string; reason: string }[];
  mutedForMe?: string[];
  settings?: PersonalNotificationSettings;
  customStores?: Store[];
  devices?: Device[];
  invite?: { email: string; sentAt: string } | null;
  historyRead?: boolean;
  readNotifications?: string[];
  /** árvore inteira (raízes com filhos), sem contagens; nasce da árvore do design */
  categories?: CategoryNode[];
  householdName?: string;
  rechecks?: Record<string, string>;
}

const STORAGE_KEY = "achados-mock-v1";
const PAGE_SIZE = 20;
/** duração de cada etapa do teste de site no mock (ms) */
const STAGE_MS = 900;
const STAGES: SiteTestStage[] = ["validating_url", "connecting", "detecting_offers", "building_preview"];

/** Revive datas serializadas no localStorage. */
function reviveDates<T>(x: T): T {
  return JSON.parse(JSON.stringify(x), (_k, v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v) ? new Date(v) : v)) as T;
}

export function createMockServices(opts: MockOptions = {}): Services {
  const latency = opts.latencyMs ?? 350;
  const now = opts.now ?? (() => new Date());
  const storage = opts.storage === undefined ? (typeof window !== "undefined" ? window.localStorage : null) : opts.storage;
  const simulation = opts.simulation ?? readSimulation;

  // ---------------- estado
  let state: Persisted = { v: 1 };
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (raw) state = reviveDates(JSON.parse(raw) as Persisted);
  } catch {
    state = { v: 1 };
  }
  const save = () => {
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* armazenamento cheio/bloqueado: vale só nesta sessão */
    }
  };
  const siteTests = new Map<string, { test: SiteTest; startedAt: number; outcome: "ok" | string }>();

  const allStores = (): Store[] => {
    const base = fx.stores(now()).concat(state.customStores ?? []);
    const mons = monitorsNow();
    return base.map((s) => ({ ...s, monitorsUsing: mons.filter((m) => !m.archivedAt && m.storeIds.includes(s.id)).map((m) => ({ id: m.id, name: m.name })) }));
  };
  function monitorsNow(): Monitor[] {
    return state.monitors ?? fx.monitors(now());
  }
  const categoriesNow = (): CategoryNode[] => structuredClone(state.categories ?? fx.categoryTree({}));
  const saveCategories = (tree: CategoryNode[]) => {
    state.categories = tree.map((c) => ({ ...c, monitorCount: 0, children: c.children.map((x) => ({ ...x, monitorCount: 0 })) }));
    save();
  };
  function locate(tree: CategoryNode[], id: string): { node: CategoryNode; parent: CategoryNode | null } | null {
    for (const root of tree) {
      if (root.id === id) return { node: root, parent: null };
      const child = root.children.find((c) => c.id === id);
      if (child) return { node: child, parent: root };
    }
    return null;
  }
  function treeWithCounts(): CategoryNode[] {
    const counts: Record<string, number> = {};
    for (const m of monitorsNow().filter((x) => !x.archivedAt)) counts[m.subcategoryId] = (counts[m.subcategoryId] ?? 0) + 1;
    return categoriesNow().map((root) => {
      const children = root.children.map((c) => ({ ...c, monitorCount: counts[c.id] ?? 0 }));
      return { ...root, children, monitorCount: children.reduce((a, c) => a + c.monitorCount, 0) };
    });
  }
  const offersNow = (): OfferDetail[] =>
    fx.offers(now()).map((o) => ({
      ...o,
      myFeedback: state.feedback?.[o.id] ?? null,
      unread: o.unread && !(state.opened ?? []).includes(o.id),
      monitorPaused: monitorsNow().find((m) => m.id === o.monitorId)?.status === "paused",
    }));

  // ---------------- latência + simulação
  /** `empty`: o que devolver na simulação "vazio" (só para consultas de lista); omitido = comportamento normal */
  async function run<T>(fn: () => T | Promise<T>, empty?: () => T): Promise<T> {
    const sim = simulation();
    if (sim === "carregando") return new Promise<T>(() => {}); // nunca resolve: mostra os skeletons
    if (latency > 0) await new Promise((r) => setTimeout(r, latency * (0.7 + Math.random() * 0.6)));
    if (sim === "offline") throw new OfflineError();
    if (sim === "erro") throw new ServiceError("Algo não saiu como esperado.", "DEMO-500");
    if (sim === "vazio" && empty) return empty();
    return fn();
  }

  const toSummary = (o: OfferDetail): OfferSummary => {
    const { merchantReferencePriceCents: _a, fulfillment: _b, storeUrl: _c, ctaLabel: _d, why: _e, scoreGroups: _f, history: _g, historySampleCount: _h, historySince: _i, criteria: _j, comparisons: _k, myFeedback: _l, monitorShared: _m, monitorPaused: _n, ...s } = o;
    return s;
  };

  function buildMonitor(d: MonitorDraft, prev?: Monitor): Monitor {
    const found = findSubcategory(d.subcategoryId, treeFromNodes(categoriesNow()));
    const sources = allStores().filter((s) => d.storeIds.includes(s.id));
    const paused = prev?.status === "paused";
    const st = deriveMonitorStatus(paused, sources);
    return {
      ...d,
      id: prev?.id ?? `m-${Math.random().toString(36).slice(2, 10)}`,
      categoryLabel: categoryLabel(d.categoryId),
      subcategoryLabel: found?.sub.name ?? "",
      criteriaSummary: criteriaSummary(d),
      status: st.status,
      statusReason: st.reason,
      findingsThisWeek: prev?.findingsThisWeek ?? 0,
      lastCheckedAt: prev?.lastCheckedAt ?? null,
      lastFindingAt: prev?.lastFindingAt ?? null,
      archivedAt: null,
    };
  }

  function validateDraft(d: MonitorDraft) {
    if (!d.name.trim()) throw new ServiceError("Preencha o nome do monitoramento.", "VALIDATION");
    if (d.name.length > 60) throw new ServiceError("O nome pode ter até 60 caracteres.", "VALIDATION");
    if (!findSubcategory(d.subcategoryId, treeFromNodes(categoriesNow()))) throw new ServiceError("Escolha uma subcategoria.", "VALIDATION");
    const usable = allStores().filter((s) => d.storeIds.includes(s.id) && s.supportStatus !== "unavailable");
    if (!usable.length) throw new ServiceError("Selecione pelo menos uma fonte disponível.", "VALIDATION");
  }

  function siteTestState(id: string): SiteTest {
    const entry = siteTests.get(id);
    if (!entry) throw new NotFoundError("Teste");
    const elapsed = Date.now() - entry.startedAt;
    const idx = Math.floor(elapsed / STAGE_MS);
    if (idx < STAGES.length) return { ...entry.test, stage: STAGES[idx]! };
    if (entry.outcome !== "ok") return { ...entry.test, stage: "failed", failureReason: entry.outcome };
    return {
      ...entry.test,
      stage: "complete",
      detectedStoreName: new URL(entry.test.url).hostname.replace(/^www\./, ""),
      preview: [
        { title: "Produto de exemplo 1 (demonstração)", priceCents: 12990, imageUrl: null, available: true },
        { title: "Produto de exemplo 2 (demonstração)", priceCents: 8990, imageUrl: null, available: true },
        { title: "Produto de exemplo 3 (demonstração)", priceCents: null, imageUrl: null, available: null },
      ],
      fieldsFound: [
        { label: "Preço", result: "passed" },
        { label: "Nome", result: "passed" },
        { label: "Imagem", result: "unknown" },
        { label: "Frete", result: "unknown" },
        { label: "Histórico", result: "unsupported" },
      ],
    };
  }

  return {
    session: {
      current: () =>
        run(() => {
          const h = fx.household();
          return { member: h.members[0]!, household: { ...h, name: state.householdName ?? h.name, pendingInvite: state.invite ? { email: state.invite.email, sentAt: new Date(state.invite.sentAt) } : null } };
        }),
    },

    offers: {
      feed: (filters, cursor) =>
        run(() => {
          const list = sortOffers(filterOffers(offersNow().map(toSummary), filters), filters.sort);
          const start = cursor ? Number(cursor) : 0;
          const items = list.slice(start, start + PAGE_SIZE);
          return { items, nextCursor: start + PAGE_SIZE < list.length ? String(start + PAGE_SIZE) : null };
        }, () => ({ items: [], nextCursor: null })),
      get: (id) =>
        run(() => {
          const o = offersNow().find((x) => x.id === id);
          if (!o) throw new NotFoundError("Achado");
          return o;
        }),
      setFeedback: (id, value) =>
        run(() => {
          state.feedback = { ...state.feedback, [id]: value };
          save();
        }),
      lessLikeThis: (id, reason) =>
        run(() => {
          state.lessLikeThis = [...(state.lessLikeThis ?? []), { id, reason }];
          save();
        }),
      markOpened: (id) =>
        run(() => {
          state.opened = [...new Set([...(state.opened ?? []), id])];
          save();
        }),
    },

    monitors: {
      list: () => run(() => monitorsNow().filter((m) => !m.archivedAt), () => []),
      get: (id) =>
        run(() => {
          const m = monitorsNow().find((x) => x.id === id && !x.archivedAt);
          if (!m) throw new NotFoundError("Monitoramento");
          return m;
        }),
      create: (draft) =>
        run(() => {
          validateDraft(draft);
          const m = buildMonitor(draft);
          state.monitors = [m, ...monitorsNow()];
          save();
          return m;
        }),
      update: (id, draft) =>
        run(() => {
          validateDraft(draft);
          const prev = monitorsNow().find((x) => x.id === id);
          if (!prev) throw new NotFoundError("Monitoramento");
          const m = buildMonitor({ ...draft, id }, prev);
          state.monitors = monitorsNow().map((x) => (x.id === id ? m : x));
          save();
          return m;
        }),
      setPaused: (id, paused) =>
        run(() => {
          const prev = monitorsNow().find((x) => x.id === id);
          if (!prev) throw new NotFoundError("Monitoramento");
          const sources = allStores().filter((s) => prev.storeIds.includes(s.id));
          const st = deriveMonitorStatus(paused, sources);
          const m = { ...prev, status: st.status, statusReason: st.reason };
          state.monitors = monitorsNow().map((x) => (x.id === id ? m : x));
          save();
          return m;
        }),
      muteForMe: (id, muted) =>
        run(() => {
          const set = new Set(state.mutedForMe ?? []);
          if (muted) set.add(id);
          else set.delete(id);
          state.mutedForMe = [...set];
          save();
        }),
      archive: (id) =>
        run(() => {
          state.monitors = monitorsNow().map((x) => (x.id === id ? { ...x, archivedAt: now() } : x));
          save();
        }),
      interpret: (text, schema) =>
        run(() => {
          const s = interpretText(text, schema);
          if (!s.length) throw new NotAvailableError("A interpretação desta descrição");
          return s;
        }),
    },

    stores: {
      list: () => run(() => allStores(), () => []),
      get: (id) =>
        run(() => {
          const s = allStores().find((x) => x.id === id);
          if (!s) throw new NotFoundError("Fonte");
          return s;
        }),
      startSiteTest: (url) =>
        run(() => {
          const c = checkSiteUrl(url);
          if (!c.ok) throw new ServiceError(c.reason, "INVALID_URL");
          const id = `t-${Math.random().toString(36).slice(2, 10)}`;
          // demonstração: resultado determinístico pelo endereço (o real virá do worker, inc. 7)
          const u = c.normalized.toLowerCase();
          const outcome = /login|conta|minha-?conta/.test(u)
            ? "Este endereço exige login."
            : /instagram|facebook/.test(u)
              ? "O site não permite acesso automatizado."
              : /demora|lento|timeout/.test(u)
                ? "A página demorou muito para responder."
                : /oferta|promo|produto|categoria|busca|search|\/p\//.test(u)
                  ? "ok"
                  : "Não encontramos preços nesta página.";
          const test: SiteTest = { id, url: c.normalized, stage: "validating_url", failureReason: null, detectedStoreName: null, preview: [], fieldsFound: [] };
          siteTests.set(id, { test, startedAt: Date.now(), outcome });
          return test;
        }),
      getSiteTest: (id) => run(() => siteTestState(id)),
      saveSite: (testId) =>
        run(() => {
          const t = siteTestState(testId);
          if (t.stage !== "complete") throw new ServiceError("O teste ainda não terminou.", "NOT_READY");
          const host = new URL(t.url).hostname.replace(/^www\./, "");
          const store: Store = {
            id: `custom-${host}`, name: t.detectedStoreName ?? host, domain: host, logoUrl: null, supportStatus: "experimental",
            statusReason: "Site adicionado por vocês. Ainda não sabemos se poderá ser monitorado regularmente.", alternative: null,
            categoryIds: ["outros"], supportedCriteria: ["max_total_price"], capabilities: [{ key: "price", label: "Preço", supported: true }],
            health: "unknown", lastVerifiedAt: now(), monitorsUsing: [], custom: true,
          };
          state.customStores = [...(state.customStores ?? []).filter((s) => s.id !== store.id), store];
          save();
          return store;
        }),
      remove: (id) =>
        run(() => {
          const s = allStores().find((x) => x.id === id);
          if (!s?.custom) throw new ServiceError("Só sites adicionados por vocês podem ser removidos.", "FORBIDDEN");
          if (s.monitorsUsing.length) throw new ServiceError(`Esta fonte é usada por ${s.monitorsUsing.length} monitoramento(s). Remova-a deles antes.`, "HAS_DEPENDENTS");
          state.customStores = (state.customStores ?? []).filter((x) => x.id !== id);
          save();
        }),
    },

    categories: {
      tree: () => run(() => treeWithCounts(), () => []),
      create: (input) =>
        run(() => {
          const name = input.name.trim();
          if (!name) throw new ServiceError("Informe o nome da categoria.", "VALIDATION");
          if (name.length > 40) throw new ServiceError("O nome pode ter até 40 caracteres.", "VALIDATION");
          const tree = categoriesNow();
          const id = `c-${Math.random().toString(36).slice(2, 8)}`;
          if (input.parentId) {
            const parent = tree.find((c) => c.id === input.parentId);
            if (!parent) throw new ServiceError("Escolha uma categoria principal.", "VALIDATION");
            if (parent.children.some((c) => c.name.toLowerCase() === name.toLowerCase())) throw new ServiceError("Já existe uma subcategoria com esse nome.", "DUPLICATE");
            const node: CategoryNode = { id, name, icon: input.icon, parentId: parent.id, schema: input.schema, monitorCount: 0, custom: true, children: [] };
            parent.children.push(node);
            saveCategories(tree);
            return node;
          }
          if (tree.some((c) => c.name.toLowerCase() === name.toLowerCase())) throw new ServiceError("Já existe uma categoria com esse nome.", "DUPLICATE");
          const node: CategoryNode = { id, name, icon: input.icon, parentId: null, schema: input.schema, monitorCount: 0, custom: true, children: [] };
          tree.push(node);
          saveCategories(tree);
          return node;
        }),
      update: (id, input) =>
        run(() => {
          const tree = categoriesNow();
          const found = locate(tree, id);
          if (!found) throw new NotFoundError("Categoria");
          const { node, parent } = found;
          if (input.name !== undefined) {
            const name = input.name.trim();
            if (!name) throw new ServiceError("Informe o nome da categoria.", "VALIDATION");
            node.name = name;
          }
          if (input.icon !== undefined) node.icon = input.icon;
          if (input.schema !== undefined && parent) {
            if (node.monitorCount > 0 || monitorsNow().some((m) => !m.archivedAt && m.subcategoryId === id && m.schema !== input.schema))
              throw new ServiceError("Mude os critérios dos monitoramentos antes de trocar o tipo desta subcategoria.", "HAS_DEPENDENTS");
            node.schema = input.schema;
          }
          if (input.parentId !== undefined && parent && input.parentId !== parent.id) {
            const target = tree.find((c) => c.id === input.parentId);
            if (!target) throw new ServiceError("Escolha uma categoria principal.", "VALIDATION");
            parent.children = parent.children.filter((c) => c.id !== id);
            node.parentId = target.id;
            target.children.push(node);
            // os monitoramentos acompanham a subcategoria
            state.monitors = monitorsNow().map((m) => (m.subcategoryId === id ? { ...m, categoryId: target.id as RootCategoryId, categoryLabel: target.name } : m));
          }
          if (node.name && parent === null) state.monitors = monitorsNow().map((m) => (m.categoryId === id ? { ...m, categoryLabel: node.name } : m));
          else if (parent) state.monitors = monitorsNow().map((m) => (m.subcategoryId === id ? { ...m, subcategoryLabel: node.name } : m));
          saveCategories(tree);
          return node;
        }),
      reorder: (id, direction) =>
        run(() => {
          const tree = categoriesNow();
          const found = locate(tree, id);
          if (!found) throw new NotFoundError("Categoria");
          const list = found.parent ? found.parent.children : tree;
          const i = list.findIndex((c) => c.id === id);
          const j = direction === "up" ? i - 1 : i + 1;
          if (j < 0 || j >= list.length) return;
          [list[i], list[j]] = [list[j]!, list[i]!];
          saveCategories(tree);
        }),
      remove: (id, moveMonitorsTo) =>
        run(() => {
          const tree = categoriesNow();
          const found = locate(tree, id);
          if (!found) throw new NotFoundError("Categoria");
          const affected = new Set(found.parent ? [id] : found.node.children.map((c) => c.id));
          const dependents = monitorsNow().filter((m) => !m.archivedAt && affected.has(m.subcategoryId));
          if (dependents.length) {
            if (!moveMonitorsTo) throw new ServiceError(`Esta categoria tem ${dependents.length} ${dependents.length === 1 ? "monitoramento" : "monitoramentos"}.`, "HAS_DEPENDENTS");
            const target = locate(tree, moveMonitorsTo);
            if (!target?.parent || affected.has(moveMonitorsTo)) throw new ServiceError("Escolha outra subcategoria para os monitoramentos.", "VALIDATION");
            // não deixa órfãos: move (inclusive os arquivados, para o histórico continuar com significado)
            state.monitors = monitorsNow().map((m) =>
              affected.has(m.subcategoryId)
                ? { ...m, subcategoryId: target.node.id, subcategoryLabel: target.node.name, categoryId: target.parent!.id as RootCategoryId, categoryLabel: target.parent!.name }
                : m,
            );
          }
          if (found.parent) found.parent.children = found.parent.children.filter((c) => c.id !== id);
          else tree.splice(tree.indexOf(found.node), 1);
          saveCategories(tree);
        }),
    },

    notifications: {
      getSettings: () => run(() => state.settings ?? fx.DEFAULT_SETTINGS),
      saveSettings: (s) =>
        run(() => {
          state.settings = s;
          save();
          return s;
        }),
      history: (filter) =>
        run(
          () =>
            fx
              .history(now())
              .filter((h) => filter === "all" || h.type === filter)
              .map((h) => ({ ...h, read: h.read || !!state.historyRead || (state.readNotifications ?? []).includes(h.id) })),
          () => [],
        ),
      markRead: (id) =>
        run(() => {
          state.readNotifications = [...new Set([...(state.readNotifications ?? []), id])];
          save();
        }),
      markAllRead: () =>
        run(() => {
          state.historyRead = true;
          save();
        }),
      digest: (id) =>
        run(() => {
          if (id !== "digest-001") throw new NotFoundError("Resumo");
          const n = now();
          return { id, periodStart: new Date(n.getTime() - 10 * 3600_000), periodEnd: n, offers: offersNow().filter((o) => ["offer-001", "offer-002", "offer-003"].includes(o.id)).map(toSummary) };
        }),
    },

    household: {
      renameHousehold: (name) =>
        run(() => {
          const n = name.trim();
          if (!n) throw new ServiceError("Informe o nome da casa.", "VALIDATION");
          if (n.length > 40) throw new ServiceError("O nome pode ter até 40 caracteres.", "VALIDATION");
          state.householdName = n;
          save();
        }),
      invite: (email) =>
        run(() => {
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ServiceError("Confira o e-mail.", "VALIDATION");
          if (fx.household().members.length >= 2) throw new ServiceError("A casa já tem duas pessoas.", "HOUSEHOLD_FULL");
          state.invite = { email, sentAt: now().toISOString() };
          save();
        }),
      resendInvite: () => run(() => void (state.invite && (state.invite.sentAt = now().toISOString()), save())),
      cancelInvite: () =>
        run(() => {
          state.invite = null;
          save();
        }),
      // demonstração: não existe convite real para copiar
      inviteLink: () => run(() => null),
      devices: () => run(() => state.devices ?? fx.devices(now()), () => []),
      partnerDevices: () => run(() => ({ connected: 1 })),
      connectCurrentDevice: () =>
        run(() => {
          const list = state.devices ?? fx.devices(now());
          const cur = list.find((d) => d.isCurrent);
          const updated: Device = { ...(cur ?? { id: "d-current", name: "Este aparelho", platform: "unknown", isCurrent: true }), subscriptionStatus: "connected", lastSeenAt: now() } as Device;
          state.devices = cur ? list.map((d) => (d.isCurrent ? updated : d)) : [updated, ...list];
          save();
          return updated;
        }),
      renameDevice: (id, name) =>
        run(() => {
          state.devices = (state.devices ?? fx.devices(now())).map((d) => (d.id === id ? { ...d, name } : d));
          save();
        }),
      removeDevice: (id) =>
        run(() => {
          state.devices = (state.devices ?? fx.devices(now())).filter((d) => d.id !== id);
          save();
        }),
      sendTest: (id) =>
        run(() => {
          const d = (state.devices ?? fx.devices(now())).find((x) => x.id === id);
          if (!d) throw new NotFoundError("Aparelho");
          if (d.subscriptionStatus !== "connected") throw new ServiceError("Este aparelho não está conectado.", "DEVICE_DISCONNECTED");
        }),
    },

    health: {
      overview: () => run(() => fx.health(now(), allStores(), monitorsNow().filter((m) => !m.archivedAt && m.status !== "paused").length), () => fx.health(now(), [], 0)),
      recheck: (storeId) =>
        run(() => {
          const last = state.rechecks?.[storeId];
          if (last && now().getTime() - new Date(last).getTime() < 5 * 60_000) throw new ServiceError("Esta fonte foi verificada há pouco. Tente de novo em alguns minutos.", "RATE_LIMITED");
          if (!allStores().some((s) => s.id === storeId)) throw new NotFoundError("Fonte");
          state.rechecks = { ...state.rechecks, [storeId]: now().toISOString() };
          save();
        }),
    },
  };
}

export { CATEGORY_TREE };
