import { cn } from "@/lib/utils";
import { LevelBadge } from "./LevelBadge";
import { getHunterRank } from "@/lib/rank";
import { Star } from "@phosphor-icons/react";

interface XPBarProps {
  currentXp: number;
  xpToNext: number;
  xpInCurrentLevel?: number;
  progress: number;
  level: number;
  className?: string;
  showLabel?: boolean;
}

export const XPBar = ({
  currentXp,
  xpToNext,
  xpInCurrentLevel,
  progress,
  level,
  className,
  showLabel = true,
}: XPBarProps) => {
  // Use provided exact XP or fallback to calculation (though fallback may be slightly off due to rounding)
  const displayXp = xpInCurrentLevel ?? Math.floor((progress / 100) * xpToNext);
  const rank = getHunterRank(level);

  return (
    <div className={cn("w-full", className)}>
      {/* Level and XP Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <LevelBadge level={level} size="sm" />
          <div className="flex items-center gap-1">
            <Star className="w-3.5 h-3.5 text-primary fill-primary" />
            <span className="text-sm font-medium">{currentXp.toLocaleString()} XP</span>
          </div>
        </div>
        <span className="font-system text-xs text-muted-foreground tracking-wide">
          {rank.letter}-RANK · LV{level}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="relative h-3 bg-muted rounded-full overflow-hidden">
        <div
          className="absolute inset-y-0 left-0 bg-gradient-to-r from-primary to-accent rounded-full transition-all duration-500 ease-out"
          style={{ width: `${Math.min(progress, 100)}%` }}
        />
        <div
          className="absolute inset-y-0 left-0 bg-gradient-to-r from-primary/50 to-accent/50 rounded-full blur-sm transition-all duration-500 ease-out"
          style={{ width: `${Math.min(progress, 100)}%` }}
        />
      </div>

      {/* XP Progress Text */}
      {showLabel && (
        <div className="flex items-center justify-between mt-2">
          <span className="text-xs text-muted-foreground">
            {displayXp.toLocaleString()} / {xpToNext.toLocaleString()} XP
          </span>
          <span className="text-xs text-primary font-medium">
            {Math.floor(progress)}% complete
          </span>
        </div>
      )}
    </div>
  );
};