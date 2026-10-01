import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface Challenge {
  id: string;
  creatorId: string;
  creatorName: string;
  title: string;
  description?: string;
  challengeType: "streak" | "workouts" | "xp" | "duration";
  targetValue: number;
  startDate: string;
  endDate: string;
  createdAt: string;
  participants: ChallengeParticipant[];
  isCreator: boolean;
  hasJoined: boolean;
  myProgress?: number;
  myStatus?: "active" | "completed" | "abandoned";
  isPublic: boolean;
  shareCode?: string;
  rewardXp?: number;
}

export interface ChallengeParticipant {
  id: string;
  userId: string;
  displayName: string;
  avatarUrl?: string;
  currentProgress: number;
  joinedAt: string;
  status?: "active" | "completed" | "abandoned";
  completedAt?: string;
}

export const useChallenges = () => {
  const { user } = useAuth();
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [publicChallenges, setPublicChallenges] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchChallenges = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    try {
      // Get challenges user created or participates in
      const { data: participations } = await supabase
        .from("challenge_participants")
        .select("challenge_id")
        .eq("user_id", user.id);

      const participatedChallengeIds = participations?.map((p) => p.challenge_id) || [];

      // Fetch challenges
      const { data: challengeData, error } = await supabase
        .from("challenges")
        .select("*")
        .or(`creator_id.eq.${user.id},is_public.eq.true${participatedChallengeIds.length > 0 ? `,id.in.(${participatedChallengeIds.join(",")})` : ""}`);

      if (error) throw error;

      if (!challengeData || challengeData.length === 0) {
        setChallenges([]);
        setLoading(false);
        return;
      }

      // Deduplicate challenges (because .or() might return duplicates if conditions overlap)
      const uniqueChallengesMap = new Map();
      challengeData.forEach(c => uniqueChallengesMap.set(c.id, c));
      const uniqueChallenges = Array.from(uniqueChallengesMap.values());

      // Get all participants for these challenges
      const challengeIds = uniqueChallenges.map((c) => c.id);
      const { data: allParticipants } = await supabase
        .from("challenge_participants")
        .select("*")
        .in("challenge_id", challengeIds);

      // Get unique user IDs
      const userIds = new Set<string>();
      uniqueChallenges.forEach((c) => userIds.add(c.creator_id));
      allParticipants?.forEach((p) => userIds.add(p.user_id));

      // Fetch profiles
      const { data: profiles } = await supabase
        .from("public_profiles")
        .select("user_id, display_name, avatar_url")
        .in("user_id", Array.from(userIds));

      const profileMap = new Map(profiles?.map((p) => [p.user_id, p]) || []);

      // Build challenge objects
      const formattedChallenges: Challenge[] = uniqueChallenges.map((c) => {
        const creatorProfile = profileMap.get(c.creator_id);
        const challengeParticipants = allParticipants?.filter((p) => p.challenge_id === c.id) || [];

        const participants: ChallengeParticipant[] = challengeParticipants.map((p) => {
          const profile = profileMap.get(p.user_id);
          const isCompleted = !!p.completed_at;
          return {
            id: p.id,
            userId: p.user_id,
            displayName: profile?.display_name || "Unknown User",
            avatarUrl: profile?.avatar_url,
            currentProgress: p.current_progress,
            joinedAt: p.joined_at,
            status: isCompleted ? "completed" : "active",
            completedAt: p.completed_at
          };
        });

        const myParticipation = challengeParticipants.find((p) => p.user_id === user.id);
        const myIsCompleted = myParticipation?.completed_at;

        return {
          id: c.id,
          creatorId: c.creator_id,
          creatorName: creatorProfile?.display_name || "Unknown User",
          title: c.title,
          description: c.description,
          challengeType: c.challenge_type as "streak" | "workouts" | "xp" | "duration",
          targetValue: c.target_value,
          startDate: c.start_date,
          endDate: c.end_date,
          createdAt: c.created_at,
          participants,
          isCreator: c.creator_id === user.id,
          hasJoined: !!myParticipation,
          myProgress: myParticipation?.current_progress || 0,
          myStatus: myIsCompleted ? "completed" : "active",
          isPublic: c.is_public || false,
          shareCode: c.share_code,
          rewardXp: c.reward_xp
        };
      });

      // Separate user's challenges from public ones they haven't joined
      const myChallenges = formattedChallenges.filter(c => c.isCreator || c.hasJoined);
      // Public tab lists every public gate. Gates you created or already
      // joined stay visible (so the tab isn't empty when yours are the only
      // ones) but the UI shows a status badge instead of a Join button.
      const publicOnly = formattedChallenges.filter(c => c.isPublic);

      setChallenges(myChallenges);
      setPublicChallenges(publicOnly);
    } catch (error) {
      console.error("Error fetching challenges:", error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchChallenges();
  }, [fetchChallenges]);

  const createChallenge = async (challenge: {
    title: string;
    description?: string;
    challengeType: "streak" | "workouts" | "xp" | "duration";
    targetValue: number;
    startDate: string;
    endDate: string;
    isPublic?: boolean;
    invitedUserIds?: string[];
  }) => {
    if (!user) return null;

    // Validate dates
    const start = new Date(challenge.startDate);
    const end = new Date(challenge.endDate);

    if (end < start) {
      toast.error("End date must be after start date");
      return null;
    }

    if (challenge.targetValue <= 0) {
      toast.error("Target value must be greater than 0");
      return null;
    }

    try {
      // Generate share code for sharing
      const shareCode = Math.random().toString(36).substring(2, 10).toUpperCase();

      const { data, error } = await supabase
        .from("challenges")
        .insert({
          creator_id: user.id,
          title: challenge.title.trim(),
          description: challenge.description?.trim() || null,
          challenge_type: challenge.challengeType,
          target_value: challenge.targetValue,
          start_date: challenge.startDate,
          end_date: challenge.endDate,
          is_public: challenge.isPublic || false,
          share_code: shareCode,
        })
        .select()
        .single();

      if (error) {
        console.error("Challenge insert error:", error);
        toast.error(error.message || "Failed to open gate.");
        return null;
      }

      // Auto-join creator
      const participantsToInsert = [{
        challenge_id: data.id,
        user_id: user.id,
        current_progress: 0,
      }];

      // Add invited users if any
      if (challenge.invitedUserIds && challenge.invitedUserIds.length > 0) {
        challenge.invitedUserIds.forEach(invitedId => {
          participantsToInsert.push({
            challenge_id: data.id,
            user_id: invitedId,
            current_progress: 0,
          });
        });
      }

      const { error: participantError } = await supabase.from("challenge_participants").insert(participantsToInsert);

      if (participantError) {
        console.error("Participant insert error:", participantError);
        // Gate was created but joining failed
        toast.error("Gate opened, but failed to add some hunters.");
      }

      // Best-effort - the gate and invites already exist either way.
      if (!participantError && challenge.invitedUserIds && challenge.invitedUserIds.length > 0) {
        supabase.functions
          .invoke("notify-user", {
            body: { type: "challenge_invite", challengeId: data.id, inviteeIds: challenge.invitedUserIds },
          })
          .catch(() => {});
      }

      toast.success("Gate opened!");
      fetchChallenges();
      return data;
    } catch (error) {
      console.error("Error creating challenge:", error);
      toast.error("Failed to open gate.");
      return null;
    }
  };

  const joinChallenge = async (challengeId: string) => {
    if (!user) return false;

    const target = challenges.find((c) => c.id === challengeId) ?? publicChallenges.find((c) => c.id === challengeId);
    if (target?.hasJoined) return true; // already in - nothing to do
    if (target && new Date(target.endDate) < new Date()) {
      toast.error("This gate has already ended.");
      return false;
    }

    try {
      const { error } = await supabase.from("challenge_participants").insert({
        challenge_id: challengeId,
        user_id: user.id,
        current_progress: 0,
      });

      if (error) {
        // 23505 = unique_violation - a race let two taps through, or the
        // list was stale. Either way the user is already in - not a failure.
        if (error.code === "23505") {
          toast.success("You're already in this gate!");
          fetchChallenges();
          return true;
        }
        console.error("Error joining challenge:", error);
        toast.error(error.message || "Failed to enter gate.");
        return false;
      }

      toast.success("Entered gate!");
      fetchChallenges();
      return true;
    } catch (error) {
      console.error("Error joining challenge:", error);
      toast.error("Failed to enter gate.");
      return false;
    }
  };

  const leaveChallenge = async (challengeId: string) => {
    if (!user) return false;

    try {
      const { error } = await supabase
        .from("challenge_participants")
        .delete()
        .eq("challenge_id", challengeId)
        .eq("user_id", user.id);

      if (error) throw error;

      toast.success("Left gate.");
      fetchChallenges();
      return true;
    } catch (error) {
      console.error("Error leaving challenge:", error);
      toast.error("Failed to leave gate.");
      return false;
    }
  };

  const deleteChallenge = async (challengeId: string) => {
    if (!user) return false;

    try {
      const { error } = await supabase
        .from("challenges")
        .delete()
        .eq("id", challengeId)
        .eq("creator_id", user.id);

      if (error) throw error;

      toast.success("Gate closed.");
      fetchChallenges();
      return true;
    } catch (error) {
      console.error("Error deleting challenge:", error);
      toast.error("Failed to close gate.");
      return false;
    }
  };

  const getShareUrl = (shareCode: string) => {
    // Never window.location.origin - on native this resolves to Capacitor's
    // internal https://localhost WebView origin, not a real reachable URL.
    return `https://pulse-xp.vercel.app/challenge/${shareCode}`;
  };

  const copyShareLink = async (shareCode: string) => {
    const url = getShareUrl(shareCode);
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Gate link copied!");
      return true;
    } catch {
      toast.error("Failed to copy link.");
      return false;
    }
  };

  const fetchChallengeByShareCode = async (shareCode: string) => {
    try {
      const { data, error } = await supabase
        .from("challenges")
        .select("*")
        .eq("share_code", shareCode)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Error fetching challenge:", error);
      return null;
    }
  };

  const claimReward = async (challengeId: string) => {
    if (!user) return null;

    try {
      const { data, error } = await supabase.rpc("claim_challenge_reward", {
        p_challenge_id: challengeId,
      });

      if (error) throw error;

      const result = data as { success?: boolean; xp_awarded?: number; message?: string } | null;
      if (result?.success) {
        toast.success(`Reward Claimed! +${result.xp_awarded} XP`);
        fetchChallenges(); // Refresh to update status
        return result;
      } else {
        toast.error(result?.message || "Failed to claim reward.");
        return null;
      }
    } catch (error) {
      console.error("Error claiming reward:", error);
      toast.error("Failed to claim reward.");
      return null;
    }
  };

  return {
    challenges,
    publicChallenges,
    loading,
    createChallenge,
    joinChallenge,
    leaveChallenge,
    deleteChallenge,
    claimReward,
    refresh: fetchChallenges,
    getShareUrl,
    copyShareLink,
    fetchChallengeByShareCode,
  };
};
