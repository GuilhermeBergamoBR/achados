/**
 * Implementação real das portas (inc. 7) sobre o Supabase (contrato v2, docs/CONTRACT.md).
 * Leitura direta das tabelas/views com RLS; escritas sensíveis por RPC; push e IA por rotas do servidor.
 */
import { CATEGORY_TREE } from "@/domain/categories";
import { idsFromRecipient } from "@/domain/household";
import { interpretText } from "@/domain/interpret";
import { criteriaSummary, deriveMonitorStatus } from "@/domain/monitors";
import { filterOffers, sortOffers } from "@/domain/offers";
import {
  SCHEMA_TO_CRITERIA_KIND,
  type CategoryNode,
  type CriteriaSuggestion,
  type Device,
  type Household,
  type Monitor,
  type MonitorDraft,
  type OfferDetail,
  type OfferSummary,
  type Session,
  type SiteTest,
  type Store,
} from "@/domain/types";
import { detectPlatform } from "@/lib/platform";
import { reaisToCents } from "@/lib/money";
import { getSupabase, type Supa } from "@/lib/supabase/client";
import { AuthRequiredError, NoHouseholdError, NotAvailableError, NotFoundError, OfflineError, ServiceError, type Services } from "../types";
import {
  dailyHistory,
  evidenceOf,
  fromSettings,
  HINT_MESSAGES,
  indexCategories,
  schemaOfKind,
  scoreGroupsOf,
  storeIdOf,
  toHistoryItem,
  toOfferSummary,
  toSettings,
  toStore,
  type CategoryIndex,
  type CategoryRow,
  type MatchRow,
  type NotificationRow,
  type OfferRow,
  type PrefsRow,
  type SiteRow,
  type SourceHealthRow,
  type SummaryContext,
  type WatchRow,
} from "./mappers";

const PAGE_SIZE = 20;
const FEED_WINDOW = 300;
const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

type PgError = { message: string; code?: string; hint?: string | null; details?: string | null } | null;

function fail(e: PgError | Error | unknown, fallback = "Algo não saiu como esperado."): never {
  if (typeof navigator !== "undefined" && !navigator.onLine) throw new OfflineError();
  const err = e as { message?: string; hint?: string | null; code?: string; name?: string };
  if (err?.name === "TypeError" && /fetch/i.test(err.message ?? "")) throw new OfflineError();
  if (err?.code === "PGRST301" || /JWT/i.test(err?.message ?? "")) throw new AuthRequiredError();
  if (err?.hint && HINT_MESSAGES[err.hint]) throw new ServiceError(HINT_MESSAGES[err.hint]!, err.hint);
  if (err?.hint === "HAS_DEPENDENTS") throw new ServiceError(fallback, "HAS_DEPENDENTS");
  throw new ServiceError(fallback, err?.code ?? "INTERNAL");
}

function must<T>(r: { data: T | null; error: PgError }, fallback?: string): T {
  if (r.error) fail(r.error, fallback);
  return r.data as T;
}

const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40) || "categoria";

export function createSupabaseServices(client: Supa = getSupabase()): Services {
  const db = client;
  const now = () => new Date();

  // ---------------------------------------------------------------- sessão e caches curtos
  let sessionCache: { at: number; value: Session & { profileId: string } } | null = null;
  async function session(): Promise<Session & { profileId: string }> {
    if (sessionCache && Date.now() - sessionCache.at < 30_000) return sessionCache.value;
    const { data: auth, error } = await db.auth.getSession();
    if (error) fail(error);
    const user = auth.session?.user;
    if (!user) throw new AuthRequiredError();
    const profiles = must(await db.from("profiles").select("id, name, role, user_id, email, household_id").order("created_at")) as {
      id: string; name: string; role: "admin" | "member"; user_id: string | null; email: string | null; household_id: string;
    }[];
    const me = profiles.find((p) => p.user_id === user.id);
    if (!me) throw new NoHouseholdError();
    const hh = must(await db.from("households").select("id, name").eq("id", me.household_id).single()) as { id: string; name: string };
    const inv = (await db.from("v_pending_invite").select("email, sent_at").maybeSingle()).data as { email: string | null; sent_at: string | null } | null;
    const members = profiles
      .filter((p) => p.user_id)
      .map((p) => ({ id: p.id, name: p.name, isSelf: p.id === me.id, role: p.role, ...(p.id === me.id && p.email ? { email: p.email } : {}) }));
    const household: Household = {
      id: hh.id,
      name: hh.name,
      members,
      pendingInvite: inv?.email && inv.sent_at ? { email: inv.email, sentAt: new Date(inv.sent_at) } : null,
      maxMembers: 2,
    };
    const value = { member: members.find((m) => m.isSelf)!, household, profileId: me.id };
    sessionCache = { at: Date.now(), value };
    return value;
  }
  const dropSession = () => (sessionCache = null);
  db.auth.onAuthStateChange(() => dropSession());

  let catCache: { at: number; rows: CategoryRow[] } | null = null;
  async function categories(force = false): Promise<CategoryIndex & { rows: CategoryRow[] }> {
    if (force || !catCache || Date.now() - catCache.at > 60_000) {
      const { household } = await session();
      const rows = must(await db.from("categories").select("id, slug, name, icon, parent_id, criteria_kind, sort, household_id").eq("household_id", household.id).order("sort")) as CategoryRow[];
      catCache = { at: Date.now(), rows };
    }
    return { ...indexCategories(catCache.rows), rows: catCache.rows };
  }

  async function sitesAndHealth() {
    const [sites, health] = await Promise.all([
      db.from("sites").select("id, name, domain, adapter, support_status, status_reason, alternative, category_slugs, household_id").order("name"),
      db.from("v_source_health").select("source, status, last_ok_at, last_error, next_due_at, consecutive_failures"),
    ]);
    const siteRows = must(sites) as SiteRow[];
    const healthRows = must(health) as SourceHealthRow[];
    const healthBy = new Map(healthRows.map((h) => [h.source ?? "", h]));
    return { siteRows, healthBy };
  }

  const WATCH_COLS =
    "id, title, category_id, subcategory_id, recipient_profile_ids, active, paused_until, query_text, description, site_ids, criteria, frequency, interval_hours, daily_time, daily_limit, archived_at, last_checked_at, owner_profile_id";
  const OFFER_COLS =
    "id, title, url, image_url, source, store, price, list_price, shipping_cost, local_store, store_pickup, rating, review_count, installments, installments_interest_free, coupon_code, expires_at, last_seen_at, product_group_id, in_stock";

  async function summaryContext(): Promise<SummaryContext> {
    const [s, cats, { siteRows }, unread] = await Promise.all([
      session(),
      categories(),
      sitesAndHealth(),
      db.from("notifications").select("match_id").is("opened_at", null).not("match_id", "is", null).in("status", ["sent", "grouped"]),
    ]);
    const storeIdBySource = new Map<string, { id: string; name: string }>();
    for (const site of siteRows) if (!site.household_id && site.adapter !== "none") storeIdBySource.set(site.adapter, { id: storeIdOf(site), name: site.name });
    return {
      household: s.household,
      categories: cats,
      storeIdBySource,
      unreadMatchIds: new Set(((unread.data ?? []) as { match_id: string }[]).map((r) => r.match_id)),
      now: now(),
    };
  }

  type MatchWithJoins = MatchRow & { offers: OfferRow | null; watches: WatchRow | null };
  async function loadMatches(filter: (q: ReturnType<typeof baseMatchQuery>) => ReturnType<typeof baseMatchQuery>): Promise<{ rows: MatchWithJoins[]; ctx: SummaryContext }> {
    const [ctx, r] = await Promise.all([summaryContext(), filter(baseMatchQuery())]);
    return { rows: (must(r) as unknown as MatchWithJoins[]).filter((m) => m.offers && m.watches), ctx };
  }
  function baseMatchQuery() {
    return db
      .from("matches")
      .select(`id, watch_id, offer_id, score, urgent, reason, total_cost, breakdown, criteria_results, created_at, offers(${OFFER_COLS}), watches(${WATCH_COLS})`)
      .eq("passed", true)
      .order("created_at", { ascending: false });
  }
  const summaries = (rows: MatchWithJoins[], ctx: SummaryContext) => rows.map((m) => toOfferSummary(m, m.offers!, m.watches!, ctx));

  // ---------------------------------------------------------------- monitoramentos
  async function monitorsFrom(rows: WatchRow[]): Promise<Monitor[]> {
    const [s, cats, { siteRows, healthBy }] = await Promise.all([session(), categories(), sitesAndHealth()]);
    const ids = rows.map((r) => r.id);
    const since = new Date(now().getTime() - 7 * 86_400_000).toISOString();
    const recent = ids.length
      ? (must(await db.from("matches").select("watch_id, created_at").eq("passed", true).in("watch_id", ids).order("created_at", { ascending: false }).limit(1000)) as { watch_id: string; created_at: string }[])
      : [];
    const siteById = new Map(siteRows.map((x) => [x.id, x]));
    return rows.map((w) => {
      const sub = w.subcategory_id ? cats.byId.get(w.subcategory_id) : undefined;
      const rootSlug = cats.rootSlugOf(w.category_id ?? w.subcategory_id);
      const schema = schemaOfKind(sub?.criteria_kind ?? cats.bySlug.get(rootSlug)?.criteria_kind ?? "common");
      const { required, ...criteria } = (w.criteria ?? {}) as Record<string, unknown> & { required?: string[] };
      const sites = w.site_ids.map((id) => siteById.get(id)).filter((x): x is SiteRow => !!x);
      const stores = sites.map((x) => toStore(x, healthBy.get(x.adapter), []));
      const paused = !w.active || (!!w.paused_until && new Date(w.paused_until) > now());
      const st = deriveMonitorStatus(paused, stores);
      const mine = recent.filter((r) => r.watch_id === w.id);
      return {
        id: w.id,
        name: w.title,
        categoryId: rootSlug,
        categoryLabel: cats.bySlug.get(rootSlug)?.name ?? "Outros",
        subcategoryId: sub?.slug ?? "",
        subcategoryLabel: sub?.name ?? "",
        schema,
        query: w.query_text ?? "",
        description: w.description ?? "",
        storeIds: sites.map(storeIdOf),
        criteria,
        required: Array.isArray(required) ? required : [],
        recipient: w.recipient_profile_ids.length === 0 ? (s.household.members.length > 1 ? "both" : "self") : w.recipient_profile_ids.includes(s.profileId) ? (w.recipient_profile_ids.length > 1 ? "both" : "self") : "partner",
        frequency: {
          mode: (["instant", "interval", "daily", "urgent_only"].includes(w.frequency) ? w.frequency : "instant") as Monitor["frequency"]["mode"],
          intervalHours: w.interval_hours,
          dailyTime: w.daily_time ? w.daily_time.slice(0, 5) : null,
          dailyLimit: w.daily_limit,
        },
        status: st.status,
        statusReason: st.reason,
        criteriaSummary: criteriaSummary({ criteria, schema }),
        findingsThisWeek: mine.filter((r) => r.created_at >= since).length,
        lastCheckedAt: w.last_checked_at ? new Date(w.last_checked_at) : null,
        lastFindingAt: mine[0] ? new Date(mine[0].created_at) : null,
        archivedAt: w.archived_at ? new Date(w.archived_at) : null,
      };
    });
  }

  async function watchRowFromDraft(d: MonitorDraft) {
    const [s, cats, { siteRows }] = await Promise.all([session(), categories(), sitesAndHealth()]);
    const sub = cats.bySlug.get(d.subcategoryId);
    const root = cats.bySlug.get(d.categoryId);
    if (!sub || !root) throw new ServiceError("Escolha uma subcategoria válida.", "VALIDATION");
    const siteIds = d.storeIds.map((id) => siteRows.find((x) => storeIdOf(x) === id)?.id).filter((x): x is string => !!x);
    const recipients = idsFromRecipient(d.recipient, s.household);
    return {
      household_id: s.household.id,
      title: d.name.trim(),
      category_id: root.id,
      subcategory_id: sub.id,
      query_text: d.query.trim() || null,
      description: d.description.trim() || null,
      site_ids: siteIds,
      criteria: { ...d.criteria, required: d.required },
      recipient_profile_ids: recipients,
      owner_profile_id: d.recipient === "self" ? s.profileId : null,
      frequency: d.frequency.mode,
      interval_hours: d.frequency.mode === "interval" ? (d.frequency.intervalHours ?? 4) : null,
      daily_time: d.frequency.mode === "daily" ? (d.frequency.dailyTime ?? "20:00") : null,
      daily_limit: d.frequency.dailyLimit,
    };
  }

  // ---------------------------------------------------------------- push (este aparelho)
  async function currentSubscription(): Promise<PushSubscription | null> {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
    const reg = await navigator.serviceWorker.getRegistration();
    return (await reg?.pushManager.getSubscription()) ?? null;
  }
  async function api(path: string, init: { method: string; body?: unknown }) {
    const { data } = await db.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new AuthRequiredError();
    let res: Response;
    try {
      res = await fetch(path, { method: init.method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: init.body ? JSON.stringify(init.body) : undefined });
    } catch {
      throw new OfflineError();
    }
    const json = (await res.json().catch(() => ({}))) as { error?: string; code?: string } & Record<string, unknown>;
    if (res.status === 501) throw new NotAvailableError(json.error ?? "Este recurso");
    if (!res.ok) throw new ServiceError(json.error ?? "Algo não saiu como esperado.", json.code ?? String(res.status));
    return json;
  }
  const b64 = (buf: ArrayBuffer | null) => (buf ? btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : "");
  const urlB64ToUint8 = (s: string) => {
    const pad = "=".repeat((4 - (s.length % 4)) % 4);
    const raw = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  };

  // ---------------------------------------------------------------- serviços
  return {
    session: { current: async () => (await session()) as Session },

    offers: {
      async feed(filters, cursor) {
        const { rows, ctx } = await loadMatches((q) => q.limit(FEED_WINDOW));
        const list = sortOffers(filterOffers(summaries(rows, ctx), filters), filters.sort);
        const start = cursor ? Number(cursor) : 0;
        const items = list.slice(start, start + PAGE_SIZE);
        return { items, nextCursor: start + PAGE_SIZE < list.length ? String(start + PAGE_SIZE) : null };
      },
      async get(id) {
        const { rows, ctx } = await loadMatches((q) => q.eq("id", id));
        const m = rows[0];
        if (!m) throw new NotFoundError("Achado");
        const o = m.offers!;
        const w = m.watches!;
        const [detail, fb] = await Promise.all([
          db.rpc("get_offer_detail", { p_offer_id: o.id }),
          db.from("match_feedback").select("value").eq("match_id", id).maybeSingle(),
        ]);
        const d = must(detail) as unknown as {
          history: { price: number; observed_at: string }[];
          other_stores: { offer_id: string; store: string | null; price: number; shipping_cost: number | null; url: string; last_seen_at: string }[];
        };
        const sum = toOfferSummary(m, o, w, ctx);
        const { history, since } = dailyHistory(d?.history ?? [], ctx.now);
        const ship = o.shipping_cost == null ? null : Number(o.shipping_cost);
        const detailOut: OfferDetail = {
          ...sum,
          merchantReferencePriceCents: reaisToCents(o.list_price),
          fulfillment: o.local_store || o.store_pickup ? "Retirada na loja" : ship === 0 ? "Frete grátis" : null,
          storeUrl: o.url,
          ctaLabel: "Abrir na loja",
          why: { summary: m.reason, evidence: evidenceOf(m, o) },
          scoreGroups: scoreGroupsOf(m.breakdown ?? {}),
          history,
          historySampleCount: d?.history?.length ?? 0,
          historySince: since,
          criteria: (m.criteria_results ?? []).map((c) => ({ ...c })),
          comparisons: [
            { storeId: sum.storeId, storeName: o.store ?? sum.storeName, priceCents: reaisToCents(o.price) ?? 0, shippingCents: reaisToCents(o.shipping_cost), condition: "Novo", verifiedAt: new Date(o.last_seen_at), url: o.url, comparable: true },
            ...(d?.other_stores ?? []).map((x) => ({
              storeId: x.offer_id,
              storeName: x.store ?? "Outra loja",
              priceCents: reaisToCents(x.price) ?? 0,
              shippingCents: reaisToCents(x.shipping_cost),
              condition: "Novo",
              verifiedAt: new Date(x.last_seen_at),
              url: x.url,
              comparable: true,
            })),
          ],
          myFeedback: ((fb.data as { value: "like" | "dislike" | null } | null)?.value ?? null),
          monitorShared: w.recipient_profile_ids.length !== 1,
          monitorPaused: !w.active || (!!w.paused_until && new Date(w.paused_until) > ctx.now),
        };
        return detailOut;
      },
      async setFeedback(id, value) {
        must(await db.rpc("set_match_feedback", { p_match_id: id, p_value: value as string }));
      },
      async lessLikeThis(id, reason) {
        const cur = (await db.from("match_feedback").select("value").eq("match_id", id).maybeSingle()).data as { value: string | null } | null;
        must(await db.rpc("set_match_feedback", { p_match_id: id, p_value: (cur?.value ?? null) as string, p_less_reason: reason }));
      },
      async markOpened(id) {
        const rows = (await db.from("notifications").select("id").eq("match_id", id).is("opened_at", null)).data as { id: string }[] | null;
        await Promise.all((rows ?? []).map((n) => db.rpc("mark_notification_opened", { p_notification_id: n.id })));
      },
    },

    monitors: {
      async list() {
        const rows = must(await db.from("watches").select(WATCH_COLS).is("archived_at", null).order("created_at", { ascending: false })) as unknown as WatchRow[];
        return monitorsFrom(rows);
      },
      async get(id) {
        const row = must(await db.from("watches").select(WATCH_COLS).eq("id", id).maybeSingle()) as unknown as WatchRow | null;
        if (!row) throw new NotFoundError("Monitoramento");
        return (await monitorsFrom([row]))[0]!;
      },
      async create(draft) {
        const row = await watchRowFromDraft(draft);
        const s = await session();
        const r = must(await db.from("watches").insert({ ...row, created_by: s.profileId }).select(WATCH_COLS).single(), "Não conseguimos criar o monitoramento.") as unknown as WatchRow;
        return (await monitorsFrom([r]))[0]!;
      },
      async update(id, draft) {
        const row = await watchRowFromDraft(draft);
        const r = must(await db.from("watches").update(row).eq("id", id).select(WATCH_COLS).single(), "Não conseguimos salvar as alterações.") as unknown as WatchRow;
        return (await monitorsFrom([r]))[0]!;
      },
      async setPaused(id, paused) {
        const r = must(await db.from("watches").update({ active: !paused, paused_until: null }).eq("id", id).select(WATCH_COLS).single()) as unknown as WatchRow;
        return (await monitorsFrom([r]))[0]!;
      },
      async muteForMe(id, muted) {
        must(await db.rpc("mute_watch_for_me", { p_watch_id: id, p_muted: muted }));
      },
      async archive(id) {
        must(await db.from("watches").update({ archived_at: new Date().toISOString(), active: false }).eq("id", id).select("id"));
      },
      async interpret(text, schema): Promise<CriteriaSuggestion[]> {
        try {
          const r = await api("/api/monitores/interpretar", { method: "POST", body: { text, schema } });
          return (r.suggestions as CriteriaSuggestion[]) ?? [];
        } catch (e) {
          // sem IA configurada (ou fora do ar): a interpretação por regras continua funcionando
          if (e instanceof NotAvailableError || e instanceof ServiceError) return interpretText(text, schema);
          throw e;
        }
      },
    },

    stores: {
      async list() {
        const [{ siteRows, healthBy }, watches] = await Promise.all([sitesAndHealth(), db.from("watches").select("id, title, site_ids").is("archived_at", null)]);
        const ws = (must(watches) as { id: string; title: string; site_ids: string[] }[]) ?? [];
        return siteRows.map((x) => toStore(x, healthBy.get(x.adapter), ws.filter((w) => w.site_ids.includes(x.id)).map((w) => ({ id: w.id, name: w.title }))));
      },
      async get(id) {
        const all = await this.list();
        const s = all.find((x) => x.id === id);
        if (!s) throw new NotFoundError("Fonte");
        return s;
      },
      async startSiteTest(url) {
        const id = must(await db.rpc("request_site_test", { p_url: url }), "Não conseguimos começar o teste.") as unknown as string;
        return this.getSiteTest(id);
      },
      async getSiteTest(id): Promise<SiteTest> {
        const r = must(await db.from("site_tests").select("id, url, stage, status, error, detected_name, preview, fields").eq("id", id).maybeSingle()) as {
          id: string; url: string; stage: SiteTest["stage"]; status: string; error: string | null; detected_name: string | null;
          preview: { title: string; price?: number; image_url?: string | null; in_stock?: boolean | null }[]; fields: { label: string; result: SiteTest["fieldsFound"][number]["result"] }[];
        } | null;
        if (!r) throw new NotFoundError("Teste");
        return {
          id: r.id,
          url: r.url,
          stage: r.status === "failed" ? "failed" : r.stage,
          failureReason: r.error,
          detectedStoreName: r.detected_name,
          preview: (r.preview ?? []).slice(0, 5).map((p) => ({ title: p.title, priceCents: reaisToCents(p.price ?? null), imageUrl: p.image_url ?? null, available: p.in_stock ?? null })),
          fieldsFound: r.fields ?? [],
        };
      },
      async saveSite(testId) {
        const t = await this.getSiteTest(testId);
        if (t.stage !== "complete") throw new ServiceError("O teste deste site não foi concluído.", "VALIDATION");
        const s = await session();
        const host = new URL(t.url).hostname.replace(/^www\./, "");
        const row = must(
          await db.from("sites").insert({ household_id: s.household.id, name: t.detectedStoreName ?? host, domain: host, adapter: "generic", support_status: "experimental", added_by: s.profileId }).select("id, name, domain, adapter, support_status, status_reason, alternative, category_slugs, household_id").single(),
        ) as SiteRow;
        return toStore(row, undefined, []);
      },
      async remove(id) {
        must(await db.from("sites").delete().eq("id", id).not("household_id", "is", null).select("id"));
      },
    },

    categories: {
      async tree() {
        const [cats, watches] = await Promise.all([categories(true), db.from("watches").select("subcategory_id").is("archived_at", null)]);
        const counts = new Map<string, number>();
        for (const w of (must(watches) as { subcategory_id: string | null }[]) ?? []) if (w.subcategory_id) counts.set(w.subcategory_id, (counts.get(w.subcategory_id) ?? 0) + 1);
        const designSlugs = new Set(CATEGORY_TREE.flatMap((c) => [c.id, ...c.subcategories.map((s) => s.id)]));
        const node = (r: CategoryRow, children: CategoryNode[]): CategoryNode => ({
          id: r.slug,
          name: r.name,
          icon: r.icon ?? "Shapes",
          parentId: r.parent_id ? (cats.byId.get(r.parent_id)?.slug ?? null) : null,
          schema: schemaOfKind(r.criteria_kind),
          monitorCount: r.parent_id ? (counts.get(r.id) ?? 0) : children.reduce((a, c) => a + c.monitorCount, 0),
          custom: !designSlugs.has(r.slug),
          children,
        });
        return cats.rows
          .filter((r) => !r.parent_id)
          .map((root) => node(root, cats.rows.filter((c) => c.parent_id === root.id).map((c) => node(c, []))));
      },
      async create(input) {
        const [s, cats] = await Promise.all([session(), categories(true)]);
        const name = input.name.trim();
        const parent = input.parentId ? cats.bySlug.get(input.parentId) : null;
        const siblings = cats.rows.filter((r) => r.parent_id === (parent?.id ?? null));
        if (siblings.some((r) => r.name.localeCompare(name, "pt-BR", { sensitivity: "base" }) === 0)) throw new ServiceError("Já existe uma categoria com esse nome.", "DUPLICATE");
        let slug = slugify(name);
        for (let i = 2; cats.bySlug.has(slug); i++) slug = `${slugify(name)}-${i}`;
        const r = must(
          await db.from("categories").insert({ household_id: s.household.id, parent_id: parent?.id ?? null, slug, name, icon: input.icon, criteria_kind: SCHEMA_TO_CRITERIA_KIND[input.schema], sort: siblings.length + 1 }).select("id, slug, name, icon, parent_id, criteria_kind, sort, household_id").single(),
        ) as CategoryRow;
        catCache = null;
        return { id: r.slug, name: r.name, icon: r.icon ?? "Shapes", parentId: parent?.slug ?? null, schema: input.schema, monitorCount: 0, custom: true, children: [] };
      },
      async update(id, input) {
        const cats = await categories(true);
        const cur = cats.bySlug.get(id);
        if (!cur) throw new NotFoundError("Categoria");
        const patch: { name?: string; icon?: string; criteria_kind?: string; parent_id?: string } = {};
        if (input.name !== undefined) patch.name = input.name.trim();
        if (input.icon !== undefined) patch.icon = input.icon;
        if (input.schema !== undefined) patch.criteria_kind = SCHEMA_TO_CRITERIA_KIND[input.schema];
        if (input.parentId !== undefined && cur.parent_id) {
          const p = input.parentId ? cats.bySlug.get(input.parentId) : null;
          if (!p || p.parent_id) throw new ServiceError("Escolha uma categoria principal.", "VALIDATION");
          patch.parent_id = p.id;
        }
        const r = must(await db.from("categories").update(patch).eq("id", cur.id).select("id, slug, name, icon, parent_id, criteria_kind, sort, household_id").single()) as CategoryRow;
        if (patch.parent_id) must(await db.from("watches").update({ category_id: patch.parent_id }).eq("subcategory_id", cur.id).select("id"));
        catCache = null;
        return { id: r.slug, name: r.name, icon: r.icon ?? "Shapes", parentId: r.parent_id ? (cats.byId.get(r.parent_id)?.slug ?? null) : null, schema: schemaOfKind(r.criteria_kind), monitorCount: 0, custom: true, children: [] };
      },
      async reorder(id, direction) {
        const cats = await categories(true);
        const cur = cats.bySlug.get(id);
        if (!cur) throw new NotFoundError("Categoria");
        const siblings = cats.rows.filter((r) => r.parent_id === cur.parent_id).sort((a, b) => a.sort - b.sort);
        const i = siblings.findIndex((r) => r.id === cur.id);
        const j = direction === "up" ? i - 1 : i + 1;
        const other = siblings[j];
        if (!other) return;
        // reescreve a ordem dos irmãos (evita empates herdados)
        const order = siblings.map((r) => r.id);
        [order[i], order[j]] = [order[j]!, order[i]!];
        await Promise.all(order.map((cid, k) => db.from("categories").update({ sort: k + 1 }).eq("id", cid)));
        catCache = null;
      },
      async remove(id, moveMonitorsTo) {
        const cats = await categories(true);
        const cur = cats.bySlug.get(id);
        if (!cur) throw new NotFoundError("Categoria");
        const target = moveMonitorsTo ? cats.bySlug.get(moveMonitorsTo)?.id : undefined;
        const ids = cats.rows.filter((r) => r.id === cur.id || r.parent_id === cur.id).map((r) => r.id);
        const deps = (must(await db.from("watches").select("id").or(`subcategory_id.in.(${ids.join(",")}),category_id.in.(${ids.join(",")})`)) as { id: string }[]).length;
        if (deps > 0 && !target) throw new ServiceError(`Esta categoria tem ${deps} ${deps === 1 ? "monitoramento" : "monitoramentos"}.`, "HAS_DEPENDENTS");
        must(await db.rpc("delete_category", { p_id: cur.id, ...(target ? { p_move_to: target } : {}) }), "Não conseguimos excluir a categoria.");
        catCache = null;
      },
    },

    notifications: {
      async getSettings() {
        const [s, cats] = await Promise.all([session(), categories()]);
        const p = must(await db.from("notification_prefs").select("*").eq("profile_id", s.profileId).single()) as unknown as PrefsRow;
        return toSettings(p, cats);
      },
      async saveSettings(v) {
        const [s, cats] = await Promise.all([session(), categories()]);
        const p = must(await db.from("notification_prefs").update(fromSettings(v, cats)).eq("profile_id", s.profileId).select("*").single(), "Não conseguimos salvar suas preferências.") as unknown as PrefsRow;
        return toSettings(p, cats);
      },
      async history(filter) {
        let q = db
          .from("notifications")
          .select("id, kind, urgent, title, body, url, status, sent_at, created_at, opened_at")
          .in("kind", ["match", "digest"])
          .in("status", ["sent", "opened", "failed", "queued"])
          .order("created_at", { ascending: false })
          .limit(100);
        if (filter === "digest") q = q.eq("kind", "digest");
        if (filter === "urgent") q = q.eq("kind", "match").eq("urgent", true);
        if (filter === "individual") q = q.eq("kind", "match").eq("urgent", false);
        return (must(await q) as unknown as NotificationRow[]).map(toHistoryItem);
      },
      async markRead(id) {
        must(await db.rpc("mark_notification_opened", { p_notification_id: id }));
      },
      async markAllRead() {
        must(await db.rpc("mark_all_notifications_read"));
      },
      async digest(id) {
        const d = must(await db.from("digests").select("id, period_start, period_end").eq("id", id).maybeSingle()) as { id: string; period_start: string; period_end: string } | null;
        if (!d) throw new NotFoundError("Resumo");
        const ids = ((must(await db.from("notifications").select("match_id").eq("digest_id", id)) as { match_id: string | null }[]) ?? []).map((r) => r.match_id).filter((x): x is string => !!x);
        const { rows, ctx } = ids.length ? await loadMatches((q) => q.in("id", ids)) : { rows: [], ctx: await summaryContext() };
        return { id: d.id, periodStart: new Date(d.period_start), periodEnd: new Date(d.period_end), offers: summaries(rows, ctx).sort((a, b) => (b.score ?? 0) - (a.score ?? 0)) as OfferSummary[] };
      },
    },

    household: {
      async renameHousehold(name) {
        const s = await session();
        must(await db.from("households").update({ name: name.trim() }).eq("id", s.household.id).select("id"), "Não conseguimos renomear a casa.");
        dropSession();
      },
      async invite(email) {
        const code = must(await db.rpc("create_invite", { p_email: email }), "Não conseguimos enviar o convite.") as unknown as string;
        dropSession();
        // o e-mail de acesso leva direto à tela de aceite; o link também pode ser copiado (inviteLink)
        const { error } = await db.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: `${location.origin}/convite/${encodeURIComponent(code)}` } });
        if (error) throw new ServiceError("O convite foi criado, mas o e-mail não saiu agora. Copie o link do convite e envie para a outra pessoa.", "EMAIL_FAILED");
      },
      async inviteLink() {
        const r = (await db.from("invites").select("code").is("accepted_at", null).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(1).maybeSingle()).data as { code: string } | null;
        return r ? `${location.origin}/convite/${encodeURIComponent(r.code)}` : null;
      },
      async resendInvite() {
        const s = await session();
        if (!s.household.pendingInvite) throw new ServiceError("Não há convite pendente.", "VALIDATION");
        await this.invite(s.household.pendingInvite.email);
      },
      async cancelInvite() {
        must(await db.rpc("cancel_invite"));
        dropSession();
      },
      async devices() {
        const [rows, sub] = await Promise.all([
          db.from("push_subscriptions").select("id, nickname, platform, endpoint, disabled_at, failure_count, last_error, last_ok_at, created_at").order("created_at"),
          currentSubscription(),
        ]);
        const permission = typeof Notification !== "undefined" ? Notification.permission : "default";
        return (must(rows) as { id: string; nickname: string | null; platform: string; endpoint: string; disabled_at: string | null; failure_count: number; last_error: string | null; last_ok_at: string | null; created_at: string }[]).map((d): Device => {
          const isCurrent = !!sub && sub.endpoint === d.endpoint;
          const platform = (["ios", "android", "desktop"].includes(d.platform) ? d.platform : "unknown") as Device["platform"];
          return {
            id: d.id,
            name: d.nickname ?? (platform === "ios" ? "iPhone" : platform === "android" ? "Android" : platform === "desktop" ? "Computador" : "Aparelho"),
            platform,
            subscriptionStatus: d.disabled_at ? "disconnected" : isCurrent && permission === "denied" ? "permission_denied" : d.failure_count > 0 && d.last_error ? "expired" : d.last_ok_at ? "connected" : "unverified",
            lastSeenAt: d.last_ok_at ? new Date(d.last_ok_at) : new Date(d.created_at),
            isCurrent,
          };
        }).filter((d) => d.subscriptionStatus !== "disconnected" || d.isCurrent);
      },
      async partnerDevices() {
        const n = must(await db.rpc("partner_device_count")) as unknown as number;
        return { connected: n ?? 0 };
      },
      async connectCurrentDevice() {
        if (!VAPID_PUBLIC_KEY) throw new NotAvailableError("Notificações");
        if (!("serviceWorker" in navigator) || !("PushManager" in window)) throw new ServiceError("Seu navegador não oferece suporte a notificações.", "UNSUPPORTED");
        if (Notification.permission !== "granted") throw new ServiceError("Permita as notificações para conectar este aparelho.", "PERMISSION");
        const reg = await navigator.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();
        try {
          sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8(VAPID_PUBLIC_KEY) });
        } catch {
          throw new ServiceError("A permissão foi concedida, mas não conseguimos conectar este aparelho.", "SUBSCRIBE_FAILED");
        }
        const platform = detectPlatform(navigator.userAgent, navigator.maxTouchPoints);
        const r = await api("/api/push/inscricao", {
          method: "POST",
          body: { endpoint: sub.endpoint, p256dh: b64(sub.getKey("p256dh")), auth: b64(sub.getKey("auth")), platform },
        });
        return {
          id: String(r.id),
          name: platform === "ios" ? "iPhone" : platform === "android" ? "Android" : "Computador",
          platform: platform === "ios" || platform === "android" ? platform : "desktop",
          subscriptionStatus: "connected",
          lastSeenAt: new Date(),
          isCurrent: true,
        };
      },
      async renameDevice(id, name) {
        must(await db.from("push_subscriptions").update({ nickname: name.trim().slice(0, 40) }).eq("id", id).select("id"));
      },
      async removeDevice(id) {
        const sub = await currentSubscription();
        const row = (await db.from("push_subscriptions").select("endpoint").eq("id", id).maybeSingle()).data as { endpoint: string } | null;
        await api("/api/push/inscricao", { method: "DELETE", body: { id } });
        if (sub && row && sub.endpoint === row.endpoint) await sub.unsubscribe().catch(() => undefined);
      },
      async sendTest(deviceId) {
        await api("/api/push/teste", { method: "POST", body: { deviceId } });
      },
    },

    health: {
      async overview() {
        const [{ siteRows, healthBy }, quotas, summary, tick, cron] = await Promise.all([
          sitesAndHealth(),
          db.from("v_quotas").select("provider, units, limit_units, cost_usd"),
          db.rpc("get_summary"),
          db.from("ticks").select("started_at").order("started_at", { ascending: false }).limit(1).maybeSingle(),
          db.from("ticks").select("started_at").eq("trigger", "pg_cron").gte("started_at", new Date(Date.now() - 2 * 3600_000).toISOString()).limit(1),
        ]);
        const sum = (must(summary) as unknown as { active_watches: number }) ?? { active_watches: 0 };
        const active = siteRows.filter((x) => !x.household_id && x.support_status !== "unavailable" && x.adapter !== "none");
        const sources = active.map((x) => {
          const h = healthBy.get(x.adapter);
          return {
            storeId: storeIdOf(x),
            sourceName: x.name,
            status: toStore(x, h, []).health,
            lastCheckedAt: h?.last_ok_at ? new Date(h.last_ok_at) : null,
            nextCheckAt: h?.next_due_at ? new Date(h.next_due_at) : null,
            errorSummary: h?.last_error ? "A última verificação falhou." : null,
          };
        });
        const failing = sources.filter((x) => x.status === "failing").length;
        const PROVIDER: Record<string, [string, string]> = { anthropic: ["IA (Claude)", "chamadas"], apify: ["Apify (Instagram)", "execuções"], serpapi: ["SerpApi", "buscas"], github_actions: ["GitHub Actions", "minutos"] };
        const q = ((must(quotas) as { provider: string; units: number; limit_units: number | null; cost_usd: number | null }[]) ?? []).map((r) => ({
          label: PROVIDER[r.provider]?.[0] ?? r.provider,
          used: Number(r.units),
          limit: r.limit_units == null ? null : Number(r.limit_units),
          unit: PROVIDER[r.provider]?.[1] ?? "unidades",
          costUsd: r.cost_usd == null ? null : Number(r.cost_usd),
        }));
        const cost = q.reduce((a, x) => a + (x.costUsd ?? 0), 0);
        return {
          overall: failing === 0 ? "healthy" : failing === sources.length ? "failing" : "degraded",
          lastRunAt: tick.data ? new Date((tick.data as { started_at: string }).started_at) : null,
          sourcesOperational: sources.length - failing,
          sourcesTotal: sources.length,
          activeMonitors: sum.active_watches ?? 0,
          failingSources: failing,
          sources,
          quotas: q,
          monthCostUsd: q.length ? Math.round(cost * 100) / 100 : null,
          schedulerDescription: cron.data?.length
            ? "A cada 15 minutos (agendador do Supabase), com o GitHub Actions de hora em hora como reserva."
            : "GitHub Actions de hora em hora (reserva). O disparo a cada 15 minutos não rodou nas últimas 2 horas.",
        };
      },
      async recheck(storeId) {
        const { siteRows } = await sitesAndHealth();
        const site = siteRows.find((x) => storeIdOf(x) === storeId);
        if (!site) throw new NotFoundError("Fonte");
        must(await db.rpc("request_source_check", { p_source: site.adapter }), "Não conseguimos pedir a verificação.");
      },
    },
  };
}

