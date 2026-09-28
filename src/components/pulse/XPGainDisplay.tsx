import { cn } from "@/lib/utils";
import { Sparkles, TrendingUp } from "lucide-react";

interface XPGainDisplayProps {
  totalXp: number;
  breakdown: string[];
  leveledUp?: boolean;
  newLevel?: number;
  className?: string;
}

export const XPGainDisplay = ({
  totalXp,
  breakdown,
  leveledUp,
  newLevel,
  className,
}: XPGainDisplayProps) => {
  return (
    <div className={cn("space-y-4", className)}>
      {/* XP Gained */}
      <div className="text-center">
        <div className="flex items-center justify-center gap-2">
          <Sparkles className="w-6 h-6 text-primary animate-pulse" />
          <span className="text-4xl font-bold text-primary">+{totalXp} XP</span>
        </div>
      </div>

      {/* Breakdown */}
      <div className="bg-muted/30 rounded-xl p-4 space-y-2">
        {breakdown.map((item, i) => (
          <div key={i} className="flex items-center gap-2 text-sm">
            <TrendingUp className="w-4 h-4 text-primary" />
            <span className="text-muted-foreground">{item}</span>
          </div>
        ))}
      </div>

      {/* Level Up */}
      {leveledUp && newLevel && (
        <div className="text-center py-4 animate-scale-in">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-primary/20 to-accent/20 rounded-full border border-primary/30">
            <Sparkles className="w-5 h-5 text-accent" />
            <span className="font-semibold text-foreground">Level Up! You're now Level {newLevel}</span>
          </div>
        </div>
      )}
    </div>
  );
};
