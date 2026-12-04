"use client";

import { CalendarClock, CalendarX, Inbox } from "lucide-react";
import Link from "next/link";
import { CategoryIcon } from "@/components/domain/badges";
import { OfferCard, OfferCardSkeleton } from "@/components/domain/offer-card";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";
import { QueryView } from "@/components/patterns/query-view";
import { EmptyState } from "@/components/patterns/states";
import { StickyActionBar, StickyActionBarSpacer } from "@/components/patterns/sticky-action-bar";
import { buttonVariants } from "@/components/primitives/button";
import { Skeleton } from "@/components/primitives/skeleton";
import { useDigest, useSession } from "@/data/hooks";
import { partnerOf } from "@/domain/household";
import { digestHeadline, digestPeriodLabel, digestSubtitle, groupDigest } from "@/domain/notifications";

/**
 * Resumo agrupado (screens §12A). É um retrato do momento do envio: oferta que encerrou depois
 * continua aparecendo, marcada como "Oferta encerrada". Sem somar "economia potencial".
 */
export function DigestView({ id }: { id: string }) {
  const digest = useDigest(id);
  const session = useSession();
  const partner = session.data ? partnerOf(session.data.household) : null;
  const allLink = (
    <Link href="/achados" className={buttonVariants({ fullWidth: true })}>
      Ver todos os achados
    </Link>
  );
  return (
    <>
      <AppHeader title="Seu resumo" variant="detail" backHref="/achados" />
      <Main className="gap-5">
        <QueryView
          query={digest}
          skeleton={
            <div role="status" aria-busy="true" aria-label="Carregando resumo" className="flex flex-col gap-4">
              <Skeleton variant="circle" width={48} height={48} />
              <Skeleton width="80%" height={28} />
              <Skeleton width="40%" />
              <OfferCardSkeleton />
              <OfferCardSkeleton />
            </div>
          }
          errorTitle="Não conseguimos carregar seus avisos."
          notFound={
            <EmptyState
              icon={CalendarX}
              title="Este resumo não está mais disponível."
              action={
                <Link href="/achados" className={buttonVariants({ className: "mt-2" })}>
                  Ver achados
                </Link>
              }
            />
          }
        >
          {(d) =>
            d.offers.length === 0 ? (
              <EmptyState icon={Inbox} title="Nenhum achado disponível neste resumo." action={<div className="mt-2 w-full">{allLink}</div>} />
            ) : (
              <>
                <div className="flex flex-col gap-2">
                  <span className="flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
                    <CalendarClock aria-hidden size={24} />
                  </span>
                  <h2 className="text-h1">{digestHeadline(d.offers.length)}</h2>
                  <p className="text-label text-text-secondary">{digestPeriodLabel(d.periodStart, d.periodEnd, new Date())}</p>
                  {digestSubtitle(d.offers).map((l) => (
                    <p key={l} className="text-body text-text-secondary">
                      {l}
                    </p>
                  ))}
                </div>
                {groupDigest(d.offers).map((g) => (
                  <section key={g.categoryId} className="flex flex-col gap-3">
                    <h3 className="flex items-center gap-2 text-h3">
                      <CategoryIcon categoryId={g.categoryId} size={20} className="text-primary" />
                      {g.label}
                    </h3>
                    <ul className="flex flex-col gap-3">
                      {g.offers.map((o) => (
                        <li key={o.id}>
                          <OfferCard offer={o} partnerName={partner?.name} variant="compact" />
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
                <StickyActionBarSpacer />
                <StickyActionBar>{allLink}</StickyActionBar>
              </>
            )
          }
        </QueryView>
      </Main>
    </>
  );
}
