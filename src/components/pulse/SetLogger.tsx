import { useEffect, useState } from "react";
import { Check, Minus, Plus } from "@phosphor-icons/react";
import { supabase } from "@/integrations/supabase/client";
import { GlassCard } from "@/components/pulse/GlassCard";

interface Props {
  userId: string;
  workoutId: string;
  exerciseName: string;
  setNumber: number;
  plannedReps: number | string;
}

/** Timed holds ("30s") have no rep count to log. */
const isRepBased = (reps: number | string) => typeof reps === "number" || /^\d+$/.test(String(reps).trim());

/**
 * Optional "how did that set go?" capture shown during rest. Self-reported, so it
 * never earns XP - it feeds your personal bests and lets the AI raise difficulty
 * from what you actually lifted instead of what was planned.
 */
export const SetLogger = ({ userId, workoutId, exerciseName, setNumber, plannedReps }: Props) => {
  const planned = isRepBased(plannedReps) ? Number(plannedReps) : 0;
  const [reps, setReps] = useState(planned || 10);
  const [weight, setWeight] = useState("");
  const [last, setLast] = useState<{ weight: number | null; reps: number } | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  // Remember what you used last time for this exercise
  useEffect(() => {
    let cancelled = false;
    supabase
      .from("set_logs")
      .select("weight_kg, reps")
      .eq("user_id", userId)
      .eq("exercise_name", exerciseName)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || !data) return;
        setLast({ weight: data.weight_kg, reps: data.reps });
        if (data.weight_kg != null) setWeight(String(data.weight_kg));
      });
    return () => {
      cancelled = true;
    };
  }, [userId, exerciseName]);

  if (!isRepBased(plannedReps)) return null;

  const save = async () => {
    setSaving(true);
    const w = weight.trim() === "" ? null : Math.min(1000, Math.max(0, Number(weight)));
    const { error } = await supabase.from("set_logs").upsert(
      {
        user_id: userId,
        workout_id: workoutId,
        exercise_name: exerciseName.slice(0, 100),
        set_number: setNumber,
        reps: Math.min(1000, Math.max(0, reps)),
        weight_kg: w != null && Number.isFinite(w) ? w : null,
      },
      { onConflict: "user_id,workout_id,exercise_name,set_number" },
    );
    setSaving(false);
    if (!error) setSaved(true);
  };

  return (
    <GlassCard className="w-full max-w-sm mt-4 space-y-3 animate-fade-in">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">Log set {setNumber}</p>
        {last && (
          <p className="text-[11px] text-muted-foreground">
            Last time: {last.weight != null ? `${last.weight} kg x ` : ""}
            {last.reps}
          </p>
        )}
      </div>

      <div className="flex items-center gap-3">
        <div className="flex flex-1 items-center justify-between rounded-xl border border-border/60 px-1">
          <button
            onClick={() => {
              setReps((r) => Math.max(0, r - 1));
              setSaved(false);
            }}
            className="flex h-10 w-10 items-center justify-center rounded-lg active:scale-90 transition-all"
            aria-label="Fewer reps"
          >
            <Minus className="h-4 w-4" />
          </button>
          <div className="text-center">
            <p className="text-lg font-bold leading-none">{reps}</p>
            <p className="text-[10px] text-muted-foreground">reps</p>
          </div>
          <button
            onClick={() => {
              setReps((r) => Math.min(1000, r + 1));
              setSaved(false);
            }}
            className="flex h-10 w-10 items-center justify-center rounded-lg active:scale-90 transition-all"
            aria-label="More reps"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <label className="flex flex-1 flex-col rounded-xl border border-border/60 px-3 py-1">
          <input
            inputMode="decimal"
            value={weight}
            onChange={(e) => {
              setWeight(e.target.value.replace(/[^0-9.]/g, "").slice(0, 6));
              setSaved(false);
            }}
            placeholder="0"
            className="w-full bg-transparent text-lg font-bold outline-none placeholder:text-muted-foreground/40"
          />
          <span className="text-[10px] text-muted-foreground">kg (blank = bodyweight)</span>
        </label>
      </div>

      <button
        onClick={save}
        disabled={saving || saved}
        className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary/15 text-sm font-semibold text-primary active:scale-95 transition-all disabled:opacity-70"
      >
        {saved ? (
          <>
            <Check className="h-4 w-4" /> Saved
          </>
        ) : saving ? (
          "Saving..."
        ) : (
          "Save set"
        )}
      </button>
    </GlassCard>
  );
};
