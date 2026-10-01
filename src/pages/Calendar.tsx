import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { BottomNav } from "@/components/pulse/BottomNav";
import { GlassCard } from "@/components/pulse/GlassCard";
import { PageHeader } from "@/components/pulse/PageHeader";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { SectionLabel } from "@/components/pulse/SectionLabel";
import { WeeklyCalendar, generateWeekDays } from "@/components/pulse/WeeklyCalendar";
import { LevelBadge } from "@/components/pulse/LevelBadge";
import { XPBar } from "@/components/pulse/XPBar";
import { useProgression } from "@/hooks/useProgression";
import { supabase } from "@/integrations/supabase/client";
import { CaretLeft, CaretRight, Bed, Fire } from "@phosphor-icons/react";

interface WeekStats {
  totalWorkouts: number;
  totalXp: number;
  restDays: number;
}

const Calendar = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { progression } = useProgression();
  const [weekOffset, setWeekOffset] = useState(0);
  const [preferredDays, setPreferredDays] = useState<number[]>([1, 3, 5]);
  const [completedWorkouts, setCompletedWorkouts] = useState<{ date: string; count: number; xp: number }[]>([]);
  const [weekStats, setWeekStats] = useState<WeekStats>({ totalWorkouts: 0, totalXp: 0, restDays: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) fetchAllData();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the trigger changes; the helper it calls is re-created every render, so listing it would refetch on every render
  }, [user, weekOffset]);

  const fetchAllData = async () => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((dayOfWeek + 6) % 7) + weekOffset * 7);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    const [profileRes, historyRes] = await Promise.all([
      supabase.from("profiles").select("preferred_days").eq("user_id", user!.id).single(),
      supabase.from("workout_history")
        .select("completed_at, xp_earned")
        .eq("user_id", user!.id)
        .gte("completed_at", monday.toISOString())
        .lte("completed_at", sunday.toISOString()),
    ]);

    const days = profileRes.data?.preferred_days ?? [1, 3, 5];
    if (profileRes.data?.preferred_days) setPreferredDays(days);

    if (historyRes.data) {
      const grouped: Record<string, { count: number; xp: number }> = {};
      historyRes.data.forEach((item) => {
        const date = new Date(item.completed_at).toISOString().split("T")[0];
        if (!grouped[date]) grouped[date] = { count: 0, xp: 0 };
        grouped[date].count++;
        grouped[date].xp += item.xp_earned || 0;
      });
      setCompletedWorkouts(Object.entries(grouped).map(([date, s]) => ({ date, ...s })));
      setWeekStats({
        totalWorkouts: historyRes.data.length,
        totalXp: historyRes.data.reduce((sum, item) => sum + (item.xp_earned || 0), 0),
        restDays: 7 - days.length,
      });
    }
    setLoading(false);
  };

  const getReferenceDate = () => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((dayOfWeek + 6) % 7) + weekOffset * 7);
    return monday;
  };

  const days = generateWeekDays(preferredDays, completedWorkouts, getReferenceDate());

  const getWeekLabel = () => {
    if (weekOffset === 0) return "This Week";
    if (weekOffset === -1) return "Last Week";

    const today = new Date();
    const dayOfWeek = today.getDay();
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((dayOfWeek + 6) % 7) + weekOffset * 7);
    return monday.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  return (
    <div className="min-h-screen bg-background pb-24 px-4 pt-8">
      <PageAmbient variant="secondary" />
      <div className="max-w-md mx-auto space-y-6">
        {/* Header */}
        <PageHeader
          title="Calendar"
          subtitle="Your weekly overview"
          onBack={() => navigate("/home")}
          action={progression ? <LevelBadge level={progression.currentLevel} size="sm" showLabel={false} /> : undefined}
        />

        {/* XP Progress */}
        {progression && (
          <GlassCard className="animate-slide-up">
            <XPBar
              currentXp={progression.totalXp}
              xpToNext={progression.xpToNextLevel}
              progress={progression.xpProgress}
              level={progression.currentLevel}
            />
          </GlassCard>
        )}

        {/* Week Navigation */}
        <div className="flex items-center justify-between animate-slide-up" style={{ animationDelay: "100ms" }}>
          <button
            onClick={() => setWeekOffset((o) => o - 1)}
            className="p-2 rounded-xl hover:bg-muted transition-colors"
          >
            <CaretLeft className="w-5 h-5" />
          </button>
          <span className="font-medium">{getWeekLabel()}</span>
          <button
            onClick={() => setWeekOffset((o) => Math.min(o + 1, 0))}
            disabled={weekOffset === 0}
            className="p-2 rounded-xl hover:bg-muted transition-colors disabled:opacity-30"
          >
            <CaretRight className="w-5 h-5" />
          </button>
        </div>

        {/* Calendar */}
        <GlassCard className="animate-slide-up" style={{ animationDelay: "150ms" }}>
          {loading ? (
            <div className="h-24 animate-pulse bg-muted/20 rounded-lg" />
          ) : (
            <WeeklyCalendar days={days} />
          )}
        </GlassCard>

        {/* Week Stats */}
        <GlassCard className="animate-slide-up" style={{ animationDelay: "200ms" }}>
          <SectionLabel>Week Summary</SectionLabel>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="flex items-center justify-center mb-1">
                <Fire className="w-5 h-5 text-primary" />
              </div>
              <p className="text-2xl font-bold text-foreground">{weekStats.totalWorkouts}</p>
              <p className="text-xs text-muted-foreground">Workouts</p>
            </div>
            <div>
              <div className="flex items-center justify-center mb-1">
                <span className="text-primary text-lg">✨</span>
              </div>
              <p className="text-2xl font-bold text-foreground">{weekStats.totalXp}</p>
              <p className="text-xs text-muted-foreground">XP Earned</p>
            </div>
            <div>
              <div className="flex items-center justify-center mb-1">
                <Bed className="w-5 h-5 text-muted-foreground" />
              </div>
              <p className="text-2xl font-bold text-foreground">{weekStats.restDays}</p>
              <p className="text-xs text-muted-foreground">Rest Days</p>
            </div>
          </div>
        </GlassCard>

        {/* Legend */}
        <div className="flex items-center justify-center gap-6 text-xs text-muted-foreground animate-fade-in">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-full border-2 border-muted" />
            <span>Pending</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-full bg-success" />
            <span>Completed</span>
          </div>
          <div className="flex items-center gap-2">
            <Bed className="w-4 h-4" />
            <span>Rest Day</span>
          </div>
        </div>
      </div>
      <BottomNav />
    </div>
  );
};

export default Calendar;
