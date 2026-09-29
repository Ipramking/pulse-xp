import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface SystemWindowProps {
  open: boolean;
  label?: string; // defaults to "SYSTEM"
  title: string;
  children?: React.ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
  /** "primary" (default) for good-news moments like level-up; "destructive"
   * for warnings/penalties — same HUD chrome, a red tint instead of cyan. */
  accent?: "primary" | "destructive";
}

/** Corner bracket — the angular HUD frame accent used on each corner. */
const CornerBracket = ({ className, accentClass }: { className: string; accentClass: string }) => (
  <div className={cn("absolute w-5 h-5", accentClass, className)} />
);

/** A full-screen "System" notification panel, styled after the hunter-system
 * HUD in gamified-RPG fiction — used for moments that should feel like a
 * real event (level up, quest cleared), not routine UI chrome. */
export const SystemWindow = ({
  open,
  label = "SYSTEM",
  title,
  children,
  onDismiss,
  dismissLabel = "Continue",
  accent = "primary",
}: SystemWindowProps) => {
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFlash(true);
    const t = setTimeout(() => setFlash(false), 350);
    return () => clearTimeout(t);
  }, [open]);

  if (!open) return null;

  const isDestructive = accent === "destructive";
  const accentBorderClass = isDestructive ? "border-destructive" : "border-primary";

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center px-5 bg-background/70 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-sm animate-scale-in">
        {/* Brief bright flash on materialize */}
        {flash && (
          <div className={cn("absolute inset-0 rounded-lg motion-safe:animate-fade-out pointer-events-none", isDestructive ? "bg-destructive/20" : "bg-primary/25")} />
        )}

        <div
          className={cn(
            "relative rounded-lg bg-card/95 px-6 py-7 border",
            isDestructive
              ? "border-destructive/25 shadow-[0_0_50px_hsl(var(--destructive)/0.15)]"
              : "border-primary/25 shadow-[0_0_50px_hsl(var(--primary)/0.15)]"
          )}
        >
          <CornerBracket accentClass={accentBorderClass} className="top-0 left-0 border-t-2 border-l-2 rounded-tl-md" />
          <CornerBracket accentClass={accentBorderClass} className="top-0 right-0 border-t-2 border-r-2 rounded-tr-md" />
          <CornerBracket accentClass={accentBorderClass} className="bottom-0 left-0 border-b-2 border-l-2 rounded-bl-md" />
          <CornerBracket accentClass={accentBorderClass} className="bottom-0 right-0 border-b-2 border-r-2 rounded-br-md" />

          <p className={cn("font-system text-[11px] tracking-[0.3em] text-center mb-4", isDestructive ? "text-destructive/80" : "text-primary/80")}>
            [ {label} ]
          </p>

          <h2 className="text-2xl font-bold text-center text-foreground mb-4">{title}</h2>

          {children && <div className="font-system text-sm text-center space-y-2">{children}</div>}

          {onDismiss && (
            <button
              onClick={onDismiss}
              className={cn(
                "mt-6 w-full h-11 rounded-md border font-medium text-sm active:scale-[0.98] transition-all",
                isDestructive
                  ? "bg-destructive/10 border-destructive/30 text-destructive hover:bg-destructive/15"
                  : "bg-primary/10 border-primary/30 text-primary hover:bg-primary/15"
              )}
            >
              {dismissLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
