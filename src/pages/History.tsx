import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { BottomNav } from "@/components/pulse/BottomNav";
import { GlassCard } from "@/components/pulse/GlassCard";
import { PageHeader } from "@/components/pulse/PageHeader";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { SkeletonCard } from "@/components/pulse/SkeletonCard";
import { supabase } from "@/integrations/supabase/client";
import { normalizeExercise } from "@/lib/exerciseFormat";
import { Barbell, Clock, Sparkle, CaretDown, CaretUp, Sun, SunHorizon, Moon } from "@phosphor-icons/react";

interface WorkoutHistoryItem {
  id: string;
  completed_at: string;
  duration_seconds: number;
  exercises_completed: number;
  total_exercises: number;
  xp_earned: number;
  time_slot: "morning" | "afternoon" | "night" | null;
  workout: {
    title: string;
    difficulty: string;
    exercises: Array<{ name: string; sets: number; reps: number | string }>;
  } | null;
}

const timeSlotIcons = {
  morning: Sun,
  afternoon: SunHorizon,
  night: Moon,
};

const History = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [history, setHistory] = useState<WorkoutHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [totalXp, setTotalXp] = useState(0);

  useEffect(() => {
    if (user) fetchHistory();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the trigger changes; the helper it calls is re-created every render, so listing it would refetch on every render
  }, [user]);

  const fetchHistory = async () => {
    const { data, error } = await supabase
      .from("workout_history")
      .select(`
        id,
        completed_at,
        duration_seconds,
        exercises_completed,
        total_exercises,
        xp_earned,
        time_slot,
        workout:workout_id (
          title,
          difficulty,
          exercises
        )
      `)
      .eq("user_id", user?.id)
      .order("completed_at", { ascending: false })
      .limit(50);

    if (!error && data) {
      const historyData = data.map((item) => ({
        ...item,
        time_slot: item.time_slot as WorkoutHistoryItem["time_slot"],
        workout: item.workout as WorkoutHistoryItem["workout"],
      }));
      setHistory(historyData);
      setTotalXp(historyData.reduce((sum, item) => sum + (item.xp_earned || 0), 0));
    }
    setLoading(false);
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    return `${mins} min`;
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return "Today";
    if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  return (
    <div className="min-h-screen bg-background pb-24 px-4 pt-8">
      <PageAmbient />
      <div className="max-w-md mx-auto space-y-6">
        {/* Header */}
        <PageHeader
          title="Workout History"
          subtitle="Your completed workouts"
          onBack={() => navigate("/home")}
        />

        {/* Total XP Card */}
        <GlassCard className="animate-slide-up" glow>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total XP Earned</p>
              <p className="text-3xl font-bold text-primary">{totalXp.toLocaleString()}</p>
            </div>
            <Sparkle className="w-10 h-10 text-primary/50" />
          </div>
        </GlassCard>

        {/* History List */}
        <div className="space-y-3">
          {loading ? (
            <SkeletonCard lines={3} />
          ) : history.length === 0 ? (
            <GlassCard className="text-center py-14 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto">
                <Barbell className="w-8 h-8 text-muted-foreground" />
              </div>
              <div>
                <p className="font-semibold text-base">No workouts yet</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Complete your first workout to see it here.
                </p>
              </div>
              <button
                onClick={() => navigate("/home")}
                className="text-sm text-primary hover:underline font-medium"
              >
                Go to Home →
              </button>
            </GlassCard>
          ) : (
            history.map((item, index) => {
              const isExpanded = expandedId === item.id;
              const TimeSlotIcon = item.time_slot ? timeSlotIcons[item.time_slot] : null;

              return (
                <GlassCard
                  key={item.id}
                  className="animate-slide-up cursor-pointer"
                  style={{ animationDelay: `${index * 50}ms` }}
                  onClick={() => setExpandedId(isExpanded ? null : item.id)}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-lg bg-primary/10">
                        <Barbell className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-medium">{item.workout?.title || "Workout"}</h3>
                        <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                          <span>{formatDate(item.completed_at)}</span>
                          {TimeSlotIcon && (
                            <>
                              <span>·</span>
                              <TimeSlotIcon className="w-3 h-3" />
                            </>
                          )}
                          <span>·</span>
                          <Clock className="w-3 h-3" />
                          <span>{formatDuration(item.duration_seconds || 0)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.xp_earned > 0 && (
                        <span className="text-sm font-medium text-primary">+{item.xp_earned} XP</span>
                      )}
                      {isExpanded ? (
                        <CaretUp className="w-5 h-5 text-muted-foreground" />
                      ) : (
                        <CaretDown className="w-5 h-5 text-muted-foreground" />
                      )}
                    </div>
                  </div>

                  {/* Expanded Details */}
                  {isExpanded && item.workout?.exercises && (
                    <div className="mt-4 pt-4 border-t border-border/50 space-y-2">
                      <p className="text-xs text-muted-foreground uppercase tracking-wide">Exercises</p>
                      {(item.workout.exercises as Array<{ name: string; sets?: number; reps?: number | string }>).map((rawEx, i) => {
                        const ex = normalizeExercise(rawEx);
                        return (
                          <div key={i} className="flex items-center justify-between text-sm">
                            <span>{ex.name}</span>
                            <span className="text-muted-foreground">
                              {ex.sets} × {ex.reps}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </GlassCard>
              );
            })
          )}
        </div>
      </div>
      <BottomNav />
    </div>
  );
};

export default History;
