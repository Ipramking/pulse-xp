import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface Friend {
  id: string;
  friendId: string;
  displayName: string;
  avatarUrl?: string;
  status: "pending" | "accepted" | "declined";
  isOutgoing: boolean;
  currentStreak?: number;
  totalXp?: number;
  currentLevel?: number;
  fitnessLevel?: string;
  weeklyXp?: number;
  rank?: number;
  lastWorkoutDate?: string;
  gatesCompleted?: number;
  goals?: string[] | null;
  workoutGoal?: string | null;
}

export interface UserSearchResult {
  userId: string;
  displayName: string;
  avatarUrl?: string;
}

// Helper to calculate level from total XP
const calculateLevelFromXp = (totalXp: number): number => {
  let level = 1;
  let xpForNextLevel = 100; // Level 1 -> 2
  let accumulatedXp = 0;

  while (accumulatedXp + xpForNextLevel <= totalXp) {
    accumulatedXp += xpForNextLevel;
    level++;
    xpForNextLevel = Math.floor(100 * Math.pow(level, 1.5));
  }
  return level;
};

export const useFriends = () => {
  const { user } = useAuth();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [pendingRequests, setPendingRequests] = useState<Friend[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFriends = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    try {
      // Fetch all friend relationships
      const { data: friendships, error } = await supabase
        .from("friends")
        .select("*")
        .or(`user_id.eq.${user.id},friend_id.eq.${user.id}`);

      if (error) throw error;

      if (!friendships || friendships.length === 0) {
        setFriends([]);
        setPendingRequests([]);
        setLoading(false);
        return;
      }

      // Get unique user IDs to fetch profiles
      const userIds = new Set<string>();
      friendships.forEach((f) => {
        if (f.user_id !== user.id) userIds.add(f.user_id);
        if (f.friend_id !== user.id) userIds.add(f.friend_id);
      });

      const ids = Array.from(userIds);

      // Fetch profiles (note: may be restricted by RLS; we fall back to "Unknown User")
      const { data: profiles } = await supabase
        .from("public_profiles")
        .select("user_id, display_name, avatar_url, fitness_level, goals, workout_goal")
        .in("user_id", ids);

      // Fetch stats directly from DB (since we fixed RLS)
      const { data: progressionData } = await supabase
        .from("user_progression")
        .select("user_id, total_xp, current_level")
        .in("user_id", ids);

      const { data: streaks } = await supabase
        .from("user_streaks")
        .select("user_id, current_streak, last_workout_date")
        .in("user_id", ids);

      // Fetch weekly XP for sorting/display (optional, but good for context)
      const weekStart = new Date();
      weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1); // Monday
      weekStart.setHours(0, 0, 0, 0);

      const { data: weeklyData } = await supabase
        .from("workout_history")
        .select("user_id, xp_earned")
        .in("user_id", ids)
        .gte("completed_at", weekStart.toISOString());

      // Aggregate weekly XP
      const weeklyXpMap = new Map<string, number>();
      weeklyData?.forEach((w) => {
        weeklyXpMap.set(w.user_id, (weeklyXpMap.get(w.user_id) || 0) + (w.xp_earned || 0));
      });

      const { data: completedGates } = await supabase
        .from("challenge_participants")
        .select("user_id")
        .in("user_id", ids)
        .eq("status", "completed");

      const gatesCompletedMap = new Map<string, number>();
      completedGates?.forEach((g) => {
        gatesCompletedMap.set(g.user_id, (gatesCompletedMap.get(g.user_id) || 0) + 1);
      });

      const progressionMap = new Map(progressionData?.map((p) => [p.user_id, p]) || []);
      const streakMap = new Map(streaks?.map((s) => [s.user_id, s]) || []);
      const profileMap = new Map(profiles?.map((p) => [p.user_id, p]) || []);

      const accepted: Friend[] = [];
      const pending: Friend[] = [];

      friendships.forEach((friendship) => {
        const isOutgoing = friendship.user_id === user.id;
        const friendUserId = isOutgoing ? friendship.friend_id : friendship.user_id;
        const profile = profileMap.get(friendUserId);
        const progression = progressionMap.get(friendUserId);
        const streak = streakMap.get(friendUserId);
        const weeklyXp = weeklyXpMap.get(friendUserId) || 0;

        const totalXp = progression?.total_xp || 0;
        const currentLevel = progression?.current_level || 1;
        const currentStreak = streak?.current_streak || 0;
        const lastWorkoutDate = streak?.last_workout_date;

        // Calculate fitness level if missing from profile, or use existing
        // (logic kept simple for now)

        const friend: Friend = {
          id: friendship.id,
          friendId: friendUserId,
          displayName: profile?.display_name || "Unknown User",
          avatarUrl: profile?.avatar_url,
          status: friendship.status as "pending" | "accepted" | "declined",
          isOutgoing,
          currentStreak,
          totalXp,
          currentLevel,
          fitnessLevel: profile?.fitness_level || undefined,
          weeklyXp,
          rank: undefined, // Rank is hard to calc globally here without heavy query
          lastWorkoutDate,
          gatesCompleted: gatesCompletedMap.get(friendUserId) || 0,
          goals: profile?.goals ?? null,
          workoutGoal: profile?.workout_goal ?? null,
        };

        if (friendship.status === "accepted") {
          accepted.push(friend);
        } else if (friendship.status === "pending") {
          pending.push(friend);
        }
      });

      setFriends(accepted);
      setPendingRequests(pending);
    } catch (error) {
      console.error("Error fetching friends:", error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchFriends();
  }, [fetchFriends]);

  const searchUsers = useCallback(async (query: string): Promise<UserSearchResult[]> => {
    if (!user) return [];

    const term = query.trim();
    if (term.length < 2) return [];

    try {
      // Changed from edge function to direct DB query for reliability
      const { data: profiles, error } = await supabase
        .from("public_profiles")
        .select("user_id, display_name, avatar_url")
        .ilike("display_name", `%${term}%`)
        .limit(10);

      if (error) {
        throw error;
      }

      const users = (profiles ?? []) as Array<{ user_id: string; display_name: string | null; avatar_url: string | null }>;

      return users.map((u) => ({
        userId: u.user_id,
        displayName: u.display_name || "Unknown User",
        avatarUrl: u.avatar_url || undefined,
      }));
    } catch (error) {
      console.error("Search users error:", error);
      toast.error("Failed to search for users.");
      return [];
    }
  }, [user]);

  const sendFriendRequest = async (friendId: string, friendDisplayName?: string) => {
    if (!user) return false;

    try {
      // Check if already friends or pending
      const { data: existing, error: existingError } = await supabase
        .from("friends")
        .select("id, status")
        .or(
          `and(user_id.eq.${user.id},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${user.id})`,
        )
        .maybeSingle();

      if (existingError) {
        console.error("Existing check error:", existingError);
        toast.error("Failed to check existing friendship.");
        return false;
      }

      if (existing) {
        if (existing.status === "accepted") {
          toast.error("You're already friends!");
        } else {
          toast.error("Friend request already pending.");
        }
        return false;
      }

      const { data: inserted, error } = await supabase
        .from("friends")
        .insert({ user_id: user.id, friend_id: friendId, status: "pending" })
        .select("id")
        .single();

      if (error) {
        console.error("Insert error:", error);
        toast.error("Failed to send friend request.");
        return false;
      }

      toast.success(`Friend request sent${friendDisplayName ? ` to ${friendDisplayName}` : ""}!`);
      fetchFriends();

      // Best-effort - the request itself already succeeded either way.
      supabase.functions
        .invoke("notify-user", { body: { type: "friend_request", friendshipId: inserted.id } })
        .catch(() => {});

      return true;
    } catch (error) {
      console.error("Error sending friend request:", error);
      toast.error("Failed to send friend request.");
      return false;
    }
  };

  const acceptFriendRequest = async (friendshipId: string) => {
    try {
      const { error } = await supabase
        .from("friends")
        .update({ status: "accepted" })
        .eq("id", friendshipId);

      if (error) throw error;

      toast.success("Friend request accepted!");
      fetchFriends();
    } catch (error) {
      console.error("Error accepting friend request:", error);
      toast.error("Failed to accept friend request.");
    }
  };

  const declineFriendRequest = async (friendshipId: string) => {
    try {
      // Delete rather than mark "declined": a lingering declined row made the
      // requester see "already pending" forever and blocked any future request.
      const { error } = await supabase
        .from("friends")
        .delete()
        .eq("id", friendshipId);

      if (error) throw error;

      toast.success("Friend request declined.");
      fetchFriends();
    } catch (error) {
      console.error("Error declining friend request:", error);
      toast.error("Failed to decline friend request.");
    }
  };

  const removeFriend = async (friendshipId: string) => {
    try {
      const { error } = await supabase
        .from("friends")
        .delete()
        .eq("id", friendshipId);

      if (error) throw error;

      toast.success("Friend removed.");
      fetchFriends();
    } catch (error) {
      console.error("Error removing friend:", error);
      toast.error("Failed to remove friend.");
    }
  };

  const getUserStats = useCallback(async (userId: string) => {
    // Check if we already have this friend's stats in our robustly-fetched list
    const existingFriend = friends.find(f => f.friendId === userId);
    if (existingFriend) {
      return {
        displayName: existingFriend.displayName,
        avatarUrl: existingFriend.avatarUrl,
        totalXp: existingFriend.totalXp || 0,
        currentLevel: existingFriend.currentLevel || 1,
        currentStreak: existingFriend.currentStreak || 0,
        fitnessLevel: existingFriend.fitnessLevel,
        weeklyXp: existingFriend.weeklyXp,
        gatesCompleted: existingFriend.gatesCompleted || 0,
        goals: existingFriend.goals ?? null,
        workoutGoal: existingFriend.workoutGoal ?? null,
      };
    }

    try {
      const { data: profile } = await supabase
        .from("public_profiles")
        .select("display_name, avatar_url, fitness_level, goals, workout_goal")
        .eq("user_id", userId)
        .single();

      // For non-friends, we might still be blocked by RLS for these tables,
      // but we'll try anyway.
      const { data: progression } = await supabase
        .from("user_progression")
        .select("total_xp, current_level")
        .eq("user_id", userId)
        .maybeSingle();

      const { data: streak } = await supabase
        .from("user_streaks")
        .select("current_streak")
        .eq("user_id", userId)
        .maybeSingle();

      const { count: gatesCompleted } = await supabase
        .from("challenge_participants")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("status", "completed");

      return {
        displayName: profile?.display_name || "Unknown",
        avatarUrl: profile?.avatar_url,
        totalXp: progression?.total_xp || 0,
        currentLevel: progression?.current_level || 1,
        currentStreak: streak?.current_streak || 0,
        fitnessLevel: profile?.fitness_level || undefined,
        weeklyXp: 0, // Cannot easily fetch weekly XP for non-friends without another robust call
        gatesCompleted: gatesCompleted || 0,
        goals: profile?.goals ?? null,
        workoutGoal: profile?.workout_goal ?? null,
      };
    } catch (error) {
      console.error("Error fetching user stats:", error);
      return null;
    }
  }, [friends]);

  return {
    friends,
    pendingRequests,
    loading,
    searchUsers,
    sendFriendRequest,
    acceptFriendRequest,
    declineFriendRequest,
    removeFriend,
    getUserStats,
    refresh: fetchFriends,
  };
};
