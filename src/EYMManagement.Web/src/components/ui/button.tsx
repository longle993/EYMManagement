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
  primary: "bg-primary text-primary-foreground group-hover:bg-primary/90",
  secondary: "bg-secondary text-foreground group-hover:bg-border",
  outline:
    "border border-border bg-surface text-foreground group-hover:bg-accent",
  ghost: "text-foreground group-hover:bg-accent",
  destructive: "bg-danger text-primary-foreground group-hover:bg-danger/90",
  link: "text-primary underline-offset-4 group-hover:underline",
};

const sizes: Record<ButtonSize, string> = {
  sm: "min-h-8 px-2.5",
  default: "min-h-10 px-3",
  lg: "min-h-12 px-4",
  icon: "size-9 p-0",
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
        "group inline-flex min-h-11 min-w-11 items-center justify-center rounded-field disabled:opacity-55",
        className,
      )}
    >
      <span
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-field text-sm font-medium transition-colors duration-150 ease-interaction",
          variants[variant],
          sizes[size],
        )}
      >
        {loading && (
          <LoaderCircle aria-hidden className="size-4 animate-spin" />
        )}
        {children}
      </span>
    </button>
  );
}
