import { useEffect, useState } from "react";
import { Barbell, Lightning, Heartbeat } from "@phosphor-icons/react";
import { GlassCard } from "@/components/pulse/GlassCard";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { computeHunterStats, type HunterStats } from "@/lib/hunterStats";

const STATS = [
  { key: "str" as const, label: "STR", description: "Strength", icon: Barbell, bar: "bg-rose-400", text: "text-rose-400" },
  { key: "agi" as const, label: "AGI", description: "Agility", icon: Lightning, bar: "bg-amber-400", text: "text-amber-400" },
  { key: "vit" as const, label: "VIT", description: "Vitality", icon: Heartbeat, bar: "bg-emerald-400", text: "text-emerald-400" },
];

export const HunterStatSheet = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<HunterStats | null>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("workout_history")
        .select("workout:workout_id ( exercises )")
        .eq("user_id", user.id)
        .order("completed_at", { ascending: false })
        .limit(300);

      const workouts = (data ?? [])
        .map((row) => (row as { workout: { exercises?: unknown } | null }).workout)
        .filter((w): w is { exercises?: unknown } => !!w);
      setStats(computeHunterStats(workouts));
    })();
  }, [user]);

  if (!stats) {
    return <div className="h-32 bg-muted/40 rounded-2xl animate-pulse" />;
  }

  const ceiling = Math.max(50, Math.max(stats.str, stats.agi, stats.vit) * 1.25);

  return (
    <GlassCard>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-sm">Attributes</h3>
        <span className="text-[10px] text-muted-foreground uppercase tracking-wider">From your training</span>
      </div>
      <div className="space-y-3.5">
        {STATS.map(({ key, label, description, icon: Icon, bar, text }) => (
          <div key={key}>
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-2">
                <Icon className={`w-4 h-4 ${text}`} weight="fill" />
                <span className="font-system text-sm font-bold">{label}</span>
                <span className="text-xs text-muted-foreground">{description}</span>
              </div>
              <span className={`font-system text-sm font-bold ${text}`}>{stats[key]}</span>
            </div>
            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${bar}`}
                style={{ width: `${Math.min(100, (stats[key] / ceiling) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  );
};
