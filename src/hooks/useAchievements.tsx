import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  condition: string;
}

export interface UnlockedAchievement {
  achievement_id: string;
  unlocked_at: string;
}

// Achievement definitions
export const ACHIEVEMENTS: Achievement[] = [
  { id: "first_workout", name: "Awakening", description: "Complete your first quest", icon: "Target", condition: "1 workout" },
  { id: "workouts_10", name: "Proven Hunter", description: "Complete 10 quests", icon: "Dumbbell", condition: "10 workouts" },
  { id: "workouts_50", name: "Veteran Hunter", description: "Complete 50 quests", icon: "Trophy", condition: "50 workouts" },
  { id: "streak_3", name: "Momentum", description: "Maintain a 3-day quest streak", icon: "Zap", condition: "3-day streak" },
  { id: "streak_7", name: "Iron Will", description: "Maintain a 7-day quest streak", icon: "Flame", condition: "7-day streak" },
  { id: "streak_30", name: "Unbroken", description: "Maintain a 30-day quest streak", icon: "Crown", condition: "30-day streak" },
  { id: "level_5", name: "Ascending", description: "Reach level 5", icon: "Star", condition: "Level 5" },
  { id: "level_10", name: "Seasoned Hunter", description: "Reach level 10", icon: "Award", condition: "Level 10" },
  { id: "early_bird", name: "Dawn Hunter", description: "Complete 5 morning quests", icon: "Sunrise", condition: "5 morning" },
  { id: "night_owl", name: "Night Stalker", description: "Complete 5 night quests", icon: "Moon", condition: "5 night" },
];

export const useAchievements = () => {
  const { user } = useAuth();
  const [unlockedAchievements, setUnlockedAchievements] = useState<UnlockedAchievement[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAchievements = useCallback(async () => {
    if (!user) return;

    const { data } = await supabase
      .from("user_achievements")
      .select("achievement_id, unlocked_at")
      .eq("user_id", user.id);

    if (data) {
      setUnlockedAchievements(data);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchAchievements();
  }, [fetchAchievements]);

  const isUnlocked = useCallback((achievementId: string) => {
    return unlockedAchievements.some((a) => a.achievement_id === achievementId);
  }, [unlockedAchievements]);

  const unlockAchievement = useCallback(async (achievementId: string): Promise<boolean> => {
    if (!user || isUnlocked(achievementId)) return false;

    const { error } = await supabase
      .from("user_achievements")
      .insert({ user_id: user.id, achievement_id: achievementId });

    if (!error) {
      setUnlockedAchievements((prev) => [
        ...prev,
        { achievement_id: achievementId, unlocked_at: new Date().toISOString() },
      ]);
      return true;
    }
    return false;
  }, [user, isUnlocked]);

  const checkAndUnlockAchievements = useCallback(async (stats: {
    totalWorkouts: number;
    currentStreak: number;
    currentLevel: number;
    morningWorkouts: number;
    nightWorkouts: number;
  }): Promise<Achievement[]> => {
    if (!user) return [];

    const newlyUnlocked: Achievement[] = [];

    // Workout count achievements
    if (stats.totalWorkouts >= 1 && !isUnlocked("first_workout")) {
      if (await unlockAchievement("first_workout")) {
        newlyUnlocked.push(ACHIEVEMENTS.find((a) => a.id === "first_workout")!);
      }
    }
    if (stats.totalWorkouts >= 10 && !isUnlocked("workouts_10")) {
      if (await unlockAchievement("workouts_10")) {
        newlyUnlocked.push(ACHIEVEMENTS.find((a) => a.id === "workouts_10")!);
      }
    }
    if (stats.totalWorkouts >= 50 && !isUnlocked("workouts_50")) {
      if (await unlockAchievement("workouts_50")) {
        newlyUnlocked.push(ACHIEVEMENTS.find((a) => a.id === "workouts_50")!);
      }
    }

    // Streak achievements
    if (stats.currentStreak >= 3 && !isUnlocked("streak_3")) {
      if (await unlockAchievement("streak_3")) {
        newlyUnlocked.push(ACHIEVEMENTS.find((a) => a.id === "streak_3")!);
      }
    }
    if (stats.currentStreak >= 7 && !isUnlocked("streak_7")) {
      if (await unlockAchievement("streak_7")) {
        newlyUnlocked.push(ACHIEVEMENTS.find((a) => a.id === "streak_7")!);
      }
    }
    if (stats.currentStreak >= 30 && !isUnlocked("streak_30")) {
      if (await unlockAchievement("streak_30")) {
        newlyUnlocked.push(ACHIEVEMENTS.find((a) => a.id === "streak_30")!);
      }
    }

    // Level achievements
    if (stats.currentLevel >= 5 && !isUnlocked("level_5")) {
      if (await unlockAchievement("level_5")) {
        newlyUnlocked.push(ACHIEVEMENTS.find((a) => a.id === "level_5")!);
      }
    }
    if (stats.currentLevel >= 10 && !isUnlocked("level_10")) {
      if (await unlockAchievement("level_10")) {
        newlyUnlocked.push(ACHIEVEMENTS.find((a) => a.id === "level_10")!);
      }
    }

    // Time slot achievements
    if (stats.morningWorkouts >= 5 && !isUnlocked("early_bird")) {
      if (await unlockAchievement("early_bird")) {
        newlyUnlocked.push(ACHIEVEMENTS.find((a) => a.id === "early_bird")!);
      }
    }
    if (stats.nightWorkouts >= 5 && !isUnlocked("night_owl")) {
      if (await unlockAchievement("night_owl")) {
        newlyUnlocked.push(ACHIEVEMENTS.find((a) => a.id === "night_owl")!);
      }
    }

    return newlyUnlocked;
  }, [user, isUnlocked, unlockAchievement]);

  return {
    achievements: ACHIEVEMENTS,
    unlockedAchievements,
    loading,
    isUnlocked,
    checkAndUnlockAchievements,
    refetch: fetchAchievements,
  };
};
