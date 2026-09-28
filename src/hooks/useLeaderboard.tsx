import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { startOfWeek, endOfWeek } from "date-fns";

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  avatarUrl?: string;
  weeklyXp: number;
  workoutCount: number;
  currentStreak: number;
  rank: number;
  isCurrentUser: boolean;
}

export const useLeaderboard = () => {
  const { user } = useAuth();
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserRank, setCurrentUserRank] = useState<number | null>(null);

  const fetchLeaderboard = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    try {
      // Fetch all users' progression data (total XP)
      const { data: progressionData, error: progressionError } = await supabase
        .from("user_progression")
        .select("user_id, total_xp, current_level")
        .order("total_xp", { ascending: false })
        .limit(100); // Top 100 users

      if (progressionError) throw progressionError;

      if (!progressionData || progressionData.length === 0) {
        setLeaderboard([]);
        setCurrentUserRank(null);
        setLoading(false);
        return;
      }

      const userIds = progressionData.map((p) => p.user_id);

      // Fetch profile data
      const { data: profileData } = await supabase
        .from("profiles")
        .select("user_id, display_name, avatar_url")
        .in("user_id", userIds);

      // Fetch streak data
      const { data: streakData } = await supabase
        .from("user_streaks")
        .select("user_id, current_streak")
        .in("user_id", userIds);

      // Count workouts for each user (all time)
      const { data: workoutCounts } = await supabase
        .from("workout_history")
        .select("user_id")
        .in("user_id", userIds);

      // Aggregate workout counts
      const workoutCountMap = new Map<string, number>();
      workoutCounts?.forEach((w) => {
        workoutCountMap.set(w.user_id, (workoutCountMap.get(w.user_id) || 0) + 1);
      });

      // Combine all data
      const entries: LeaderboardEntry[] = progressionData.map((prog, index) => {
        const profile = profileData?.find((p) => p.user_id === prog.user_id);
        const streak = streakData?.find((s) => s.user_id === prog.user_id);

        return {
          userId: prog.user_id,
          displayName: profile?.display_name || "Anonymous",
          avatarUrl: profile?.avatar_url,
          weeklyXp: prog.total_xp, // Using total XP (not actually weekly)
          workoutCount: workoutCountMap.get(prog.user_id) || 0,
          currentStreak: streak?.current_streak || 0,
          rank: index + 1,
          isCurrentUser: prog.user_id === user.id,
        };
      });

      setLeaderboard(entries);

      // Find current user's rank
      const userEntry = entries.find((e) => e.userId === user.id);
      setCurrentUserRank(userEntry?.rank || null);
    } catch (error) {
      console.error("Error fetching leaderboard:", error);
      setLeaderboard([]);
      setCurrentUserRank(null);
    } finally {
      setLoading(false);
    }
  }, [user]);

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
