"use client";

import { ArrowDownUp, Bell, Radar, RefreshCw, SearchCheck, SearchX, Store as StoreIcon, UsersRound } from "lucide-react";
import { PullToRefresh } from "@/components/patterns/pull-to-refresh";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { OfferCard, OfferCardSkeleton } from "@/components/domain/offer-card";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";
import { BottomSheet } from "@/components/patterns/overlays";
import { QueryView } from "@/components/patterns/query-view";
import { Button, buttonVariants } from "@/components/primitives/button";
import { Checkbox, RadioGroup } from "@/components/primitives/choice-controls";
import { Chip, ChipRow } from "@/components/primitives/chip";
import { IconButton } from "@/components/primitives/icon-button";
import { TextField } from "@/components/primitives/text-field";
import { useFeed, useMonitors, useNotificationHistory, useSession, useStores } from "@/data/hooks";
import { CATEGORY_TREE } from "@/domain/categories";
import { feedSubtitle, partnerOf } from "@/domain/household";
import { personFilterLabel } from "@/domain/offers";
import { DEFAULT_FEED_FILTERS, type FeedFilters, type FeedSort, type PersonFilter, type RootCategoryId } from "@/domain/types";

const SORT_LABEL: Record<FeedSort, string> = { recent: "Mais recentes", discount: "Maior desconto real", score: "Maior score" };
const SORT_SHORT: Record<FeedSort, string> = { recent: "Recentes", discount: "Desconto", score: "Score" };

/** Filtros ↔ URL (?categoria=casa&pessoa=self&lojas=havan,amazon&ordem=discount&monitor=m1) para voltar com tudo preservado. */
function useFilters(): [FeedFilters, (f: Partial<FeedFilters>) => void] {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const filters: FeedFilters = {
    category: (sp.get("categoria") as RootCategoryId | null) ?? DEFAULT_FEED_FILTERS.category,
    person: (sp.get("pessoa") as PersonFilter | null) ?? "all",
    storeIds: sp.get("lojas")?.split(",").filter(Boolean) ?? [],
    monitorId: sp.get("monitor"),
    sort: (sp.get("ordem") as FeedSort | null) ?? "recent",
  };
  const set = (patch: Partial<FeedFilters>) => {
    const f = { ...filters, ...patch };
    const q = new URLSearchParams();
    if (f.category !== "all") q.set("categoria", f.category);
    if (f.person !== "all") q.set("pessoa", f.person);
    if (f.storeIds.length) q.set("lojas", f.storeIds.join(","));
    if (f.monitorId) q.set("monitor", f.monitorId);
    if (f.sort !== "recent") q.set("ordem", f.sort);
    const s = q.toString();
    router.replace(`${path}${s ? `?${s}` : ""}` as never, { scroll: false });
  };
  return [filters, set];
}

export function FeedView() {
  const [filters, setFilters] = useFilters();
  const session = useSession();
  const monitors = useMonitors();
  const stores = useStores();
  const history = useNotificationHistory("all");
  const feed = useFeed(filters);
  const [personOpen, setPersonOpen] = useState(false);
  const [storeOpen, setStoreOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);

  const household = session.data?.household;
  const partner = household ? partnerOf(household) : null;
  const items = useMemo(() => feed.data?.pages.flatMap((p) => p.items) ?? [], [feed.data]);
  const unread = (history.data ?? []).some((h) => !h.read);
  const activeFilters = (filters.category !== "all" ? 1 : 0) + (filters.person !== "all" ? 1 : 0) + (filters.storeIds.length ? 1 : 0) + (filters.monitorId ? 1 : 0);

  // "N novos achados": compara os ids exibidos com a próxima atualização, sem reordenar a lista sozinho
  const [shownIds, setShownIds] = useState<string[] | null>(null);
  useEffect(() => {
    if (items.length && shownIds === null) setShownIds(items.map((i) => i.id));
  }, [items, shownIds]);
  const newCount = shownIds ? items.filter((i) => !shownIds.includes(i.id)).length : 0;
  const listTop = useRef<HTMLHeadingElement>(null);
  const showNew = () => {
    setShownIds(items.map((i) => i.id));
    listTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const monitorName = filters.monitorId ? monitors.data?.find((m) => m.id === filters.monitorId)?.name : null;

  return (
    <>
      <AppHeader
        title="Achados"
        subtitle={household ? feedSubtitle(household) : "Boas oportunidades para vocês."}
        actions={
          <Link href="/ajustes/notificacoes/historico" aria-label={unread ? "Histórico de avisos, há avisos não lidos" : "Histórico de avisos"} className="relative inline-flex size-11 items-center justify-center rounded-md hover:bg-surface-muted">
            <Bell aria-hidden size={24} strokeWidth={1.75} />
            {unread && <span aria-hidden className="absolute right-2.5 top-2.5 size-2 rounded-full bg-danger ring-2 ring-background" />}
          </Link>
        }
      />
      <PullToRefresh onRefresh={() => feed.refetch()} />
      <Main className="gap-4">
        <div className="flex flex-col gap-2">
          <ChipRow label="Categorias">
            <Chip label="Todos" selected={filters.category === "all"} onSelect={() => setFilters({ category: "all" })} />
            {CATEGORY_TREE.map((c) => (
              <Chip key={c.id} label={c.name} selected={filters.category === c.id} onSelect={() => setFilters({ category: c.id })} />
            ))}
          </ChipRow>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" leadingIcon={UsersRound} onClick={() => setPersonOpen(true)} className="flex-1 basis-40">
              {personFilterLabel(filters.person, partner?.name ?? null)}
            </Button>
            <Button variant="outline" size="sm" leadingIcon={StoreIcon} onClick={() => setStoreOpen(true)} className="flex-1 basis-40">
              {filters.storeIds.length === 0 ? "Todas as lojas" : filters.storeIds.length === 1 ? (stores.data?.find((s) => s.id === filters.storeIds[0])?.name ?? "1 loja") : `${filters.storeIds.length} lojas`}
            </Button>
          </div>
          {monitorName && (
            <Chip variant="tag" label={`Monitoramento: ${monitorName}`} removable onRemove={() => setFilters({ monitorId: null })} />
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <h2 ref={listTop} className="scroll-mt-4 text-h3">
            Achados recentes
          </h2>
          <div className="flex items-center">
            <IconButton icon={RefreshCw} accessibleLabel="Atualizar achados" onClick={() => feed.refetch()} disabled={feed.isFetching} className={feed.isFetching ? "animate-[spin_1s_linear_infinite]" : ""} />
            <Button variant="ghost" size="sm" leadingIcon={ArrowDownUp} onClick={() => setSortOpen(true)} aria-label={`Ordenar: ${SORT_LABEL[filters.sort]}`}>
              {SORT_SHORT[filters.sort]}
            </Button>
          </div>
        </div>

        {newCount > 0 && (
          <button type="button" onClick={showNew} className="sticky top-2 z-(--app-z-sticky) self-center rounded-full bg-primary px-4 py-2 text-label text-on-primary shadow-md">
            {newCount === 1 ? "1 novo achado" : `${newCount} novos achados`}
          </button>
        )}

        <QueryView
          query={{ data: feed.data, error: feed.error, isPending: feed.isPending, dataUpdatedAt: feed.dataUpdatedAt, refetch: feed.refetch }}
          skeleton={
            <div role="status" className="flex flex-col gap-3" aria-busy="true" aria-label="Carregando achados">
              <OfferCardSkeleton />
              <OfferCardSkeleton />
              <OfferCardSkeleton />
            </div>
          }
          errorTitle="Não conseguimos carregar seus achados"
        >
          {() =>
            items.length === 0 ? (
              activeFilters > 0 ? (
                <EmptyBlock icon={SearchX} title="Nenhum achado com esses filtros" action={<Button variant="outline" onClick={() => setFilters(DEFAULT_FEED_FILTERS)}>Limpar filtros</Button>} />
              ) : monitors.data && monitors.data.length === 0 ? (
                <EmptyBlock icon={Radar} title="O que vamos procurar?" description="Crie seu primeiro monitoramento e deixe o Achados encontrar oportunidades." action={<Link href="/monitores/novo" className={buttonVariants()}>Criar monitoramento</Link>} />
              ) : (
                <EmptyBlock icon={SearchCheck} title="Nada que valha a pena por enquanto" description="Continuamos procurando. Quando aparecer algo bom, você vai saber." action={<Link href="/monitores" className={buttonVariants({ variant: "outline" })}>Ver meus monitoramentos</Link>} />
              )
            ) : (
              <div className="flex flex-col gap-3">
                <ul className="flex flex-col gap-3">
                  {(shownIds ? items.filter((i) => shownIds.includes(i.id)) : items).map((o) => (
                    <li key={o.id}>
                      <OfferCard offer={o} partnerName={partner?.name} />
                    </li>
                  ))}
                </ul>
                {feed.hasNextPage && (
                  <Button variant="outline" loading={feed.isFetchingNextPage} onClick={() => feed.fetchNextPage()}>
                    Carregar mais
                  </Button>
                )}
              </div>
            )
          }
        </QueryView>
      </Main>

      <BottomSheet open={personOpen} onOpenChange={setPersonOpen} title="Para quem">
        <RadioGroup
          legend="Para quem"
          hideLegend
          value={filters.person}
          onValueChange={(v) => {
            setFilters({ person: v as PersonFilter });
            setPersonOpen(false);
          }}
          options={(["all", "self", ...(partner ? ["partner"] : []), "both"] as PersonFilter[]).map((p) => ({ value: p, label: personFilterLabel(p, partner?.name ?? null) }))}
        />
      </BottomSheet>

      <StoreFilterSheet open={storeOpen} onOpenChange={setStoreOpen} selected={filters.storeIds} onApply={(ids) => setFilters({ storeIds: ids })} />

      <BottomSheet open={sortOpen} onOpenChange={setSortOpen} title="Ordenar achados">
        <RadioGroup
          legend="Ordenar"
          hideLegend
          value={filters.sort}
          onValueChange={(v) => {
            setFilters({ sort: v as FeedSort });
            setSortOpen(false);
          }}
          options={(Object.keys(SORT_LABEL) as FeedSort[]).map((s) => ({ value: s, label: SORT_LABEL[s], description: s === "discount" ? "Achados sem histórico suficiente aparecem no fim." : undefined }))}
        />
      </BottomSheet>
    </>
  );
}

function EmptyBlock({ icon: Icon, title, description, action }: { icon: typeof Radar; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <section className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <span className="flex size-20 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Icon aria-hidden size={40} strokeWidth={1.5} />
      </span>
      <h2 className="text-h2">{title}</h2>
      {description && <p className="max-w-80 text-body text-text-secondary">{description}</p>}
      {action}
    </section>
  );
}

function StoreFilterSheet({ open, onOpenChange, selected, onApply }: { open: boolean; onOpenChange: (o: boolean) => void; selected: string[]; onApply: (ids: string[]) => void }) {
  const stores = useStores();
  const [draft, setDraft] = useState<string[]>(selected);
  const [q, setQ] = useState("");
  useEffect(() => {
    if (open) setDraft(selected);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = (stores.data ?? []).filter((s) => s.supportStatus !== "unavailable" && s.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Lojas"
      variant="full"
      footer={
        <>
          <Button variant="outline" onClick={() => setDraft([])}>
            Limpar
          </Button>
          <Button
            onClick={() => {
              onApply(draft);
              onOpenChange(false);
            }}
          >
            Aplicar filtros
          </Button>
        </>
      }
    >
      <TextField label="Buscar loja" type="search" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="mt-2 flex flex-col">
        {list.map((s) => (
          <Checkbox
            key={s.id}
            label={s.name}
            description={s.domain}
            checked={draft.includes(s.id)}
            onCheckedChange={(c) => setDraft((d) => (c ? [...d, s.id] : d.filter((x) => x !== s.id)))}
          />
        ))}
        {list.length === 0 && <p className="py-4 text-body text-text-secondary">Não encontramos lojas com esse nome.</p>}
      </div>
    </BottomSheet>
  );
}

