import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface SharedWorkoutData {
  workoutTitle: string;
  exercisesCompleted: number;
  durationSeconds: number;
  xpEarned: number;
  workoutHistoryId?: string;
  message?: string;
}

/** Row returned by the get_shared_workout() database function. */
interface SharedWorkoutRow {
  id: string;
  user_id: string;
  share_code: string;
  workout_title: string;
  exercises_completed: number;
  duration_seconds: number;
  xp_earned: number;
  message?: string;
  created_at: string;
  expires_at: string | null;
  sharer_name: string | null;
  sharer_avatar: string | null;
  sharer_streak: number | null;
}

export const useShareWorkout = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);

  const generateShareCode = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let result = "";
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  const createShare = async (data: SharedWorkoutData): Promise<string | null> => {
    if (!user) return null;
    setLoading(true);

    try {
      const shareCode = generateShareCode();
      
      const { error } = await supabase.from("shared_workouts").insert({
        user_id: user.id,
        workout_history_id: data.workoutHistoryId,
        share_code: shareCode,
        message: data.message,
        workout_title: data.workoutTitle,
        exercises_completed: data.exercisesCompleted,
        duration_seconds: data.durationSeconds,
        xp_earned: data.xpEarned,
      });

      if (error) throw error;

      return shareCode;
    } catch (error) {
      console.error("Error creating share:", error);
      toast.error("Failed to create share link.");
      return null;
    } finally {
      setLoading(false);
    }
  };

  const getShareUrl = (shareCode: string) => {
    // Never window.location.origin - on native this resolves to Capacitor's
    // internal https://localhost WebView origin, not a real reachable URL,
    // so every shared link pointed nowhere useful for the recipient.
    return `https://pulse-xp.vercel.app/share/${shareCode}`;
  };

  const copyShareLink = async (shareCode: string) => {
    const url = getShareUrl(shareCode);
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied to clipboard!");
      return true;
    } catch {
      toast.error("Failed to copy link.");
      return false;
    }
  };

  const nativeShare = async (shareCode: string, workoutTitle: string) => {
    const url = getShareUrl(shareCode);
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Check out my workout!",
          text: `I just completed "${workoutTitle}" on PULSE!`,
          url,
        });
        return true;
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          console.error("Error sharing:", error);
        }
        return false;
      }
    } else {
      return copyShareLink(shareCode);
    }
  };

  const fetchSharedWorkout = async (shareCode: string) => {
    try {
      // One server-side lookup by link code (also returns the sharer's public
      // card), so the whole table never has to be readable.
      const { data, error } = await supabase.rpc("get_shared_workout", { p_share_code: shareCode });

      if (error) throw error;
      if (!data) return null;

      const row = data as unknown as SharedWorkoutRow;
      return {
        ...row,
        sharerName: row.sharer_name || "PULSE User",
        sharerAvatar: row.sharer_avatar ?? undefined,
        sharerStreak: row.sharer_streak || 0,
      };
    } catch (error) {
      console.error("Error fetching shared workout:", error);
      return null;
    }
  };

  return {
    loading,
    createShare,
    getShareUrl,
    copyShareLink,
    nativeShare,
    fetchSharedWorkout,
  };
};
