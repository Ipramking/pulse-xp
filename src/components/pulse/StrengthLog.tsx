import { useEffect, useState } from "react";
import { Barbell, TrendUp } from "@phosphor-icons/react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { GlassCard } from "@/components/pulse/GlassCard";

interface Row {
  exercise_name: string;
  reps: number;
  weight_kg: number | null;
  created_at: string;
}

interface Best {
  name: string;
  weight: number | null;
  reps: number;
  recent: boolean; // set within the last 14 days (a fresh PR)
  last: string;
}

function summarise(rows: Row[]): Best[] {
  const byName = new Map<string, Row[]>();
  for (const r of rows) {
    if (r.reps <= 0) continue;
    byName.set(r.exercise_name, [...(byName.get(r.exercise_name) ?? []), r]);
  }
  const cutoff = Date.now() - 14 * 86_400_000;
  const out: Best[] = [];
  for (const [name, list] of byName) {
    const weighted = list.filter((r) => (r.weight_kg ?? 0) > 0);
    const pool = weighted.length > 0 ? weighted : list;
    const best = [...pool].sort((a, b) => (b.weight_kg ?? 0) - (a.weight_kg ?? 0) || b.reps - a.reps)[0];
    out.push({
      name,
      weight: weighted.length > 0 ? best.weight_kg : null,
      reps: best.reps,
      recent: new Date(best.created_at).getTime() >= cutoff,
      last: [...list].sort((a, b) => b.created_at.localeCompare(a.created_at))[0].created_at,
    });
  }
  return out.sort((a, b) => b.last.localeCompare(a.last)).slice(0, 6);
}

/** Personal bests from the sets you logged during workouts. Renders nothing until you've logged some. */
export const StrengthLog = () => {
  const { user } = useAuth();
  const [bests, setBests] = useState<Best[]>([]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    supabase
      .from("set_logs")
      .select("exercise_name, reps, weight_kg, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(500)
      .then(({ data }) => {
        if (!cancelled) setBests(summarise((data ?? []) as Row[]));
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (bests.length === 0) return null;

  return (
    <GlassCard className="animate-slide-up">
      <div className="flex items-center gap-2 mb-3">
        <Barbell className="w-4 h-4 text-primary" />
        <h3 className="text-sm font-medium text-muted-foreground">Personal Bests</h3>
      </div>
      <div className="space-y-2">
        {bests.map((b) => (
          <div key={b.name} className="flex items-center justify-between gap-3">
            <span className="min-w-0 flex-1 truncate text-sm">{b.name}</span>
            {b.recent && <TrendUp className="h-3.5 w-3.5 flex-shrink-0 text-emerald-400" />}
            <span className="flex-shrink-0 text-sm font-semibold">
              {b.weight != null ? `${b.weight} kg x ${b.reps}` : `${b.reps} reps`}
            </span>
          </div>
        ))}
      </div>
    </GlassCard>
  );
};
