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

      // Best-effort daily-goal signal - never blocks the share itself
      supabase.from("daily_actions").upsert(
        { user_id: user.id, action: "share_win", date: new Date().toLocaleDateString("en-CA") },
        { onConflict: "user_id,action,date", ignoreDuplicates: true }
      ).then();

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

      const row = data as Record<string, any>;
      return {
        ...row,
        sharerName: row.sharer_name || "PULSE User",
        sharerAvatar: row.sharer_avatar as string | null,
        sharerStreak: (row.sharer_streak as number) || 0,
      } as typeof row & { sharerName: string; sharerAvatar: string | null; sharerStreak: number };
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
