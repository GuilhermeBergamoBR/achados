"use client";

import { CalendarClock, EllipsisVertical, ExternalLink, Info, Pencil, PauseCircle, SearchX, Share2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CategoryIcon, PersonaBadge } from "@/components/domain/badges";
import { CriterionChecklist, StoreComparison } from "@/components/domain/criteria-and-stores";
import { FeedbackActions } from "@/components/domain/feedback-actions";
import { PriceDisplay } from "@/components/domain/price-display";
import { PriceHistoryChart } from "@/components/domain/price-history-chart";
import { RelativeTime } from "@/components/domain/relative-time";
import { WhyGoodPanel } from "@/components/domain/why-good-panel";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";
import { BottomSheet } from "@/components/patterns/overlays";
import { QueryView } from "@/components/patterns/query-view";
import { EmptyState } from "@/components/patterns/states";
import { StickyActionBar, StickyActionBarSpacer } from "@/components/patterns/sticky-action-bar";
import { useToast } from "@/components/patterns/toast";
import { Button, buttonVariants } from "@/components/primitives/button";
import { IconButton } from "@/components/primitives/icon-button";
import { Skeleton } from "@/components/primitives/skeleton";
import { useMarkOpened, useMonitorMutations, useOffer, useSession, useSetFeedback } from "@/data/hooks";
import type { FeedbackValue } from "@/domain/types";
import { useOnline } from "@/data/online";
import { partnerOf } from "@/domain/household";
import { announcedDiscountLabel } from "@/domain/offers";
import { formatAbsolute } from "@/lib/dates";
import { formatCents } from "@/lib/money";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-h3">{title}</h2>
      {children}
    </section>
  );
}

function DetailSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Carregando achado" className="flex flex-col gap-6">
      <Skeleton variant="image" height={168} className="w-full" />
      <div className="flex flex-col gap-2">
        <Skeleton width="40%" />
        <Skeleton width="85%" height={28} />
        <Skeleton width="45%" height={36} />
      </div>
      <Skeleton variant="card" height={140} />
      <Skeleton variant="chart" />
    </div>
  );
}

export function OfferDetailView({ id, feedbackFromPush = null }: { id: string; feedbackFromPush?: FeedbackValue | null }) {
  const offer = useOffer(id);
  const pushFeedback = useSetFeedback(id);
  const appliedPush = useRef(false);
  const session = useSession();
  const markOpened = useMarkOpened();
  const { setPaused } = useMonitorMutations();
  const online = useOnline();
  const toast = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [discountInfo, setDiscountInfo] = useState(false);
  const partner = session.data ? partnerOf(session.data.household) : null;

  // abrir o detalhe (pelo feed ou pelo push ?n=) marca como lido
  useEffect(() => {
    if (offer.data?.unread) markOpened.mutate(id);
  }, [offer.data?.unread, id]); // eslint-disable-line react-hooks/exhaustive-deps

  // feedback dado pelos botões da notificação: aplica uma vez e limpa a URL
  useEffect(() => {
    if (!feedbackFromPush || !offer.data || appliedPush.current) return;
    appliedPush.current = true;
    if (offer.data.myFeedback !== feedbackFromPush) pushFeedback.mutate(feedbackFromPush, { onSuccess: () => toast({ message: "Obrigado! Vamos considerar sua avaliação.", variant: "success" }) });
    window.history.replaceState(null, "", window.location.pathname);
  }, [feedbackFromPush, offer.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const share = async () => {
    setMenuOpen(false);
    const o = offer.data;
    if (!o) return;
    const url = window.location.href;
    const text = `${o.title} por ${formatCents(o.priceCents)}`;
    try {
      if (navigator.share) await navigator.share({ title: o.title, text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        toast({ message: "Link copiado.", variant: "success" });
      }
    } catch {
      /* a pessoa cancelou o compartilhamento */
    }
  };

  return (
    <>
      <AppHeader title="Detalhe do achado" variant="detail" backHref="/achados" actions={offer.data && <IconButton icon={EllipsisVertical} accessibleLabel="Opções do achado" onClick={() => setMenuOpen(true)} />} />
      <Main>
        <QueryView
          query={offer}
          skeleton={<DetailSkeleton />}
          errorTitle="Não conseguimos carregar os detalhes."
          notFound={
            <EmptyState
              icon={SearchX}
              title="Não encontramos este achado."
              description="Ele pode ter sido removido ou o link é antigo."
              action={
                <Link href="/achados" className={buttonVariants({ className: "mt-2" })}>
                  Voltar aos achados
                </Link>
              }
            />
          }
        >
          {(o) => {
            const expired = o.status === "expired";
            return (
              <>
                {/* hero: imagem contida; sem foto, ilustração da categoria (não inventamos a imagem do item) */}
                <div className="flex h-42 items-center justify-center overflow-hidden rounded-lg bg-surface text-text-secondary">
                  {o.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={o.imageUrl} alt={`Imagem ilustrativa: ${o.title}`} className="size-full object-contain" />
                  ) : (
                    <CategoryIcon categoryId={o.categoryId} size={56} />
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <p className="flex items-center gap-1.5 text-caption text-text-secondary">
                    <CategoryIcon categoryId={o.categoryId} size={16} />
                    {o.categoryLabel}
                    {o.subcategoryLabel && ` · ${o.subcategoryLabel}`}
                  </p>
                  <h2 className="text-h1 break-words">{o.title}</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-body text-text-secondary">{o.storeName}</span>
                    <PersonaBadge recipient={o.recipient} partnerName={partner?.name} />
                  </div>
                </div>

                {expired && (
                  <div role="status" className="rounded-md bg-surface-muted p-4">
                    <p className="text-body-strong">Essa oferta não está mais disponível.</p>
                    <p className="text-caption text-text-secondary">Último preço observado em {formatAbsolute(o.verifiedAt)}.</p>
                  </div>
                )}

                <section aria-label="Preço" className="flex flex-col gap-2">
                  <PriceDisplay priceCents={o.priceCents} unit={o.priceUnit} normalPriceCents={o.normalPriceCents} realDiscountPct={o.realDiscountPct} variant="hero" expired={expired} />
                  {announcedDiscountLabel(o.announcedDiscountPct) && (
                    <p className="flex flex-wrap items-center gap-x-2 text-caption text-text-secondary">
                      {announcedDiscountLabel(o.announcedDiscountPct)}
                      <button type="button" onClick={() => setDiscountInfo(true)} className="flex min-h-11 items-center gap-1 text-primary underline underline-offset-4">
                        <Info aria-hidden size={14} /> Entenda a diferença
                      </button>
                    </p>
                  )}
                  {o.fulfillment && <p className="text-body">{o.fulfillment}</p>}
                  <p className="flex items-center gap-1.5 text-caption text-text-secondary">
                    <CalendarClock aria-hidden size={14} />
                    Verificado <RelativeTime date={o.verifiedAt} absolute className="lowercase" />
                    {!online && " (pode ter mudado)"}
                  </p>
                </section>

                <WhyGoodPanel summary={o.why.summary} evidence={o.why.evidence} score={o.score} scoreGroups={o.scoreGroups} />

                <Section title="Histórico de preço">
                  <div className="rounded-lg border border-border bg-surface p-4">
                    <PriceHistoryChart points={o.history} normalPriceCents={o.normalPriceCents} sampleCount={o.historySampleCount} since={o.historySince} />
                  </div>
                </Section>

                <Section title="Combina com o que você procura?">
                  <p className="text-caption text-text-secondary">Monitoramento: {o.monitorName}</p>
                  <CriterionChecklist items={o.criteria} editHref={`/monitores/${o.monitorId}/editar?step=5`} />
                </Section>

                <Section title="Compare em outras lojas">
                  <StoreComparison items={o.comparisons} />
                </Section>

                <FeedbackActions offerId={o.id} feedback={o.myFeedback} monitorId={o.monitorId} monitorShared={o.monitorShared} monitorPaused={o.monitorPaused} disabled={!online} />

                <StickyActionBarSpacer withCaption />
                <StickyActionBar caption={online ? "O preço pode mudar na loja." : "Você precisa de internet para abrir a loja."}>
                  {online ? (
                    <a href={o.storeUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ fullWidth: true })}>
                      <ExternalLink aria-hidden size={20} />
                      {expired ? "Consultar na loja" : o.ctaLabel}
                    </a>
                  ) : (
                    <Button disabled fullWidth leadingIcon={ExternalLink}>
                      {o.ctaLabel}
                    </Button>
                  )}
                </StickyActionBar>

                <BottomSheet open={discountInfo} onOpenChange={setDiscountInfo} title="Dois descontos diferentes" footer={<Button onClick={() => setDiscountInfo(false)}>Entendi</Button>}>
                  <div className="flex flex-col gap-4 text-body">
                    <div>
                      <p className="text-body-strong">Desconto real</p>
                      <p className="text-text-secondary">Comparação com os preços que observamos para esta mesma oferta.</p>
                    </div>
                    <div>
                      <p className="text-body-strong">Desconto anunciado</p>
                      <p className="text-text-secondary">Comparação com o preço de referência informado pela loja{o.merchantReferencePriceCents ? ` (${formatCents(o.merchantReferencePriceCents)})` : ""}.</p>
                    </div>
                    <p>Usamos o desconto real para avaliar a qualidade do achado.</p>
                  </div>
                </BottomSheet>

                <BottomSheet open={menuOpen} onOpenChange={setMenuOpen} title="Opções do achado">
                  <div className="flex flex-col">
                    <Button variant="ghost" className="justify-start" leadingIcon={Share2} onClick={share}>
                      Compartilhar
                    </Button>
                    <Link href={`/monitores/${o.monitorId}/editar` as never} className={buttonVariants({ variant: "ghost", className: "justify-start" })}>
                      <Pencil aria-hidden size={20} /> Editar monitoramento
                    </Link>
                    {!o.monitorPaused && !o.monitorShared && (
                      <Button
                        variant="ghost"
                        className="justify-start"
                        leadingIcon={PauseCircle}
                        disabled={!online}
                        onClick={() =>
                          setPaused.mutate(
                            { id: o.monitorId, paused: true },
                            {
                              onSuccess: () => {
                                setMenuOpen(false);
                                toast({ message: "Monitoramento pausado.", variant: "success" });
                              },
                            },
                          )
                        }
                      >
                        Pausar monitoramento
                      </Button>
                    )}
                  </div>
                </BottomSheet>
              </>
            );
          }}
        </QueryView>
      </Main>
    </>
  );
}
