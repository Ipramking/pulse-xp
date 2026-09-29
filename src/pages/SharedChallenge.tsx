import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useChallenges } from "@/hooks/useChallenges";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlowButton } from "@/components/pulse/GlowButton";
import { PulseLogo } from "@/components/pulse/PulseLogo";
import { supabase } from "@/integrations/supabase/client";
import { CircleNotch, Calendar, Target, Users } from "@phosphor-icons/react";
import { format } from "date-fns";

interface ChallengeDetails {
  id: string;
  title: string;
  description?: string;
  challenge_type: string;
  target_value: number;
  start_date: string;
  end_date: string;
  creator_id: string;
  creatorName?: string;
  participantCount?: number;
}

const SharedChallenge = () => {
  const { shareCode } = useParams<{ shareCode: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { joinChallenge } = useChallenges();
  const [challenge, setChallenge] = useState<ChallengeDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    const loadChallenge = async () => {
      if (!shareCode) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from("challenges")
          .select("*")
          .eq("share_code", shareCode)
          .single();

        if (error || !data) {
          setNotFound(true);
          setLoading(false);
          return;
        }

        // Get creator profile
        const { data: profile } = await supabase
          .from("profiles")
          .select("display_name")
          .eq("user_id", data.creator_id)
          .single();

        // Get participant count
        const { count } = await supabase
          .from("challenge_participants")
          .select("*", { count: "exact", head: true })
          .eq("challenge_id", data.id);

        setChallenge({
          ...data,
          creatorName: profile?.display_name || "Unknown User",
          participantCount: count || 0,
        });
      } catch (error) {
        console.error("Error fetching challenge:", error);
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    };

    loadChallenge();
  }, [shareCode]);

  const getChallengeTypeLabel = (type: string) => {
    switch (type) {
      case "streak": return "Day Streak";
      case "workouts": return "Workouts";
      case "xp": return "XP";
      case "duration": return "Minutes";
      default: return type;
    }
  };

  const handleJoin = async () => {
    if (!user || !challenge) {
      navigate("/auth");
      return;
    }
    
    setJoining(true);
    const success = await joinChallenge(challenge.id);
    setJoining(false);
    
    if (success) {
      navigate("/social");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <CircleNotch className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (notFound || !challenge) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4">
        <GlassCard className="text-center max-w-md">
          <div className="text-6xl mb-4">🔍</div>
          <h1 className="text-2xl font-bold mb-2">Challenge Not Found</h1>
          <p className="text-muted-foreground mb-6">
            This challenge may have been deleted or doesn't exist.
          </p>
          <GlowButton onClick={() => navigate("/")}>
            Go to PULSE
          </GlowButton>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background px-4 py-8">
      <div className="fixed inset-0 bg-gradient-to-b from-primary/5 via-transparent to-accent/5 pointer-events-none" />
      
      <div className="max-w-md mx-auto space-y-6">
        {/* Logo */}
        <div className="flex justify-center animate-fade-in">
          <PulseLogo size="md" />
        </div>

        {/* Main Card */}
        <GlassCard glow className="text-center animate-slide-up">
          <div className="space-y-6">
            <div className="text-5xl">🎯</div>
            
            <div>
              <h1 className="text-2xl font-bold">{challenge.title}</h1>
              <p className="text-muted-foreground">by {challenge.creatorName}</p>
            </div>

            {challenge.description && (
              <p className="text-muted-foreground">{challenge.description}</p>
            )}

            {/* Challenge Details */}
            <div className="flex justify-center gap-6">
              <div className="text-center">
                <div className="flex items-center justify-center gap-1">
                  <Target className="w-5 h-5 text-primary" />
                  <p className="text-2xl font-bold text-primary">{challenge.target_value}</p>
                </div>
                <p className="text-sm text-muted-foreground">{getChallengeTypeLabel(challenge.challenge_type)}</p>
              </div>
              <div className="text-center">
                <div className="flex items-center justify-center gap-1">
                  <Users className="w-5 h-5 text-primary" />
                  <p className="text-2xl font-bold text-primary">{challenge.participantCount}</p>
                </div>
                <p className="text-sm text-muted-foreground">Participants</p>
              </div>
            </div>

            {/* Dates */}
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Calendar className="w-4 h-4" />
              <span>
                {format(new Date(challenge.start_date), "MMM d, yyyy")} - {format(new Date(challenge.end_date), "MMM d, yyyy")}
              </span>
            </div>
          </div>
        </GlassCard>

        {/* CTA */}
        <div className="text-center animate-fade-in" style={{ animationDelay: "200ms" }}>
          {user ? (
            <>
              <GlowButton size="lg" onClick={handleJoin} disabled={joining}>
                {joining ? "Joining..." : "Join Challenge"}
              </GlowButton>
              <p className="text-sm text-muted-foreground mt-3">
                Compete with others and earn XP!
              </p>
            </>
          ) : (
            <>
              <GlowButton size="lg" onClick={() => navigate("/auth")}>
                Sign Up to Join
              </GlowButton>
              <p className="text-sm text-muted-foreground mt-3">
                Create a free PULSE account to participate
              </p>
            </>
          )}
        </div>

        {/* Secondary action */}
        <div className="text-center">
          <button
            onClick={() => navigate(user ? "/social" : "/")}
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            {user ? "Back to Social" : "Learn more about PULSE"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SharedChallenge;