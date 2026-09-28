import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface Progression {
  totalXp: number;
  currentLevel: number;
  xpToNextLevel: number;
  xpProgress: number; // percentage of progress to next level
  xpInCurrentLevel: number; // exact XP earned in current level
}

interface AwardXpResult {
  newTotalXp: number;
  newLevel: number;
  leveledUp: boolean;
  xpToNext: number;
}

export const useProgression = () => {
  const { user } = useAuth();
  const [progression, setProgression] = useState<Progression | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);

  const fetchProgression = useCallback(async () => {
    setError(null);
    if (!user) return;

    console.log("Fetching progression for user:", user?.id);
    const { data, error } = await supabase
      .from("user_progression")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      console.error("Error fetching progression:", error);
      setError(error);
      setLoading(false);
      return;
    }

    console.log("Progression data received:", data);

    if (data) {
      // Calculate XP progress within current level
      const currentLevelXp = data.total_xp;
      const xpNeeded = data.xp_to_next_level;
      // Get XP earned in current level (total_xp mod what's needed for this level)
      const prevLevelsXp = calculateTotalXpForLevel(data.current_level);
      const xpInCurrentLevel = data.total_xp - prevLevelsXp;
      const xpProgress = Math.min((xpInCurrentLevel / xpNeeded) * 100, 100);

      console.log("Calculated Progression:", { totalXp: data.total_xp, currentLevel: data.current_level, xpInCurrentLevel });

      setProgression({
        totalXp: data.total_xp,
        currentLevel: data.current_level,
        xpToNextLevel: xpNeeded,
        xpProgress: Math.max(0, xpProgress),
        xpInCurrentLevel: Math.max(0, xpInCurrentLevel),
      });
    } else {
      console.log("No progression found. Attempting to create new row...");
      // Create progression if doesn't exist
      const { error: insertError } = await supabase
        .from("user_progression")
        .insert({ user_id: user.id });

      if (insertError) {
        console.error("Error creating progression row:", insertError);
        setError(insertError);
      } else {
        console.log("Successfully created new progression row.");
        setProgression({
          totalXp: 0,
          currentLevel: 1,
          xpToNextLevel: 100,
          xpProgress: 0,
          xpInCurrentLevel: 0,
        });
      }
    }

    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchProgression();
  }, [fetchProgression]);

  const awardXp = async (xpAmount: number): Promise<AwardXpResult | null> => {
    if (!user) return null;

    const { data, error } = await supabase.rpc("award_xp", {
      p_user_id: user.id,
      p_xp_amount: xpAmount,
    });

    if (error) {
      console.error("Error awarding XP:", error);
      return null;
    }

    const result = data?.[0];
    if (result) {
      await fetchProgression();
      return {
        newTotalXp: result.new_total_xp,
        newLevel: result.new_level,
        leveledUp: result.leveled_up,
        xpToNext: result.xp_to_next,
      };
    }

    return null;
  };

  return { progression, loading, error, awardXp, refetch: fetchProgression };
};

// Helper to calculate total XP needed to reach a level
function calculateTotalXpForLevel(level: number): number {
  let total = 0;
  for (let i = 1; i < level; i++) {
    total += Math.floor(100 * Math.pow(i, 1.5));
  }
  return total;
}

// Calculate XP for completing a workout
export const calculateWorkoutXp = (
  difficulty: string,
  streak: number,
  exercisesCompleted: number,
  totalExercises: number,
  timeSlot: "morning" | "afternoon" | "night"
): { baseXp: number; bonusXp: number; totalXp: number; breakdown: string[] } => {
  const breakdown: string[] = [];

  // Base XP by difficulty
  let baseXp = 50;
  if (difficulty === "intermediate") baseXp = 75;
  if (difficulty === "advanced") baseXp = 100;
  breakdown.push(`Base XP (${difficulty}): +${baseXp}`);

  let bonusXp = 0;

  // Streak bonus (10% per day, max 50%)
  if (streak > 0) {
    const streakMultiplier = Math.min(streak * 0.1, 0.5);
    const streakBonus = Math.floor(baseXp * streakMultiplier);
    bonusXp += streakBonus;
    breakdown.push(`Streak bonus (${streak} days): +${streakBonus}`);
  }

  // Completion bonus
  if (exercisesCompleted === totalExercises && totalExercises > 0) {
    bonusXp += 25;
    breakdown.push("Full completion: +25");
  }

  // Morning early bird bonus
  if (timeSlot === "morning") {
    bonusXp += 10;
    breakdown.push("Early bird bonus: +10");
  }

  // Duration Bonus (Reward for longer sessions)
  // Assuming average exercise takes 3-4 mins including rest
  const estimatedDuration = Math.max(20, totalExercises * 3);
  if (estimatedDuration > 20) {
    const extraTime = estimatedDuration - 20;
    const timeBonus = Math.floor(extraTime / 5) * 5; // +5 XP per 5 mins over 20m
    if (timeBonus > 0) {
      bonusXp += timeBonus;
      breakdown.push(`Endurance bonus (>20m): +${timeBonus}`);
    }
  }

  const totalXp = baseXp + bonusXp;

  return { baseXp, bonusXp, totalXp, breakdown };
};
