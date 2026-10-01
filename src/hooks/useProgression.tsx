import { useState, useEffect, useCallback } from "react";
import type { PostgrestError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface Progression {
  totalXp: number;
  currentLevel: number;
  xpToNextLevel: number;
  xpProgress: number; // percentage of progress to next level
  xpInCurrentLevel: number; // exact XP earned in current level
}

export const useProgression = () => {
  const { user } = useAuth();
  const [progression, setProgression] = useState<Progression | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<PostgrestError | null>(null);

  const fetchProgression = useCallback(async () => {
    setError(null);
    if (!user) return;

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

  return { progression, loading, error, refetch: fetchProgression };
};

// Helper to calculate total XP needed to reach a level
function calculateTotalXpForLevel(level: number): number {
  let total = 0;
  for (let i = 1; i < level; i++) {
    total += Math.floor(100 * Math.pow(i, 1.5));
  }
  return total;
}
