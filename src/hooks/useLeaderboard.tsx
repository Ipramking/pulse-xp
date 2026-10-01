import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { startOfWeek } from "date-fns";

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  avatarUrl?: string;
  totalXp: number;
  weeklyXp: number;
  currentLevel: number;
  specialRank: "SS" | "SSS" | null;
  workoutCount: number;
  currentStreak: number;
  rank: number;
  isCurrentUser: boolean;
  goals: string[] | null;
  workoutGoal: string | null;
}

export type LeaderboardPeriod = "weekly" | "alltime";

export const useLeaderboard = (period: LeaderboardPeriod = "weekly", enabled = true) => {
  const { user } = useAuth();
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserRank, setCurrentUserRank] = useState<number | null>(null);

  const fetchLeaderboard = useCallback(async () => {
    if (!user || !enabled) return;
    setLoading(true);

    try {
      const { data: progressionData, error: progressionError } = await supabase
        .from("user_progression")
        .select("user_id, total_xp, current_level, special_rank")
        .order("total_xp", { ascending: false })
        .limit(100);

      if (progressionError) throw progressionError;

      if (!progressionData || progressionData.length === 0) {
        setLeaderboard([]);
        setCurrentUserRank(null);
        setLoading(false);
        return;
      }

      const userIds = progressionData.map((p) => p.user_id);

      const { data: profileData } = await supabase
        .from("public_profiles")
        .select("user_id, display_name, avatar_url, goals, workout_goal")
        .in("user_id", userIds);

      const { data: streakData } = await supabase
        .from("user_streaks")
        .select("user_id, current_streak")
        .in("user_id", userIds);

      // Aggregated in SQL (one row per user) - fetching raw history rows hit
      // PostgREST's 1000-row cap and silently under-counted on busy boards.
      const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
      const { data: statRows, error: statsError } = await supabase.rpc("leaderboard_workout_stats", {
        p_user_ids: userIds,
        p_week_start: weekStart.toISOString(),
      });
      // Don't fail silently into a board full of zeros
      if (statsError) console.error("leaderboard_workout_stats failed:", statsError);

      const workoutCountMap = new Map<string, number>();
      const weeklyXpMap = new Map<string, number>();
      statRows?.forEach((r) => {
        workoutCountMap.set(r.user_id, Number(r.workout_count));
        weeklyXpMap.set(r.user_id, Number(r.weekly_xp));
      });

      let entries: LeaderboardEntry[] = progressionData.map((prog) => {
        const profile = profileData?.find((p) => p.user_id === prog.user_id);
        const streak = streakData?.find((s) => s.user_id === prog.user_id);

        return {
          userId: prog.user_id,
          displayName: profile?.display_name || "Anonymous",
          avatarUrl: profile?.avatar_url,
          totalXp: prog.total_xp,
          weeklyXp: weeklyXpMap.get(prog.user_id) || 0,
          currentLevel: prog.current_level,
          specialRank: (prog as { special_rank?: "SS" | "SSS" | null }).special_rank ?? null,
          workoutCount: workoutCountMap.get(prog.user_id) || 0,
          currentStreak: streak?.current_streak || 0,
          rank: 0,
          isCurrentUser: prog.user_id === user.id,
          goals: profile?.goals ?? null,
          workoutGoal: profile?.workout_goal ?? null,
        };
      });

      // Re-sort and re-rank by the selected period's metric - total_xp order
      // from the query above is only correct for the all-time view.
      if (period === "weekly") {
        entries = entries.sort((a, b) => b.weeklyXp - a.weeklyXp);
      }
      entries = entries.map((e, i) => ({ ...e, rank: i + 1 }));

      setLeaderboard(entries);

      const userEntry = entries.find((e) => e.userId === user.id);
      setCurrentUserRank(userEntry?.rank || null);
    } catch (error) {
      console.error("Error fetching leaderboard:", error);
      setLeaderboard([]);
      setCurrentUserRank(null);
    } finally {
      setLoading(false);
    }
  }, [user, period, enabled]);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  return {
    leaderboard,
    loading,
    currentUserRank,
    refresh: fetchLeaderboard,
  };
};
