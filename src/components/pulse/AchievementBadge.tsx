import { forwardRef } from "react";
import { cn } from "@/lib/utils";
import { Achievement } from "@/hooks/useAchievements";
import type { Icon } from "@phosphor-icons/react";
import { Lock, Target, Barbell, Trophy, Lightning, Fire, Crown, Star, Certificate, SunHorizon, Moon } from "@phosphor-icons/react";

// Keys match the `icon` strings stored in useAchievements.tsx's ACHIEVEMENTS
// data (a stable data contract) - they don't need to match the icon
// component's own identifier name.
const ICON_MAP: Record<string, Icon> = {
  Target,
  Dumbbell: Barbell,
  Trophy,
  Zap: Lightning,
  Flame: Fire,
  Crown,
  Star,
  Award: Certificate,
  Sunrise: SunHorizon,
  Moon,
};

interface AchievementBadgeProps {
  achievement: Achievement;
  unlocked: boolean;
  newlyUnlocked?: boolean;
  size?: "sm" | "md" | "lg";
  showDetails?: boolean;
}

export const AchievementBadge = forwardRef<HTMLDivElement, AchievementBadgeProps>(
  ({ achievement, unlocked, newlyUnlocked = false, size = "md", showDetails = true }, ref) => {
    const sizeClasses = {
      sm: "w-12 h-12 text-lg",
      md: "w-16 h-16 text-2xl",
      lg: "w-20 h-20 text-3xl",
    };

    return (
      <div ref={ref} className="flex flex-col items-center gap-2">
        <div
          className={cn(
            "rounded-full flex items-center justify-center transition-all duration-500",
            sizeClasses[size],
            unlocked
              ? "bg-primary/10 border-border"
              : "bg-muted/30 border-transparent border-dashed border-2 grayscale opacity-40",
            newlyUnlocked && "animate-glow-bloom"
          )}
        >
          {(() => {
            const IconComponent = ICON_MAP[achievement.icon];
            if (unlocked && IconComponent) {
              return <IconComponent className={cn("w-1/2 h-1/2", newlyUnlocked ? "animate-scale-in" : "")} />;
            }
            return <Lock className="w-1/3 h-1/3 text-muted-foreground/50" />;
          })()}
        </div>
        {showDetails && (
          <div className="text-center">
            <p
              className={cn(
                "text-xs font-medium",
                unlocked ? "text-foreground" : "text-muted-foreground"
              )}
            >
              {achievement.name}
            </p>
            {!unlocked && (
              <p className="text-xs text-muted-foreground">{achievement.condition}</p>
            )}
          </div>
        )}
      </div>
    );
  }
);

AchievementBadge.displayName = "AchievementBadge";
