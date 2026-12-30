import { LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export const buttonVariants = [
  "primary",
  "secondary",
  "outline",
  "ghost",
  "destructive",
  "link",
] as const;
export type ButtonVariant = (typeof buttonVariants)[number];
type ButtonSize = "sm" | "default" | "lg" | "icon";

const variants: Record<ButtonVariant, string> = {
  primary:
    "border border-transparent bg-primary text-primary-foreground group-hover:bg-primary/90",
  secondary:
    "border border-transparent bg-secondary text-foreground group-hover:bg-border",
  outline:
    "border border-border bg-surface text-foreground group-hover:bg-accent",
  ghost:
    "border border-transparent text-foreground group-hover:bg-accent",
  destructive:
    "border border-transparent bg-danger text-primary-foreground group-hover:bg-danger/90",
  link: "border border-transparent text-primary underline-offset-4 group-hover:underline",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 px-2.5 text-xs leading-none",
  default: "h-9 gap-1.5 px-3 text-xs leading-none",
  lg: "h-11 gap-2 px-4 text-sm leading-none",
  icon: "size-8 p-0 text-xs leading-none",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "default",
  type = "button",
  loading = false,
  disabled,
  children,
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "group inline-flex items-center justify-center rounded-field disabled:opacity-55",
        size === "sm" ? "min-h-8 min-w-8" : "min-h-10 min-w-10",
        className,
      )}
    >
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-field font-medium transition-colors duration-150 ease-interaction",
          variants[variant],
          sizes[size],
        )}
      >
        {loading && (
          <LoaderCircle
            aria-hidden
            className={cn(
              "animate-spin",
              size === "sm" ? "size-3.5" : "size-4",
            )}
          />
        )}
        {children}
      </span>
    </button>
  );
}
