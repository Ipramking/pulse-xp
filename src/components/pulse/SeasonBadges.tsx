import { Crown } from "@phosphor-icons/react";
import { GlassCard } from "@/components/pulse/GlassCard";
import { seasonLabel, useMySeasonResults } from "@/hooks/useSeason";
import { cn } from "@/lib/utils";

/** Permanent record of finished seasons where you placed (Top 25 and up). */
export const SeasonBadges = () => {
  const { results } = useMySeasonResults();
  const placed = results.filter((r) => r.title);
  if (placed.length === 0) return null;

  return (
    <GlassCard className="animate-slide-up" style={{ animationDelay: "185ms" }}>
      <div className="flex items-center gap-2 mb-3">
        <Crown className="w-4 h-4 text-primary" />
        <h3 className="text-sm font-medium text-muted-foreground">Season Badges ({placed.length})</h3>
      </div>
      <div className="flex flex-wrap gap-2">
        {placed.map((r) => (
          <div
            key={`${r.season_id}-${r.division}`}
            className={cn(
              "rounded-xl border px-3 py-2",
              r.rank === 1
                ? "border-yellow-500/50 bg-yellow-500/10"
                : r.rank <= 3
                  ? "border-slate-400/40 bg-slate-400/10"
                  : "border-border bg-muted/40",
            )}
          >
            <p className="text-xs font-semibold">{r.title}</p>
            <p className="text-[10px] text-muted-foreground">
              {seasonLabel(r.season_id)} - #{r.rank}
            </p>
          </div>
        ))}
      </div>
    </GlassCard>
  );
};
