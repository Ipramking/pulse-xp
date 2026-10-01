import { useState, useEffect, forwardRef } from "react";
import { useLocation } from "react-router-dom";
import { GlassCard } from "./GlassCard";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  Target, Fire, Sparkle, Check, Barbell,
  Clock, Lightning, Sun, Moon, TrendUp, ForkKnife,
  Drop, Trophy,
} from "@phosphor-icons/react";
import { startOfWeek, endOfWeek, format, getDayOfYear, getWeek, getYear } from "date-fns";
import { cn } from "@/lib/utils";
import { dayBounds } from "@/lib/dayBounds";

// ── Seeded random (deterministic per seed) ────────────────────────────────────
const seededRand = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
};

const pickN = <T,>(arr: T[], n: number, seed: number): T[] => {
  const rand = seededRand(seed);
  const shuffled = [...arr].sort(() => rand() - 0.5);
  return shuffled.slice(0, n);
};

// ── Goal type definitions ─────────────────────────────────────────────────────
type GoalCategory = "workout" | "xp" | "streak" | "time" | "diet" | "exercise";

interface GoalDef {
  id: string;
  category: GoalCategory;
  title: (ctx: GoalCtx) => string;
  description: string;
  target: (ctx: GoalCtx) => number;
  current: (ctx: GoalCtx) => number;
  unit: string;
  icon: React.ElementType;
  color: string; // tailwind bg/text token
}

interface GoalCtx {
  workoutsThisWeek: number;
  xpThisWeek: number;
  currentStreak: number;
  minutesThisWeek: number;
  exercisesThisWeek: number;
  preferredDaysCount: number;
  mealsLoggedToday: number;
  morningSessionsThisWeek: number;
  nightSessionsThisWeek: number;
  currentLevel: number;
  // Daily-goal derivation - real activity, not a localStorage checkbox
  todayWorkoutCompleted: boolean;
  todayXp: number;
  todayDurationMinutes: number;
  todayTimeSlot: string | null;
  yesterdayDurationMinutes: number;
  dailyActionsToday: Set<string>;
}

const WEEKLY_GOAL_POOL: GoalDef[] = [
  {
    id: "workouts_preferred",
    category: "workout",
    title: (c) => `Complete ${c.preferredDaysCount} workouts`,
    description: "Hit your scheduled workout days this week",
    target: (c) => c.preferredDaysCount,
    current: (c) => c.workoutsThisWeek,
    unit: "workouts",
    icon: Barbell,
    color: "cyan",
  },
  {
    id: "workouts_3",
    category: "workout",
    title: () => "Complete 3 workouts",
    description: "Three quality sessions this week",
    target: () => 3,
    current: (c) => c.workoutsThisWeek,
    unit: "workouts",
    icon: Barbell,
    color: "cyan",
  },
  {
    id: "workouts_5",
    category: "workout",
    title: () => "5-workout week",
    description: "Push your consistency to 5 sessions",
    target: () => 5,
    current: (c) => c.workoutsThisWeek,
    unit: "workouts",
    icon: Barbell,
    color: "cyan",
  },
  {
    id: "xp_300",
    category: "xp",
    title: () => "Earn 300 XP",
    description: "Accumulate 300 experience points this week",
    target: () => 300,
    current: (c) => c.xpThisWeek,
    unit: "XP",
    icon: Sparkle,
    color: "amber",
  },
  {
    id: "xp_500",
    category: "xp",
    title: () => "Earn 500 XP",
    description: "Push yourself to earn 500 experience points",
    target: () => 500,
    current: (c) => c.xpThisWeek,
    unit: "XP",
    icon: Sparkle,
    color: "amber",
  },
  {
    id: "xp_750",
    category: "xp",
    title: () => "750 XP week",
    description: "An intense week — aim for 750 XP",
    target: () => 750,
    current: (c) => c.xpThisWeek,
    unit: "XP",
    icon: Lightning,
    color: "amber",
  },
  {
    id: "xp_level",
    category: "xp",
    title: (c) => `Reach Level ${c.currentLevel + 1}`,
    description: "Level up before this week ends",
    target: (c) => c.currentLevel + 1,
    current: (c) => c.currentLevel,
    unit: "level",
    icon: Trophy,
    color: "amber",
  },
  {
    id: "streak_3",
    category: "streak",
    title: () => "3-day streak",
    description: "Work out on 3 consecutive days",
    target: () => 3,
    current: (c) => c.currentStreak,
    unit: "days",
    icon: Fire,
    color: "orange",
  },
  {
    id: "streak_5",
    category: "streak",
    title: () => "5-day streak",
    description: "Build serious momentum — 5 days straight",
    target: () => 5,
    current: (c) => c.currentStreak,
    unit: "days",
    icon: Fire,
    color: "orange",
  },
  {
    id: "streak_7",
    category: "streak",
    title: () => "Full week streak",
    description: "The ultimate challenge — 7 days in a row",
    target: () => 7,
    current: (c) => c.currentStreak,
    unit: "days",
    icon: Fire,
    color: "orange",
  },
  {
    id: "minutes_60",
    category: "time",
    title: () => "60 active minutes",
    description: "Log at least 60 total workout minutes this week",
    target: () => 60,
    current: (c) => c.minutesThisWeek,
    unit: "min",
    icon: Clock,
    color: "violet",
  },
  {
    id: "minutes_120",
    category: "time",
    title: () => "2 hours of training",
    description: "Reach 120 minutes of total workout time",
    target: () => 120,
    current: (c) => c.minutesThisWeek,
    unit: "min",
    icon: Clock,
    color: "violet",
  },
  {
    id: "morning_sessions",
    category: "workout",
    title: () => "3 morning sessions",
    description: "Get it done before the world wakes up",
    target: () => 3,
    current: (c) => c.morningSessionsThisWeek,
    unit: "sessions",
    icon: Sun,
    color: "yellow",
  },
  {
    id: "night_sessions",
    category: "workout",
    title: () => "Night owl challenge",
    description: "Complete 2 evening workout sessions",
    target: () => 2,
    current: (c) => c.nightSessionsThisWeek,
    unit: "sessions",
    icon: Moon,
    color: "indigo",
  },
  {
    id: "exercises_20",
    category: "exercise",
    title: () => "20 exercises",
    description: "Complete 20 individual exercise sets this week",
    target: () => 20,
    current: (c) => c.exercisesThisWeek,
    unit: "exercises",
    icon: TrendUp,
    color: "green",
  },
  {
    id: "exercises_40",
    category: "exercise",
    title: () => "40-exercise week",
    description: "A high-volume week — 40 exercise sets",
    target: () => 40,
    current: (c) => c.exercisesThisWeek,
    unit: "exercises",
    icon: TrendUp,
    color: "green",
  },
];

// ── Daily goal definitions (reset every day) ──────────────────────────────────
// completed() derives from real activity for every goal except drink_water,
// which has no app signal to derive from and stays an honest self-report
// (writes to daily_actions, not localStorage, so it syncs across devices).
interface DailyGoalDef {
  id: string;
  title: string;
  description: string;
  icon: React.ElementType;
  color: string;
  completed: (ctx: GoalCtx) => boolean;
  selfReport?: boolean;
}

const DAILY_GOAL_POOL: DailyGoalDef[] = [
  { id: "complete_workout", title: "Complete today's workout", description: "Finish your scheduled session", icon: Barbell, color: "cyan", completed: (c) => c.todayWorkoutCompleted },
  { id: "log_meal", title: "Log a meal in Diet", description: "Track what you eat today", icon: ForkKnife, color: "green", completed: (c) => c.mealsLoggedToday >= 1 },
  { id: "drink_water", title: "Stay hydrated", description: "Drink at least 8 glasses of water (self-reported)", icon: Drop, color: "blue", completed: (c) => c.dailyActionsToday.has("drink_water"), selfReport: true },
  { id: "morning_session", title: "Morning workout", description: "Train before noon today", icon: Sun, color: "yellow", completed: (c) => c.todayWorkoutCompleted && c.todayTimeSlot === "morning" },
  { id: "no_skip", title: "No excuses today", description: "Don't skip your session", icon: Target, color: "red", completed: (c) => c.todayWorkoutCompleted },
  { id: "earn_50xp", title: "Earn 50 XP today", description: "Complete a workout to earn XP", icon: Lightning, color: "amber", completed: (c) => c.todayXp >= 50 },
  { id: "two_meals", title: "Log 2 meals", description: "Track both lunch and dinner", icon: ForkKnife, color: "green", completed: (c) => c.mealsLoggedToday >= 2 },
  { id: "streak_protect", title: "Protect your streak", description: "Keep your streak alive today", icon: Fire, color: "orange", completed: (c) => c.todayWorkoutCompleted && c.currentStreak > 0 },
  { id: "full_body", title: "Full body session", description: "Do a full-body workout today", icon: Barbell, color: "cyan", completed: (c) => c.todayWorkoutCompleted },
  { id: "beat_yesterday", title: "Beat yesterday", description: "Work out longer than your last session", icon: TrendUp, color: "violet", completed: (c) => c.yesterdayDurationMinutes > 0 && c.todayDurationMinutes > c.yesterdayDurationMinutes },
  { id: "share_win", title: "Share your progress", description: "Share a completed workout today", icon: Sparkle, color: "pink", completed: (c) => c.dailyActionsToday.has("share_win") },
  { id: "night_session", title: "Evening session", description: "Get a workout in after 6 PM", icon: Moon, color: "indigo", completed: (c) => c.todayWorkoutCompleted && c.todayTimeSlot === "night" },
];

// ── Color utility ─────────────────────────────────────────────────────────────
const colorMap: Record<string, { bg: string; text: string; bar: string }> = {
  cyan:   { bg: "bg-cyan-500/15",   text: "text-cyan-400",   bar: "bg-cyan-400" },
  amber:  { bg: "bg-amber-500/15",  text: "text-amber-400",  bar: "bg-amber-400" },
  orange: { bg: "bg-orange-500/15", text: "text-orange-400", bar: "bg-orange-400" },
  violet: { bg: "bg-violet-500/15", text: "text-violet-400", bar: "bg-violet-400" },
  green:  { bg: "bg-green-500/15",  text: "text-green-400",  bar: "bg-green-400" },
  yellow: { bg: "bg-yellow-500/15", text: "text-yellow-400", bar: "bg-yellow-400" },
  indigo: { bg: "bg-indigo-500/15", text: "text-indigo-400", bar: "bg-indigo-400" },
  red:    { bg: "bg-red-500/15",    text: "text-red-400",    bar: "bg-red-400" },
  blue:   { bg: "bg-blue-500/15",   text: "text-blue-400",   bar: "bg-blue-400" },
  pink:   { bg: "bg-pink-500/15",   text: "text-pink-400",   bar: "bg-pink-400" },
};

const getColor = (color: string) => colorMap[color] ?? colorMap.cyan;

// ── Self-report logging (drink_water only - see DAILY_GOAL_POOL comment) ──────
const logDailyAction = async (userId: string, action: string) => {
  await supabase.from("daily_actions").upsert(
    { user_id: userId, action, date: new Date().toLocaleDateString("en-CA") },
    { onConflict: "user_id,action,date", ignoreDuplicates: true }
  );
};

// ── Weekly Goal Card ──────────────────────────────────────────────────────────
const WeeklyGoalCard = ({ def, ctx }: { def: GoalDef; ctx: GoalCtx }) => {
  const target  = def.target(ctx);
  const current = Math.min(def.current(ctx), target);
  const pct     = target > 0 ? Math.round((current / target) * 100) : 0;
  const done    = current >= target;
  const c       = getColor(def.color);
  const Icon    = def.icon;

  return (
    <div className={cn(
      "glass-card p-4 flex items-center gap-4 transition-all duration-200",
      done && "opacity-80"
    )}>
      {/* Icon */}
      <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0", done ? "bg-green-500/15" : c.bg)}>
        {done
          ? <Check className="w-5 h-5 text-green-400" />
          : <Icon className={cn("w-5 h-5", c.text)} />}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-1.5">
          <p className={cn("text-sm font-semibold truncate", done && "line-through text-muted-foreground")}>
            {def.title(ctx)}
          </p>
          <span className={cn(
            "text-xs font-bold ml-2 flex-shrink-0",
            done ? "text-green-400" : c.text
          )}>
            {pct}%
          </span>
        </div>

        {/* Progress bar */}
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <div
            className={cn("h-full rounded-full transition-all duration-700 ease-out", done ? "bg-green-400" : c.bar)}
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="flex items-center justify-between mt-1.5">
          <p className="text-[11px] text-muted-foreground">{def.description}</p>
          <span className="text-[11px] text-muted-foreground ml-2 flex-shrink-0">
            {current}/{target} {def.unit}
          </span>
        </div>
      </div>
    </div>
  );
};

// ── Daily Goal Card ───────────────────────────────────────────────────────────
// Only selfReport goals (drink_water) take a click - everything else is
// derived from real activity and shown read-only, so there's nothing to
// "toggle" (onToggle is undefined and the card renders as a plain div).
const DailyGoalCard = ({
  def, completed, onToggle,
}: { def: DailyGoalDef; completed: boolean; onToggle?: () => void }) => {
  const c    = getColor(def.color);
  const Icon = def.icon;
  const interactive = !!onToggle && !completed;
  const Tag = interactive ? "button" : "div";

  return (
    <Tag
      onClick={interactive ? onToggle : undefined}
      className={cn(
        "w-full glass-card p-3.5 flex items-center gap-3 text-left transition-all duration-200",
        interactive && "card-lift",
        completed && "opacity-70"
      )}
    >
      <div className={cn(
        "w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-all duration-200",
        completed ? "bg-green-500/15" : c.bg
      )}>
        {completed
          ? <Check className="w-4 h-4 text-green-400" />
          : <Icon className={cn("w-4 h-4", c.text)} />}
      </div>
      <div className="flex-1 min-w-0">
        <p className={cn("text-sm font-semibold", completed && "line-through text-muted-foreground")}>
          {def.title}
        </p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{def.description}</p>
      </div>
      <div className={cn(
        "w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all duration-200",
        completed ? "border-green-400 bg-green-400/20" : "border-border/60"
      )}>
        {completed && <Check className="w-3 h-3 text-green-400" />}
      </div>
    </Tag>
  );
};

// ── Summary badge ─────────────────────────────────────────────────────────────
const SummaryBadge = ({ done, total, label }: { done: number; total: number; label: string }) => (
  <div className="flex items-center gap-1.5">
    <div className="flex gap-0.5">
      {Array.from({ length: total }).map((_, i) => (
        <div
          key={i}
          className={cn("h-1.5 w-4 rounded-full transition-all duration-500", i < done ? "bg-primary" : "bg-muted")}
        />
      ))}
    </div>
    <span className="text-xs text-muted-foreground">{done}/{total} {label}</span>
  </div>
);

// ── Main component ────────────────────────────────────────────────────────────
export const WeeklyGoals = forwardRef<HTMLDivElement>((_, ref) => {
  const { user } = useAuth();
  const location = useLocation();

  const [ctx, setCtx]               = useState<GoalCtx | null>(null);
  const [weeklyDefs, setWeeklyDefs]  = useState<GoalDef[]>([]);
  const [dailyDefs, setDailyDefs]    = useState<DailyGoalDef[]>([]);
  const [loading, setLoading]        = useState(true);

  // Pick goals deterministically by week / day
  useEffect(() => {
    const weekSeed = getWeek(new Date()) * 100 + getYear(new Date());
    const daySeed  = getDayOfYear(new Date()) + getYear(new Date()) * 1000;

    // Filter pool to avoid duplicate categories for weekly goals
    const seenCategories = new Set<GoalCategory>();
    const filtered = WEEKLY_GOAL_POOL.filter((g) => {
      if (seenCategories.has(g.category)) return false;
      return true;
    });
    const picked3 = pickN(WEEKLY_GOAL_POOL, 8, weekSeed)
      .reduce<GoalDef[]>((acc, g) => {
        if (acc.length >= 3) return acc;
        const cats = acc.map((x) => x.category);
        if (!cats.includes(g.category)) acc.push(g);
        return acc;
      }, []);

    setWeeklyDefs(picked3.length === 3 ? picked3 : pickN(filtered, 3, weekSeed));
    setDailyDefs(pickN(DAILY_GOAL_POOL, 3, daySeed));
  }, []);

  useEffect(() => {
    if (!user) return;
    fetchContext();
  }, [user, location.key]);

  const fetchContext = async () => {
    const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
    const weekEnd   = endOfWeek(new Date(), { weekStartsOn: 1 });
    const today     = new Date().toLocaleDateString("en-CA");
    const yesterday = new Date(Date.now() - 86400000).toLocaleDateString("en-CA");

    const [historyRes, profileRes, streakRes, progressionRes, foodRes, todayHistoryRes, yesterdayHistoryRes, actionsRes] = await Promise.all([
      supabase.from("workout_history")
        .select("xp_earned, duration_seconds, exercises_completed, time_slot")
        .eq("user_id", user!.id)
        .gte("completed_at", weekStart.toISOString())
        .lte("completed_at", weekEnd.toISOString()),
      supabase.from("profiles").select("preferred_days").eq("user_id", user!.id).maybeSingle(),
      supabase.from("user_streaks").select("current_streak").eq("user_id", user!.id).maybeSingle(),
      supabase.from("user_progression").select("current_level").eq("user_id", user!.id).maybeSingle(),
      supabase.from("food_logs").select("id")
        .eq("user_id", user!.id)
        .gte("logged_at", dayBounds(today).start)
        .lte("logged_at", dayBounds(today).end),
      supabase.from("workout_history")
        .select("xp_earned, duration_seconds, time_slot")
        .eq("user_id", user!.id)
        .gte("completed_at", dayBounds(today).start)
        .lte("completed_at", dayBounds(today).end),
      supabase.from("workout_history")
        .select("duration_seconds")
        .eq("user_id", user!.id)
        .gte("completed_at", dayBounds(yesterday).start)
        .lte("completed_at", dayBounds(yesterday).end),
      supabase.from("daily_actions").select("action").eq("user_id", user!.id).eq("date", today),
    ]);

    const history = historyRes.data ?? [];
    const todayHistory = todayHistoryRes.data ?? [];
    const yesterdayHistory = yesterdayHistoryRes.data ?? [];

    setCtx({
      workoutsThisWeek:      history.length,
      xpThisWeek:            history.reduce((s, h) => s + (h.xp_earned ?? 0), 0),
      currentStreak:         streakRes.data?.current_streak ?? 0,
      minutesThisWeek:       Math.round(history.reduce((s, h) => s + ((h.duration_seconds ?? 0) / 60), 0)),
      exercisesThisWeek:     history.reduce((s, h) => s + (h.exercises_completed ?? 0), 0),
      preferredDaysCount:    profileRes.data?.preferred_days?.length ?? 3,
      mealsLoggedToday:      foodRes.data?.length ?? 0,
      morningSessionsThisWeek: history.filter((h) => h.time_slot === "morning").length,
      nightSessionsThisWeek:   history.filter((h) => h.time_slot === "night").length,
      currentLevel:          progressionRes.data?.current_level ?? 1,
      todayWorkoutCompleted: todayHistory.length > 0,
      todayXp:               todayHistory.reduce((s, h) => s + (h.xp_earned ?? 0), 0),
      todayDurationMinutes:  Math.round(todayHistory.reduce((s, h) => s + ((h.duration_seconds ?? 0) / 60), 0)),
      todayTimeSlot:         todayHistory[0]?.time_slot ?? null,
      yesterdayDurationMinutes: Math.round(yesterdayHistory.reduce((s, h) => s + ((h.duration_seconds ?? 0) / 60), 0)),
      dailyActionsToday:     new Set((actionsRes.data ?? []).map((a) => a.action)),
    });
    setLoading(false);
  };

  const handleSelfReport = async (id: string) => {
    if (!user) return;
    await logDailyAction(user.id, id);
    fetchContext();
  };

  if (loading) {
    return (
      <div ref={ref} className="space-y-3">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-16 bg-muted/40 rounded-xl animate-pulse" style={{ animationDelay: `${i * 80}ms` }} />
        ))}
      </div>
    );
  }

  const weeklyDone  = weeklyDefs.filter((d) => ctx && d.current(ctx) >= d.target(ctx)).length;
  const dailyDoneN  = ctx ? dailyDefs.filter((d) => d.completed(ctx)).length : 0;
  const weekLabel   = `${format(startOfWeek(new Date(), { weekStartsOn: 1 }), "MMM d")} – ${format(endOfWeek(new Date(), { weekStartsOn: 1 }), "MMM d")}`;

  return (
    <div ref={ref} className="space-y-5">

      {/* ── Weekly Goals ─────────────────────────────────────── */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-foreground">Weekly Goals</h3>
          <div className="flex items-center gap-2">
            <SummaryBadge done={weeklyDone} total={weeklyDefs.length} label="done" />
            <span className="text-[11px] text-muted-foreground">{weekLabel}</span>
          </div>
        </div>

        <div className="space-y-2">
          {ctx && weeklyDefs.map((def) => (
            <WeeklyGoalCard key={def.id} def={def} ctx={ctx} />
          ))}
        </div>
      </div>

      {/* ── Daily Challenges ─────────────────────────────────── */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-foreground">Daily Challenges</h3>
          <SummaryBadge done={dailyDoneN} total={dailyDefs.length} label="done" />
        </div>

        <div className="space-y-2">
          {ctx && dailyDefs.map((def) => (
            <DailyGoalCard
              key={def.id}
              def={def}
              completed={def.completed(ctx)}
              onToggle={def.selfReport ? () => handleSelfReport(def.id) : undefined}
            />
          ))}
        </div>
      </div>
    </div>
  );
});

WeeklyGoals.displayName = "WeeklyGoals";
