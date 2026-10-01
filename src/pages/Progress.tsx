import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { BottomNav } from "@/components/pulse/BottomNav";
import { GlassCard } from "@/components/pulse/GlassCard";
import { ProgressRing } from "@/components/pulse/ProgressRing";
import { HunterStatSheet } from "@/components/pulse/HunterStatSheet";
import { StrengthLog } from "@/components/pulse/StrengthLog";
import { useProgression } from "@/hooks/useProgression";
import { supabase } from "@/integrations/supabase/client";
import { TrendUp, Calendar, Clock, Barbell, Lightning, Target, Sparkle } from "@phosphor-icons/react";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from "recharts";

interface WorkoutHistoryItem {
  completed_at: string;
  duration_seconds: number | null;
  exercises_completed: number | null;
  xp_earned: number | null;
  time_slot: string | null;
}

const Progress = () => {
  const { user } = useAuth();
  const { progression } = useProgression();
  const [history, setHistory] = useState<WorkoutHistoryItem[]>([]);
  const [weeklyGoal, setWeeklyGoal] = useState(3);
  const [stats, setStats] = useState({
    totalWorkouts: 0,
    totalMinutes: 0,
    totalExercises: 0,
    thisWeek: 0,
    totalXp: 0,
  });
  const [chartData, setChartData] = useState<{ day: string; workouts: number }[]>([]);
  const [xpChartData, setXpChartData] = useState<{ day: string; xp: number }[]>([]);
  const [weeklyDurationData, setWeeklyDurationData] = useState<{ week: string; minutes: number }[]>([]);
  const [timeSlotData, setTimeSlotData] = useState<{ name: string; value: number; color: string }[]>([]);

  const location = useLocation();

  useEffect(() => {
    if (user) {
      fetchHistory();
      fetchWeeklyData();
      fetchXpHistory();
      fetchWeeklyDurations();
      supabase.from("profiles").select("preferred_days").eq("user_id", user.id).maybeSingle()
        .then(({ data }) => { if (data?.preferred_days?.length) setWeeklyGoal(data.preferred_days.length); });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the trigger changes; the helper it calls is re-created every render, so listing it would refetch on every render
  }, [user, location.key]);

  const fetchHistory = async () => {
    const { data } = await supabase
      .from("workout_history")
      .select("*")
      .eq("user_id", user?.id)
      .order("completed_at", { ascending: false })
      .limit(50);

    if (data) {
      setHistory(data);
      const totalMinutes = data.reduce(
        (acc, w) => acc + (w.duration_seconds ? Math.round(w.duration_seconds / 60) : 0),
        0
      );
      const totalExercises = data.reduce((acc, w) => acc + (w.exercises_completed || 0), 0);
      const totalXp = data.reduce((acc, w) => acc + (w.xp_earned || 0), 0);

      // Count this week's workouts
      const startOfWeek = new Date();
      startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
      startOfWeek.setHours(0, 0, 0, 0);
      const thisWeek = data.filter(
        (w) => new Date(w.completed_at) >= startOfWeek
      ).length;

      // Calculate time slot distribution
      const slotCounts = { morning: 0, afternoon: 0, night: 0 };
      data.forEach((w) => {
        if (w.time_slot && w.time_slot in slotCounts) {
          slotCounts[w.time_slot as keyof typeof slotCounts]++;
        }
      });

      const slotColors = {
        morning: "hsl(45, 93%, 47%)",
        afternoon: "hsl(25, 95%, 53%)",
        night: "hsl(262, 83%, 58%)",
      };

      setTimeSlotData([
        { name: "Morning", value: slotCounts.morning, color: slotColors.morning },
        { name: "Afternoon", value: slotCounts.afternoon, color: slotColors.afternoon },
        { name: "Night", value: slotCounts.night, color: slotColors.night },
      ].filter(d => d.value > 0));

      setStats({
        totalWorkouts: data.length,
        totalMinutes,
        totalExercises,
        thisWeek,
        totalXp,
      });
    }
  };

  const fetchWeeklyData = async () => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      days.push({
        date: date.toISOString().split("T")[0],
        label: date.toLocaleDateString("en-US", { weekday: "short" }),
      });
    }

    const { data } = await supabase
      .from("workout_history")
      .select("completed_at")
      .eq("user_id", user?.id)
      .gte("completed_at", days[0].date);

    const chartData = days.map(({ date, label }) => ({
      day: label,
      workouts: data?.filter((w) => w.completed_at.startsWith(date)).length || 0,
    }));

    setChartData(chartData);
  };

  const fetchXpHistory = async () => {
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      days.push({
        date: date.toISOString().split("T")[0],
        label: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      });
    }

    const { data } = await supabase
      .from("workout_history")
      .select("completed_at, xp_earned")
      .eq("user_id", user?.id)
      .gte("completed_at", days[0].date);

    let cumulativeXp = 0;
    const xpData = days.map(({ date, label }) => {
      const dayXp = data
        ?.filter((w) => w.completed_at.startsWith(date))
        .reduce((acc, w) => acc + (w.xp_earned || 0), 0) || 0;
      cumulativeXp += dayXp;
      return { day: label, xp: cumulativeXp };
    });

    setXpChartData(xpData);
  };

  const fetchWeeklyDurations = async () => {
    const weeks = [];
    for (let i = 3; i >= 0; i--) {
      const weekStart = new Date();
      weekStart.setDate(weekStart.getDate() - (i * 7) - weekStart.getDay());
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      weeks.push({
        start: weekStart.toISOString().split("T")[0],
        end: weekEnd.toISOString().split("T")[0],
        label: `Week ${4 - i}`,
      });
    }

    const { data } = await supabase
      .from("workout_history")
      .select("completed_at, duration_seconds")
      .eq("user_id", user?.id)
      .gte("completed_at", weeks[0].start);

    const weeklyData = weeks.map(({ start, end, label }) => {
      const weekMinutes = data
        ?.filter((w) => w.completed_at >= start && w.completed_at <= end + "T23:59:59")
        .reduce((acc, w) => acc + Math.round((w.duration_seconds || 0) / 60), 0) || 0;
      return { week: label, minutes: weekMinutes };
    });

    setWeeklyDurationData(weeklyData);
  };

  const weeklyProgress = Math.min((stats.thisWeek / weeklyGoal) * 100, 100);

  return (
    <div className="min-h-screen bg-background pb-24 px-4 pt-8">
      <PageAmbient variant="primary" />
      <div className="max-w-md mx-auto space-y-6">
        {/* Header */}
        <div className="animate-fade-in">
          <h1 className="text-2xl font-bold">Hunter Stats</h1>
          <p className="text-muted-foreground">Your growth, tracked by the System.</p>
        </div>

        {/* Weekly Goal */}
        <GlassCard
          className={cn(
            "animate-slide-up transition-all duration-700",
            stats.thisWeek >= weeklyGoal ? "mystical-glow mystical-glow-success scale-[1.02]" : ""
          )}
          style={{ animationDelay: "100ms" }}
        >
          <div className="flex items-center gap-6 relative z-10">
            <ProgressRing
              progress={weeklyProgress}
              size={100}
              className={stats.thisWeek >= weeklyGoal ? "animate-pulse" : ""}
            >
              <div className="text-center">
                <span className={cn(
                  "text-2xl font-bold",
                  stats.thisWeek >= weeklyGoal ? "text-success" : ""
                )}>
                  {Math.min(stats.thisWeek, weeklyGoal)}
                </span>
                <span className="text-sm text-muted-foreground">/{weeklyGoal}</span>
              </div>
            </ProgressRing>
            <div>
              <p className={cn(
                "font-bold text-lg",
                stats.thisWeek >= weeklyGoal ? "text-success" : ""
              )}>
                Weekly Goal
              </p>
              <p className="text-sm text-muted-foreground">
                {stats.thisWeek >= weeklyGoal
                  ? "Goal achieved!"
                  : `${weeklyGoal - stats.thisWeek} more to go`}
              </p>
              {stats.thisWeek >= weeklyGoal && (
                <div className="flex items-center gap-1 mt-1 text-[10px] text-success font-bold uppercase tracking-widest animate-fade-in">
                  <Sparkle className="w-3 h-3 animate-pulse" />
                  Champion Status Active
                </div>
              )}
            </div>
          </div>
        </GlassCard>

        {/* STR / AGI / VIT attributes */}
        <div className="animate-slide-up" style={{ animationDelay: "125ms" }}>
          <HunterStatSheet />
        </div>

        {/* Personal bests from sets logged during workouts */}
        <StrengthLog />

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-4 animate-slide-up" style={{ animationDelay: "150ms" }}>
          <GlassCard className="text-center">
            <div className="p-2 rounded-xl bg-primary/10 w-fit mx-auto mb-2">
              <Barbell className="w-5 h-5 text-primary" />
            </div>
            <p className="text-2xl font-bold">{stats.totalWorkouts}</p>
            <p className="text-xs text-muted-foreground">Total Workouts</p>
          </GlassCard>
          <GlassCard className="text-center">
            <div className="p-2 rounded-xl bg-primary/10 w-fit mx-auto mb-2">
              <Clock className="w-5 h-5 text-primary" />
            </div>
            <p className="text-2xl font-bold">{stats.totalMinutes}</p>
            <p className="text-xs text-muted-foreground">Total Minutes</p>
          </GlassCard>
          <GlassCard className="text-center">
            <div className="p-2 rounded-xl bg-primary/10 w-fit mx-auto mb-2">
              <Lightning className="w-5 h-5 text-primary" />
            </div>
            <p className="text-2xl font-bold">{progression?.totalXp || 0}</p>
            <p className="text-xs text-muted-foreground">Total XP</p>
          </GlassCard>
          <GlassCard className="text-center">
            <div className="p-2 rounded-xl bg-primary/10 w-fit mx-auto mb-2">
              <Target className="w-5 h-5 text-primary" />
            </div>
            <p className="text-2xl font-bold">{stats.totalExercises}</p>
            <p className="text-xs text-muted-foreground">Exercises Done</p>
          </GlassCard>
        </div>

        {/* Activity Chart */}
        <GlassCard className="animate-slide-up" style={{ animationDelay: "200ms" }}>
          <div className="flex items-center gap-2 mb-4">
            <TrendUp className="w-5 h-5 text-primary" />
            <h3 className="font-medium">This Week</h3>
          </div>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="workoutGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                />
                <YAxis hide domain={[0, "auto"]} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                  labelStyle={{ color: "hsl(var(--foreground))" }}
                />
                <Area
                  type="monotone"
                  dataKey="workouts"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  fill="url(#workoutGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        {/* XP Progress Chart */}
        <GlassCard className="animate-slide-up" style={{ animationDelay: "250ms" }}>
          <div className="flex items-center gap-2 mb-4">
            <Lightning className="w-5 h-5 text-primary" />
            <h3 className="font-medium">XP Progress (14 Days)</h3>
          </div>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={xpChartData}>
                <defs>
                  <linearGradient id="xpGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                  interval={2}
                />
                <YAxis hide domain={[0, "auto"]} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                  labelStyle={{ color: "hsl(var(--foreground))" }}
                  formatter={(value: number) => [`${value} XP`, "Cumulative XP"]}
                />
                <Area
                  type="monotone"
                  dataKey="xp"
                  fill="url(#xpGradient)"
                  stroke="transparent"
                />
                <Line
                  type="monotone"
                  dataKey="xp"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4, fill: "hsl(var(--primary))" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        {/* Weekly Duration Bar Chart */}
        <GlassCard className="animate-slide-up" style={{ animationDelay: "300ms" }}>
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-5 h-5 text-primary" />
            <h3 className="font-medium">Weekly Activity (Last 4 Weeks)</h3>
          </div>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyDurationData}>
                <XAxis
                  dataKey="week"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                />
                <YAxis hide domain={[0, "auto"]} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                  labelStyle={{ color: "hsl(var(--foreground))" }}
                  formatter={(value: number) => [`${value} min`, "Duration"]}
                />
                <Bar
                  dataKey="minutes"
                  fill="hsl(var(--primary))"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        {/* Workout Time Distribution */}
        {timeSlotData.length > 0 && (
          <GlassCard className="animate-slide-up" style={{ animationDelay: "350ms" }}>
            <div className="flex items-center gap-2 mb-4">
              <Calendar className="w-5 h-5 text-primary" />
              <h3 className="font-medium">Workout Time Distribution</h3>
            </div>
            <div className="flex items-center gap-4">
              <div className="h-32 w-32">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={timeSlotData}
                      cx="50%"
                      cy="50%"
                      innerRadius={25}
                      outerRadius={45}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {timeSlotData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-2">
                {timeSlotData.map((slot) => (
                  <div key={slot.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: slot.color }}
                      />
                      <span>{slot.name}</span>
                    </div>
                    <span className="font-medium">{slot.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </GlassCard>
        )}

        {/* Recent History */}
        <GlassCard className="animate-slide-up" style={{ animationDelay: "400ms" }}>
          <div className="flex items-center gap-2 mb-4">
            <Calendar className="w-5 h-5 text-primary" />
            <h3 className="font-medium">Recent Workouts</h3>
          </div>
          {history.length === 0 ? (
            <p className="text-center text-muted-foreground py-4">
              No workouts yet. Start your journey!
            </p>
          ) : (
            <div className="space-y-3">
              {history.slice(0, 5).map((workout, i) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                  <div>
                    <p className="text-sm font-medium">
                      {new Date(workout.completed_at).toLocaleDateString("en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {workout.exercises_completed} exercises · {workout.xp_earned || 0} XP
                    </p>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {workout.duration_seconds
                      ? `${Math.round(workout.duration_seconds / 60)} min`
                      : "-"}
                  </p>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>
      <BottomNav />
    </div>
  );
};

export default Progress;