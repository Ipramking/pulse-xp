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

  // Achievements are unlocked by the complete_workout() database function from
  // server-verified numbers; the client only displays them. Maps the ids it
  // returns to the display definitions.
  const resolveAchievements = useCallback((ids: string[]): Achievement[] => {
    const found = ids
      .map((id) => ACHIEVEMENTS.find((a) => a.id === id))
      .filter((a): a is Achievement => !!a);
    if (found.length > 0) {
      setUnlockedAchievements((prev) => [
        ...prev,
        ...found
          .filter((a) => !prev.some((p) => p.achievement_id === a.id))
          .map((a) => ({ achievement_id: a.id, unlocked_at: new Date().toISOString() })),
      ]);
    }
    return found;
  }, []);

  return {
    achievements: ACHIEVEMENTS,
    unlockedAchievements,
    loading,
    isUnlocked,
    resolveAchievements,
    refetch: fetchAchievements,
  };
};
