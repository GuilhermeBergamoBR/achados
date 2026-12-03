import { cn } from "@/lib/cn";

export type SkeletonVariant = "text" | "image" | "circle" | "card" | "chart";

const base: Record<SkeletonVariant, string> = {
  text: "h-4 rounded-xs",
  image: "rounded-md",
  circle: "rounded-full",
  card: "rounded-lg",
  chart: "h-46 rounded-md",
};

/** Mesmas dimensões do conteúdo final; shimmer de 1400ms (estático com reduced motion). */
export function Skeleton({ variant = "text", width, height, className }: { variant?: SkeletonVariant; width?: number | string; height?: number | string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("block bg-[linear-gradient(90deg,var(--app-skeleton)_25%,var(--app-skeleton-highlight)_50%,var(--app-skeleton)_75%)] bg-[length:200%_100%] animate-[shimmer_var(--app-duration-skeleton)_linear_infinite]", base[variant], className)}
      style={{ width, height }}
    />
  );
}
