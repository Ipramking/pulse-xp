import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { LeaderboardEntry } from "@/hooks/useLeaderboard";

export type SeasonDivision = "open" | "rookie";

/** Seasons are calendar months in UTC (matches the server). */
export function seasonInfo(now: Date = new Date()) {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  const msLeft = end.getTime() - now.getTime();
  const daysLeft = Math.max(0, Math.ceil(msLeft / 86_400_000));
  const label = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return { daysLeft, label };
}

/** "2026-09" -> "September 2026" */
export function seasonLabel(id: string): string {
  const [y, m] = id.split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, 1)).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Live standings for the current season, shaped like the other leaderboard hooks. */
export const useSeasonBoard = (division: SeasonDivision, enabled: boolean) => {
  const { user } = useAuth();
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserRank, setCurrentUserRank] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!user || !enabled) return;
    setLoading(true);
    const { data, error } = await supabase.rpc("season_leaderboard", { p_division: division, p_limit: 100 });
    if (error) {
      console.error("season_leaderboard failed:", error);
      setLeaderboard([]);
      setCurrentUserRank(null);
      setLoading(false);
      return;
    }
    const entries: LeaderboardEntry[] = (data ?? []).map((r) => ({
      userId: r.user_id,
      displayName: r.display_name || "Anonymous",
      avatarUrl: r.avatar_url ?? undefined,
      // The season view reuses the weekly-XP slot for "XP this season"
      totalXp: r.season_xp,
      weeklyXp: r.season_xp,
      currentLevel: r.current_level,
      specialRank: (r.special_rank as "SS" | "SSS" | null) ?? null,
      workoutCount: r.workouts,
      currentStreak: r.current_streak,
      rank: r.rank,
      isCurrentUser: r.is_me,
      goals: r.goals ?? null,
      workoutGoal: r.workout_goal ?? null,
    }));
    setLeaderboard(entries);
    setCurrentUserRank(entries.find((e) => e.isCurrentUser)?.rank ?? null);
    setLoading(false);
  }, [user, division, enabled]);

  useEffect(() => {
    load();
  }, [load]);

  return { leaderboard, loading, currentUserRank };
};

export interface SeasonResult {
  season_id: string;
  division: SeasonDivision;
  rank: number;
  season_xp: number;
  workouts: number;
  reward_xp: number;
  title: string | null;
}

/** The caller's finished-season results, newest first (badges + recap). */
export const useMySeasonResults = () => {
  const { user } = useAuth();
  const [results, setResults] = useState<SeasonResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    supabase
      .from("season_results")
      .select("season_id, division, rank, season_xp, workouts, reward_xp, title")
      .eq("user_id", user.id)
      .order("season_id", { ascending: false })
      .limit(24)
      .then(({ data }) => {
        if (cancelled) return;
        setResults((data ?? []) as SeasonResult[]);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  return { results, loading };
};
