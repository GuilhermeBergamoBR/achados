import { CircleSlash, Sparkles, Zap } from "lucide-react";
import Link from "next/link";
import type { OfferSummary } from "@/domain/types";
import { cn } from "@/lib/cn";
import { formatCents } from "@/lib/money";
import { CategoryIcon, PersonaBadge } from "./badges";
import { PriceDisplay, ScoreIndicator } from "./price-display";
import { RelativeTime } from "./relative-time";

/**
 * Card de achado (screens §5). O card inteiro é um link, sem botões aninhados.
 * Ordem: categoria + tempo · miniatura 80 + nome · preço · desconto real + normal · motivo · loja + score + pessoa.
 */
export function OfferCard({ offer, partnerName, variant = "default" }: { offer: OfferSummary; partnerName?: string | null; variant?: "default" | "compact" }) {
  const expired = offer.status === "expired";
  const compact = variant === "compact";
  const label = `${offer.title}, ${formatCents(offer.priceCents)}${offer.realDiscountPct !== null ? `, ${Math.round(offer.realDiscountPct)}% abaixo do normal` : ""}${expired ? ", oferta encerrada" : ""}${offer.unread ? ", não lido" : ""}`;
  return (
    <Link
      href={`/achados/${offer.id}` as never}
      aria-label={label}
      className={cn("press group flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 hover:bg-surface-muted")}
    >
      <div className="flex items-center justify-between gap-2 text-caption text-text-secondary">
        <span className="flex min-w-0 items-center gap-1.5">
          <CategoryIcon categoryId={offer.categoryId} size={16} />
          <span className="truncate">
            {offer.categoryLabel}
            {offer.subcategoryLabel && ` · ${offer.subcategoryLabel}`}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {offer.unread && <span aria-hidden className="size-2 rounded-full bg-primary" />}
          <RelativeTime date={offer.discoveredAt} />
        </span>
      </div>

      {(offer.urgentReason || expired) && (
        <span className={cn("inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-0.5 text-caption", expired ? "bg-surface-muted text-text-secondary" : "bg-warning-soft text-warning")}>
          {expired ? <CircleSlash aria-hidden size={14} /> : <Zap aria-hidden size={14} />}
          {expired ? "Oferta encerrada" : offer.urgentReason}
        </span>
      )}

      <div className="flex gap-3">
        {!compact && (
          <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface-muted text-text-secondary">
            {offer.imageUrl ? (
              // imagens de lojas variadas: contain, sem cortar o produto
              // eslint-disable-next-line @next/next/no-img-element
              <img src={offer.imageUrl} alt="" loading="lazy" className="size-full object-contain" />
            ) : (
              <CategoryIcon categoryId={offer.categoryId} size={32} />
            )}
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className={cn("break-words text-body-strong", offer.unread && "font-bold")}>{offer.title}</p>
          <PriceDisplay priceCents={offer.priceCents} unit={offer.priceUnit} normalPriceCents={offer.normalPriceCents} realDiscountPct={offer.realDiscountPct} variant={compact ? "compact" : "card"} expired={expired} />
        </div>
      </div>

      {!compact && (
        <p className="flex items-start gap-2 rounded-md bg-surface-muted p-3 text-caption text-text-secondary">
          <Sparkles aria-hidden size={16} className="mt-px shrink-0 text-primary" />
          <span>{offer.reason}</span>
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <span className="min-w-0 truncate text-caption text-text-secondary">{offer.storeName}</span>
        <span className="flex items-center gap-2">
          <ScoreIndicator score={offer.score} />
          <PersonaBadge recipient={offer.recipient} partnerName={partnerName ?? undefined} />
        </span>
      </div>
    </Link>
  );
}

export function OfferCardSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
      <div className="flex justify-between">
        <span className="h-4 w-28 rounded-xs bg-skeleton" />
        <span className="h-4 w-14 rounded-xs bg-skeleton" />
      </div>
      <div className="flex gap-3">
        <span className="size-20 rounded-md bg-skeleton" />
        <div className="flex flex-1 flex-col gap-2">
          <span className="h-5 w-4/5 rounded-xs bg-skeleton" />
          <span className="h-7 w-2/5 rounded-xs bg-skeleton" />
          <span className="h-4 w-3/5 rounded-xs bg-skeleton" />
        </div>
      </div>
      <span className="h-12 rounded-md bg-skeleton" />
      <span className="h-5 w-1/2 rounded-xs bg-skeleton" />
    </div>
  );
}
