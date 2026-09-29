import { cn } from "@/lib/utils";
import { Star } from "@phosphor-icons/react";

interface LevelBadgeProps {
  level: number;
  size?: "sm" | "md" | "lg";
  className?: string;
  showLabel?: boolean;
}

export const LevelBadge = ({
  level,
  size = "md",
  className,
  showLabel = true,
}: LevelBadgeProps) => {
  const sizeClasses = {
    sm: "w-8 h-8 text-xs",
    md: "w-12 h-12 text-sm",
    lg: "w-16 h-16 text-lg",
  };

  const iconSizes = {
    sm: "w-3 h-3",
    md: "w-4 h-4",
    lg: "w-6 h-6",
  };

  return (
    <div className={cn("flex flex-col items-center gap-1", className)}>
      <div
        className={cn(
          "relative flex items-center justify-center rounded-full bg-gradient-to-br from-primary to-accent font-bold text-primary-foreground",
          sizeClasses[size]
        )}
      >
        <span className="relative z-10">{level}</span>
        <div className="absolute inset-0 rounded-full bg-primary/30 blur-md" />
      </div>
      {showLabel && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Star className={iconSizes[size]} />
          <span>Level</span>
        </div>
      )}
    </div>
  );
};
