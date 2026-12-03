import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { LucideIcon } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Spinner } from "./spinner";

export const buttonVariants = cva(
  "press relative inline-flex select-none items-center justify-center gap-2 rounded-md text-body-strong whitespace-normal text-center disabled:cursor-not-allowed disabled:opacity-60",
  {
    variants: {
      variant: {
        primary: "bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-pressed",
        secondary: "bg-primary-soft text-primary hover:bg-surface-selected",
        outline: "border border-border-strong bg-surface text-text-primary hover:bg-surface-muted",
        ghost: "bg-transparent text-primary hover:bg-surface-muted",
        danger: "bg-danger-soft text-danger hover:bg-surface-selected",
      },
      size: {
        sm: "min-h-11 px-3",
        md: "min-h-12 px-4",
        lg: "min-h-13 px-5",
      },
      fullWidth: { true: "w-full" },
    },
    defaultVariants: { variant: "primary", size: "lg" },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  loading?: boolean;
  /** texto anunciado enquanto carrega (ex.: "Enviando link...") */
  loadingLabel?: string;
  leadingIcon?: LucideIcon;
  trailingIcon?: LucideIcon;
  asChild?: boolean;
  children: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, size, fullWidth, loading = false, loadingLabel, leadingIcon: Lead, trailingIcon: Trail, asChild, className, children, disabled, type = "button", onClick, ...rest },
  ref,
) {
  const Comp = asChild ? Slot : "button";
  const content = asChild ? (
    children
  ) : (
    <>
      {/* mantém a largura durante o carregamento: o conteúdo fica invisível, não some */}
      <span className={cn("inline-flex items-center gap-2", loading && "invisible")}>
        {Lead && <Lead aria-hidden size={20} strokeWidth={1.75} />}
        {children}
        {Trail && <Trail aria-hidden size={20} strokeWidth={1.75} />}
      </span>
      {loading && (
        <span className="absolute inset-0 inline-flex items-center justify-center gap-2">
          <Spinner />
          {loadingLabel && <span>{loadingLabel}</span>}
        </span>
      )}
    </>
  );
  return (
    <Comp
      ref={ref}
      type={asChild ? undefined : type}
      className={cn(buttonVariants({ variant, size, fullWidth }), className)}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined}
      // impede envio duplicado mesmo se o disabled não tiver sido aplicado ainda
      onClick={loading ? (e) => e.preventDefault() : onClick}
      {...rest}
    >
      {content}
    </Comp>
  );
});
