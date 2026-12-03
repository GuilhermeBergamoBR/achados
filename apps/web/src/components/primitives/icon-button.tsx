import type { LucideIcon } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "aria-label"> {
  icon: LucideIcon;
  /** nome acessível obrigatório (botão só com ícone) */
  accessibleLabel: string;
  variant?: "ghost" | "outline" | "filled";
  pressed?: boolean;
  iconSize?: 20 | 24;
  /** ponto de "não lido" (ex.: sino com avisos novos) */
  dot?: boolean;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon: Icon, accessibleLabel, variant = "ghost", pressed, iconSize = 24, dot, className, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={accessibleLabel}
      aria-pressed={pressed}
      className={cn(
        "press relative inline-flex size-11 shrink-0 items-center justify-center rounded-md text-text-primary disabled:opacity-60",
        variant === "ghost" && "hover:bg-surface-muted",
        variant === "outline" && "border border-border-strong bg-surface hover:bg-surface-muted",
        variant === "filled" && "bg-primary text-on-primary hover:bg-primary-hover",
        pressed && "bg-surface-selected",
        className,
      )}
      {...rest}
    >
      <Icon aria-hidden size={iconSize} strokeWidth={1.75} />
      {dot && <span aria-hidden className="absolute right-2.5 top-2.5 size-2 rounded-full bg-danger ring-2 ring-background" />}
    </button>
  );
});
