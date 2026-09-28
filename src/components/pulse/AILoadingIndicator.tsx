import { forwardRef } from "react";
import { cn } from "@/lib/utils";

interface AILoadingIndicatorProps {
  className?: string;
  text?: string;
}

export const AILoadingIndicator = forwardRef<HTMLDivElement, AILoadingIndicatorProps>(
  ({ className, text = "AI is thinking..." }, ref) => {
    return (
      <div ref={ref} className={cn("flex items-center gap-3", className)}>
        <div className="relative w-6 h-6">
          <div className="absolute inset-0 rounded-full bg-primary/30 ai-pulse" />
          <div className="absolute inset-1 rounded-full bg-primary/50 ai-pulse" style={{ animationDelay: "0.3s" }} />
          <div className="absolute inset-2 rounded-full bg-primary ai-pulse" style={{ animationDelay: "0.6s" }} />
        </div>
        <span className="text-sm text-muted-foreground animate-pulse">{text}</span>
      </div>
    );
  }
);

AILoadingIndicator.displayName = "AILoadingIndicator";
