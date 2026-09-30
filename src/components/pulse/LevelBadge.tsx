import { cn } from "@/lib/utils";
import { getHunterRank } from "@/lib/rank";

interface LevelBadgeProps {
  level: number;
  specialRank?: "SS" | "SSS" | null;
  size?: "sm" | "md" | "lg";
  className?: string;
  showLabel?: boolean;
}

const HEX_CLIP = "polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)";

export const LevelBadge = ({
  level,
  specialRank,
  size = "md",
  className,
  showLabel = true,
}: LevelBadgeProps) => {
  const rank = getHunterRank(level, specialRank);
  const isMultiChar = rank.letter.length > 1;

  const sizeClasses = {
    sm: "w-9 h-9",
    md: "w-14 h-14",
    lg: "w-[4.5rem] h-[4.5rem]",
  };

  const rankTextSize = isMultiChar
    ? { sm: "text-[7px]", md: "text-xs", lg: "text-base" }
    : { sm: "text-[10px]", md: "text-base", lg: "text-xl" };
  const levelTextSize = { sm: "text-[7px]", md: "text-[9px]", lg: "text-[11px]" };

  return (
    <div className={cn("flex flex-col items-center gap-1", className)}>
      <div
        className={cn(
          "relative flex flex-col items-center justify-center bg-gradient-to-br from-primary to-accent font-system font-bold text-primary-foreground",
          sizeClasses[size]
        )}
        style={{ clipPath: HEX_CLIP }}
      >
        <span className={cn("relative z-10 leading-none", rankTextSize[size])}>{rank.letter}</span>
        <span className={cn("relative z-10 leading-none opacity-80", levelTextSize[size])}>
          LV{level}
        </span>
        <div className="absolute inset-0 bg-primary/30 blur-md -z-0" style={{ clipPath: HEX_CLIP }} />
      </div>
      {showLabel && (
        <span className="font-system text-[10px] tracking-wider text-muted-foreground uppercase">
          {rank.title}
        </span>
      )}
    </div>
  );
};
