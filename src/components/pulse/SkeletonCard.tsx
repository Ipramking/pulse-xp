import { cn } from "@/lib/utils";

interface SkeletonCardProps {
  lines?: number;
  className?: string;
  showAvatar?: boolean;
}

export const SkeletonCard = ({ lines = 2, className, showAvatar = false }: SkeletonCardProps) => (
  <div className={cn("glass-card p-5 space-y-3 animate-pulse", className)}>
    {showAvatar && (
      <div className="flex items-center gap-3 mb-1">
        <div className="w-10 h-10 rounded-full bg-muted/60 flex-shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-3 bg-muted/60 rounded-full w-1/2" />
          <div className="h-2.5 bg-muted/40 rounded-full w-1/3" />
        </div>
      </div>
    )}
    {Array.from({ length: lines }).map((_, i) => (
      <div
        key={i}
        className="h-3 bg-muted/50 rounded-full"
        style={{ width: `${100 - i * 18}%`, opacity: 1 - i * 0.15 }}
      />
    ))}
  </div>
);

export const SkeletonGrid = ({ count = 4, className }: { count?: number; className?: string }) => (
  <div className={cn("grid grid-cols-2 gap-3", className)}>
    {Array.from({ length: count }).map((_, i) => (
      <SkeletonCard key={i} lines={1} />
    ))}
  </div>
);
