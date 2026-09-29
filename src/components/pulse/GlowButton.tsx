import { cn } from "@/lib/utils";
import { ButtonHTMLAttributes, forwardRef } from "react";
import { CircleNotch } from "@phosphor-icons/react";

interface GlowButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "outline" | "danger";
  size?: "sm" | "md" | "lg" | "xl";
  loading?: boolean;
}

const variantStyles = {
  primary:   "glow-button text-primary-foreground font-semibold",
  secondary: "bg-muted border border-border/60 text-foreground hover:border-primary/40 hover:bg-muted/80 transition-all duration-200",
  ghost:     "bg-transparent text-foreground hover:bg-muted/60 transition-all duration-200",
  outline:   "bg-transparent border border-primary/40 text-primary hover:bg-primary/10 hover:border-primary/70 transition-all duration-200",
  danger:    "bg-destructive/10 border border-destructive/40 text-destructive hover:bg-destructive/20 transition-all duration-200",
};

const sizeStyles = {
  sm: "px-4 py-2 text-sm rounded-lg",
  md: "px-6 py-3 text-sm rounded-xl",
  lg: "px-8 py-4 text-base rounded-xl",
  xl: "px-10 py-5 text-lg rounded-2xl",
};

export const GlowButton = forwardRef<HTMLButtonElement, GlowButtonProps>(
  ({ className, variant = "primary", size = "md", loading = false, disabled, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          "relative font-medium transition-all duration-200",
          "focus:outline-none focus:ring-2 focus:ring-primary/40 focus:ring-offset-2 focus:ring-offset-background",
          "disabled:opacity-40 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-none",
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      >
        <span className={cn("relative z-10 flex items-center justify-center gap-2", loading && "opacity-0")}>
          {children}
        </span>
        {loading && (
          <span className="absolute inset-0 flex items-center justify-center z-10">
            <CircleNotch className="w-5 h-5 animate-spin" />
          </span>
        )}
      </button>
    );
  }
);

GlowButton.displayName = "GlowButton";
