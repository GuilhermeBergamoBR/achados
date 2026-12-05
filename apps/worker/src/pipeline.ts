/**
 * Um "tick": agendador → fontes vencidas → normalização → ofertas/histórico → avaliação → fila → despacho.
 * Ticks leves (nada vencido) terminam em segundos.
 */
import {
  alertDecision,
  canonicalUrl,
  matchWatch,
  computeRefs,
  evaluateOffer,
  extractModel,
  formatBRL,
  guessBrand,
  matchKey,
  OfferInput,
  parseCriteria,
  titleSimilarity,
  type Offer,
  type PricePoint, CRITERIA_KINDS, type CriteriaKind } from "@achados/shared";
import { db, getLimits, loadActiveWatches, must, type ProfileRow, type SourceHealthRow, type WatchRow } from "./db.ts";
import { log, errMsg } from "./log.ts";
import { ADAPTERS, adaptersForWatch } from "./sources/registry.ts";
import { acceptsWatch, type SourceAdapter, type SourceContext } from "./sources/types.ts";
import { enqueueMatch, loadPrefs, runDispatcher } from "./notify/dispatcher.ts";
import { checkSourceAlerts, recordSourceResult } from "./health.ts";
import { env } from "./env.ts";

export interface TickOptions {
  trigger: string;
  depth?: "normal" | "backfill";
  /** roda só esta fonte, ignorando a cadência */
  onlySource?: string;
  force?: boolean;
  dryRun?: boolean;
}

interface Collected {
  offer: Offer;
  firstRun: boolean;
}

const MIN = 60_000;

const withTimeout = <T>(p: Promise<T>, ms: number, what: string) =>
  Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error(`timeout (${what})`)), ms))]);

export async function runTick(opts: TickOptions) {
  const t0 = Date.now();
  const now = new Date();
  const dryRun = opts.dryRun ?? env().DRY_RUN;
  const tick = must(await db().from("ticks").insert({ trigger: opts.trigger }).select("id").single(), "tick insert") as { id: string };
  const summary: Record<string, unknown> = { sources: {} };
  let error: string | null = null;

  try {
    const [watches, healthRows, siteRows, limits] = await Promise.all([
      loadActiveWatches(now),
      db().from("source_health").select("*"),
      db().from("sites").select("id, adapter"),
      getLimits(),
    ]);
    const health = new Map((must(healthRows, "source_health") as SourceHealthRow[]).map((h) => [h.source, h]));
    const siteAdapter = new Map((must(siteRows, "sites") as { id: string; adapter: string }[]).map((s) => [s.id, s.adapter]));

    // ---------------------------------------------------------------- coleta
    const collected: Collected[] = [];
    const watchesChecked = new Set<string>();
    for (const a of ADAPTERS) {
      if (opts.onlySource && a.id !== opts.onlySource) continue;
      const h = health.get(a.id);
      const missingEnv = (a.capabilities.requiresEnv ?? []).filter((k) => !process.env[k]);
      if (missingEnv.length) {
        (summary.sources as Record<string, unknown>)[a.id] = `não configurada (${missingEnv.join(", ")})`;
        continue;
      }
      const sourceDue = opts.force || !!opts.onlySource || !h || new Date(h.next_due_at) <= now;
      const ctx: SourceContext = { now, firstRun: !h?.last_ok_at, depth: opts.depth ?? "normal" };

      const jobs: { watch?: WatchRow; run: () => Promise<unknown[]> }[] = [];
      if (sourceDue && a.feed) jobs.push({ run: () => a.feed!(ctx) });
      if (a.search) {
        for (const w of watches) {
          if (!acceptsWatch(a, w) || !adaptersForWatch(w, siteAdapter).includes(a)) continue;
          const watchDue = new Date(w.next_due_at) <= now || !w.last_checked_at;
          if ((sourceDue && watchDue) || !w.last_checked_at || opts.onlySource) jobs.push({ watch: w, run: () => a.search!(w, ctx) });
        }
      }
      if (!jobs.length) continue;

      let ok = 0;
      let fail = 0;
      let lastError: string | null = null;
      let items = 0;
      for (const job of jobs) {
        const started = Date.now();
        let res: unknown[] = [];
        let err: string | null = null;
        try {
          res = await withTimeout(job.run(), a.capabilities.cost.provider === "apify" ? 8 * MIN : 2 * MIN, a.id);
          ok++;
        } catch (e) {
          err = errMsg(e);
          lastError = err;
          fail++;
          log("warn", "fonte falhou", { source: a.id, watch: job.watch?.id, error: err });
        }
        items += res.length;
        for (const raw of res) {
          const p = OfferInput.safeParse(raw);
          if (p.success) collected.push({ offer: p.data, firstRun: ctx.firstRun });
          else log("debug", "oferta inválida", { source: a.id, issues: p.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`) });
        }
        if (job.watch) watchesChecked.add(job.watch.id);
        await db().from("source_runs").insert({
          tick_id: tick.id,
          source: a.id,
          watch_id: job.watch?.id ?? null,
          started_at: new Date(started).toISOString(),
          finished_at: new Date().toISOString(),
          duration_ms: Date.now() - started,
          ok: !err,
          items: res.length,
          error: err,
        });
      }
      // a fonte conta como saudável se ao menos uma chamada deu certo
      if (sourceDue || fail) await recordSourceResult(a, h, ok > 0, lastError, now);
      (summary.sources as Record<string, unknown>)[a.id] = { calls: jobs.length, ok, fail, items };
    }

    // monitoramentos verificados: próxima verificação
    for (const id of watchesChecked) {
      const w = watches.find((x) => x.id === id)!;
      await db().from("watches").update({ last_checked_at: now.toISOString(), next_due_at: new Date(now.getTime() + w.cadence_minutes * MIN).toISOString() }).eq("id", id);
    }

    // ---------------------------------------------------------------- avaliação
    const evalStats = await processOffers(collected, watches, now, dryRun);
    summary.offers = evalStats;

    // ---------------------------------------------------------------- despacho
    summary.dispatch = await runDispatcher(now, { maxPushes: limits.max_pushes_per_tick, dryRun });
    await checkSourceAlerts(now);
  } catch (e) {
    error = errMsg(e);
    log("error", "tick falhou", { error });
  }

  const duration = Date.now() - t0;
  await db()
    .from("ticks")
    .update({ finished_at: new Date().toISOString(), duration_ms: duration, summary, error })
    .eq("id", tick.id);
  log("info", "tick", { id: tick.id, trigger: opts.trigger, ms: duration, ...summary, error });
  if (error) throw new Error(error);
  return summary;
}

// ---------------------------------------------------------------------------------------------
interface StoredOffer {
  id: string;
  source: string;
  external_id: string;
  price: number;
  product_group_id: string | null;
  last_seen_at: string;
  first_seen_at: string;
  last_price_change_at: string | null;
}

const dayKey = (d: Date | string) => new Date(d).toISOString().slice(0, 10);

/** Relevância → grupos de produto → upsert de ofertas e histórico → avaliação → fila. */
export async function processOffers(collected: Collected[], watches: WatchRow[], now: Date, dryRun: boolean) {
  const stats = { collected: collected.length, relevant: 0, new: 0, price_changes: 0, evaluated: 0, passed: 0, alerts: 0, urgent: 0 };
  if (!collected.length || !watches.length) return stats;

  // dedupe (mesma oferta vinda de feed e de busca)
  const uniq = new Map<string, Collected>();
  for (const c of collected) uniq.set(`${c.offer.source}|${c.offer.external_id}`, c);

  // relevância: só guardamos ofertas que interessam a algum monitoramento
  const pairs: { c: Collected; w: WatchRow; relevance: number }[] = [];
  const relevant = new Map<string, Collected>();
  for (const [k, c] of uniq) {
    for (const w of watches) {
      const q = matchWatch(w, c.offer);
      if (q.ok) {
        pairs.push({ c, w, relevance: q.relevance });
        relevant.set(k, c);
      }
    }
  }
  stats.relevant = relevant.size;
  if (!relevant.size) return stats;

  // ---- grupos de produto (EAN > marca+modelo)
  const groupKey = (o: Offer) => {
    if (o.ean) return { ean: o.ean, match_key: null as string | null };
    const mk = matchKey(guessBrand(o.title, o.brand), o.model ?? extractModel(o.title));
    return mk ? { ean: null, match_key: mk } : null;
  };
  const groupIds = new Map<string, string>(); // "ean:x" | "mk:y" → id
  const wantedEans = new Set<string>();
  const wantedKeys = new Set<string>();
  const titles = new Map<string, Offer>();
  for (const c of relevant.values()) {
    const g = groupKey(c.offer);
    if (g?.ean) wantedEans.add(g.ean), titles.set(`ean:${g.ean}`, c.offer);
    else if (g?.match_key) wantedKeys.add(g.match_key), titles.set(`mk:${g.match_key}`, c.offer);
  }
  if (wantedEans.size || wantedKeys.size) {
    const toInsert: { ean: string | null; match_key: string | null; canonical_title: string; brand?: string | null; model?: string | null }[] = [
      ...[...wantedEans].map((e) => ({ ean: e, match_key: null, canonical_title: titles.get(`ean:${e}`)!.title, brand: guessBrand(titles.get(`ean:${e}`)!.title, titles.get(`ean:${e}`)!.brand) })),
      ...[...wantedKeys].map((k) => ({ ean: null, match_key: k, canonical_title: titles.get(`mk:${k}`)!.title, brand: k.split("|")[0], model: k.split("|")[1] })),
    ];
    for (const row of toInsert) {
      await db().from("product_groups").upsert(row, { onConflict: row.ean ? "ean" : "match_key", ignoreDuplicates: true });
    }
    if (wantedEans.size) {
      const r = must(await db().from("product_groups").select("id, ean").in("ean", [...wantedEans]), "groups ean") as { id: string; ean: string }[];
      for (const g of r) groupIds.set(`ean:${g.ean}`, g.id);
    }
    if (wantedKeys.size) {
      const r = must(await db().from("product_groups").select("id, match_key").in("match_key", [...wantedKeys]), "groups mk") as { id: string; match_key: string }[];
      for (const g of r) groupIds.set(`mk:${g.match_key}`, g.id);
    }
  }
  const groupOf = (o: Offer) => {
    const g = groupKey(o);
    return g ? (groupIds.get(g.ean ? `ean:${g.ean}` : `mk:${g.match_key}`) ?? null) : null;
  };

  // ---- ofertas existentes
  const bySource = new Map<string, string[]>();
  for (const c of relevant.values()) bySource.set(c.offer.source, [...(bySource.get(c.offer.source) ?? []), c.offer.external_id]);
  const existing = new Map<string, StoredOffer>();
  for (const [source, ids] of bySource) {
    for (let i = 0; i < ids.length; i += 200) {
      const r = must(
        await db().from("offers").select("id, source, external_id, price, product_group_id, last_seen_at, first_seen_at, last_price_change_at").eq("source", source).in("external_id", ids.slice(i, i + 200)),
        "offers existing",
      ) as StoredOffer[];
      for (const o of r) existing.set(`${o.source}|${o.external_id}`, { ...o, price: Number(o.price) });
    }
  }

  // ---- upsert
  const nowIso = now.toISOString();
  const rows = [...relevant.entries()].map(([k, c]) => {
    const o = c.offer;
    const prev = existing.get(k);
    const changed = prev && Math.abs(prev.price - o.price) >= 0.01;
    const { published_at: _p, ...rest } = o;
    return {
      ...rest,
      canonical_url: o.canonical_url ?? canonicalUrl(o.url),
      product_group_id: groupOf(o) ?? prev?.product_group_id ?? null,
      brand: o.brand ?? guessBrand(o.title, o.brand),
      model: o.model ?? extractModel(o.title),
      last_seen_at: nowIso,
      // sempre presente: num upsert em lote, coluna ausente em uma linha vira null nas outras
      last_price_change_at: changed ? nowIso : (prev?.last_price_change_at ?? null),
    };
  });
  const stored = new Map<string, StoredOffer>();
  for (let i = 0; i < rows.length; i += 100) {
    const r = must(
      await db().from("offers").upsert(rows.slice(i, i + 100), { onConflict: "source,external_id" }).select("id, source, external_id, price, product_group_id, last_seen_at, first_seen_at, last_price_change_at"),
      "offers upsert",
    ) as StoredOffer[];
    for (const o of r) stored.set(`${o.source}|${o.external_id}`, { ...o, price: Number(o.price) });
  }

  // ---- histórico: oferta nova, preço mudou, ou primeira observação do dia
  const hist = [];
  for (const [k, s] of stored) {
    const prev = existing.get(k);
    const c = relevant.get(k)!;
    if (!prev) stats.new++;
    const changed = prev && Math.abs(prev.price - s.price) >= 0.01;
    if (changed) stats.price_changes++;
    if (!prev || changed || dayKey(prev.last_seen_at) !== dayKey(now)) {
      hist.push({ offer_id: s.id, product_group_id: s.product_group_id, price: s.price, total_cost: s.price + (c.offer.shipping_cost ?? 0) - (c.offer.coupon_value ?? 0), list_price: c.offer.list_price ?? null, observed_at: nowIso });
    }
  }
  if (hist.length) must(await db().from("price_history").insert(hist), "price_history");

  // ---- referências (histórico do anúncio + do grupo; outras lojas do grupo)
  const offerIds = [...stored.values()].map((s) => s.id);
  const groups = [...new Set([...stored.values()].map((s) => s.product_group_id).filter((x): x is string => !!x))];
  const since90 = new Date(now.getTime() - 90 * 86_400_000).toISOString();
  const histRows: (PricePoint & { offer_id: string; product_group_id: string | null })[] = [];
  for (let i = 0; i < offerIds.length; i += 150) {
    histRows.push(...(must(await db().from("price_history").select("offer_id, product_group_id, price, observed_at").in("offer_id", offerIds.slice(i, i + 150)).gte("observed_at", since90), "hist") as never[]));
  }
  for (let i = 0; i < groups.length; i += 150) {
    histRows.push(...(must(await db().from("price_history").select("offer_id, product_group_id, price, observed_at").in("product_group_id", groups.slice(i, i + 150)).gte("observed_at", since90), "hist g") as never[]));
  }
  const groupOffers = groups.length
    ? (must(await db().from("offers").select("id, product_group_id, price, store, last_seen_at").in("product_group_id", groups).gte("last_seen_at", new Date(now.getTime() - 7 * 86_400_000).toISOString()), "group offers") as { id: string; product_group_id: string; price: number; store: string | null }[])
    : [];

  // ---- matches e estado de alertas
  const watchIds = [...new Set(pairs.map((p) => p.w.id))];
  const prevMatches = must(
    await db().from("matches").select("id, watch_id, offer_id, last_alert_price, last_alert_at, offers(title, product_group_id)").in("watch_id", watchIds).not("last_alert_at", "is", null).gte("last_alert_at", new Date(now.getTime() - 30 * 86_400_000).toISOString()),
    "matches alerted",
  ) as unknown as { id: string; watch_id: string; offer_id: string; last_alert_price: number | null; last_alert_at: string; offers: { title: string; product_group_id: string | null } | null }[];

  const profiles = must(await db().from("profiles").select("id, household_id, name, role"), "profiles") as ProfileRow[];
  const prefs = await loadPrefs(profiles.map((p) => p.id));

  for (const { c, w, relevance } of pairs) {
    const k = `${c.offer.source}|${c.offer.external_id}`;
    const s = stored.get(k);
    if (!s) continue;
    const prev = existing.get(k);
    const own = histRows.filter((h) => h.offer_id === s.id || (s.product_group_id && h.product_group_id === s.product_group_id));
    const dedupHist = [...new Map(own.map((h) => [`${h.offer_id}|${h.observed_at}`, h])).values()];
    const priceSince = new Date(prev?.last_price_change_at && Math.abs(prev.price - s.price) < 0.01 ? prev.last_price_change_at : nowIso);
    const refs = computeRefs(dedupHist, now, {
      excludeSince: !prev ? new Date(now.getTime() - 1000) : priceSince,
      otherStores: groupOffers.filter((g) => g.product_group_id === s.product_group_id && g.id !== s.id).map((g) => ({ price: Number(g.price) })),
    });
    const crit = parseCriteria(w.criteria_kind, w.criteria);
    const res = evaluateOffer({
      offer: { ...c.offer },
      refs,
      criteria: crit.success ? (crit.data as Record<string, unknown>) : {},
      sensitivity: w.sensitivity,
      thresholdAdjust: w.threshold_adjust,
      relevance,
      criteriaKind: (CRITERIA_KINDS as string[]).includes(w.criteria_kind) ? (w.criteria_kind as CriteriaKind) : "common",
      now,
    });
    stats.evaluated++;
    if (res.passed) stats.passed++;

    const up = must(
      await db()
        .from("matches")
        .upsert(
          {
            household_id: w.household_id,
            watch_id: w.id,
            offer_id: s.id,
            score: res.score,
            passed: res.passed,
            urgent: res.urgent,
            total_cost: res.total_cost,
            criteria_met: res.met,
            criteria_failed: res.failed,
            criteria_results: res.criteriaResults,
            reason: res.reason,
            breakdown: { ...res.breakdown, refs, flags: res.flags, threshold: res.threshold, relevance, required_failed: res.requiredFailed, real_discount_pct: res.realDiscountPct, urgent_reason: res.urgentReason },
          },
          { onConflict: "watch_id,offer_id" },
        )
        .select("id, last_alert_price, last_alert_at")
        .single(),
      "match upsert",
    ) as { id: string; last_alert_price: number | null; last_alert_at: string | null };

    // dedupe entre fontes: o mesmo produto (grupo ou título quase igual) já alertado neste monitoramento
    const similar = prevMatches.filter(
      (m) => m.watch_id === w.id && m.id !== up.id && m.offers &&
        ((s.product_group_id && m.offers.product_group_id === s.product_group_id) || titleSimilarity(m.offers.title, c.offer.title) >= 0.8),
    );
    const lastPrices = [up.last_alert_price, ...similar.map((m) => m.last_alert_price)].filter((x): x is number => x != null).map(Number);
    const watchAlerts = prevMatches.filter((m) => m.watch_id === w.id).map((m) => new Date(m.last_alert_at).getTime());
    const decision = alertDecision({
      passed: res.passed,
      urgent: res.urgent,
      total: res.total_cost,
      lastAlertPrice: lastPrices.length ? Math.min(...lastPrices) : null,
      watchLastAlertAt: watchAlerts.length ? new Date(Math.max(...watchAlerts)) : null,
      cooldownMinutes: w.cooldown_minutes,
      baselineUntil: w.baseline_until ? new Date(w.baseline_until) : null,
      sourceFirstRun: c.firstRun,
      now,
    });
    if (!decision.alert) {
      if (res.passed) log("debug", "sem alerta", { watch: w.id, offer: s.id, why: decision.why });
      continue;
    }
    stats.alerts++;
    if (res.urgent) stats.urgent++;
    if (dryRun) {
      log("info", "dry-run: alertaria", { watch: w.title, offer: c.offer.title, score: res.score, reason: res.reason });
      continue;
    }
    await db().from("matches").update({ last_alert_price: res.total_cost, last_alert_at: nowIso }).eq("id", up.id);
    prevMatches.push({ id: up.id, watch_id: w.id, offer_id: s.id, last_alert_price: res.total_cost, last_alert_at: nowIso, offers: { title: c.offer.title, product_group_id: s.product_group_id } });

    const recipients = w.recipient_profile_ids.length ? w.recipient_profile_ids : profiles.filter((p) => p.household_id === w.household_id).map((p) => p.id);
    const shortTitle = c.offer.title.length > 60 ? `${c.offer.title.slice(0, 57)}…` : c.offer.title;
    await enqueueMatch(
      {
        match_id: up.id,
        watch_id: w.id,
        watch_title: w.title,
        category_id: w.category_id,
        urgent: res.urgent,
        score: res.score,
        threshold: res.threshold,
        monitor: { frequency: w.frequency, interval_hours: w.interval_hours, daily_time: w.daily_time, daily_limit: w.daily_limit },
        title: `${res.urgent ? "⚡ " : ""}${shortTitle}`.slice(0, 80),
        body: `${c.offer.store ? `${c.offer.store} · ` : ""}${res.reason}`.replace(formatBRL(res.total_cost), `por ${formatBRL(res.total_cost)}`).slice(0, 240),
        image_url: c.offer.image_url ?? null,
      },
      recipients,
      prefs,
      now,
    );
  }
  return stats;
}

export type { SourceAdapter };
