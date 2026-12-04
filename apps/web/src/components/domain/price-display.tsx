import { TrendingDown } from "lucide-react";
import { realDiscountLabel } from "@/domain/offers";
import { cn } from "@/lib/cn";
import { formatCents } from "@/lib/money";

/**
 * Preço atual + desconto REAL (histórico) + preço normal. O desconto anunciado pela loja nunca aparece
 * como equivalente; e o preço normal NUNCA é riscado (não é um preço "de" da loja).
 */
export function PriceDisplay({
  priceCents,
  unit,
  normalPriceCents,
  realDiscountPct,
  variant = "card",
  expired,
}: {
  priceCents: number;
  unit?: string | null;
  normalPriceCents: number | null;
  realDiscountPct: number | null;
  variant?: "card" | "hero" | "compact";
  expired?: boolean;
}) {
  const known = realDiscountPct !== null;
  return (
    <div className="flex flex-col gap-0.5">
      <p className="flex flex-wrap items-baseline gap-x-1.5">
        <span className={cn("tabular", variant === "hero" ? "text-price-large" : variant === "compact" ? "text-h3" : "text-price", expired ? "text-text-secondary" : "text-text-primary")}>
          {formatCents(priceCents)}
        </span>
        {unit && <span className="text-caption text-text-secondary">{unit}</span>}
      </p>
      {known ? (
        <p className={cn("flex items-center gap-1 text-success", variant === "hero" ? "text-body-strong" : "text-label")}>
          <TrendingDown aria-hidden size={variant === "hero" ? 18 : 16} strokeWidth={2} />
          {realDiscountLabel(realDiscountPct)}
        </p>
      ) : (
        <p className="text-caption text-text-secondary">Ainda sem histórico suficiente</p>
      )}
      {known && normalPriceCents !== null && variant !== "compact" && (
        <p className="text-caption text-text-secondary">
          {variant === "hero" ? "Preço normal" : "Normal"}: <span className="tabular">{formatCents(normalPriceCents)}</span>
        </p>
      )}
    </div>
  );
}

/** "Score 92": informativo, nunca protagonista nem "probabilidade de economia". */
export function ScoreIndicator({ score, className }: { score: number | null; className?: string }) {
  return (
    <span className={cn("text-caption text-score tabular", className)}>
      {score === null ? "Sem score" : (
        <>
          Score <span className="font-semibold">{score}</span>
        </>
      )}
    </span>
  );
}
