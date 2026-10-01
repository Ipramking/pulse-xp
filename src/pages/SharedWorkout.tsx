import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useShareWorkout } from "@/hooks/useShareWorkout";
import { useAuth } from "@/hooks/useAuth";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlowButton } from "@/components/pulse/GlowButton";
import { PulseLogo } from "@/components/pulse/PulseLogo";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Fire, Clock, Trophy, CircleNotch } from "@phosphor-icons/react";

interface SharedWorkoutDetails {
  workout_title: string;
  exercises_completed: number;
  duration_seconds: number;
  xp_earned: number;
  message?: string;
  created_at: string;
  sharerName: string;
  sharerAvatar?: string;
  sharerStreak: number;
}

const SharedWorkout = () => {
  const { shareCode } = useParams<{ shareCode: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { fetchSharedWorkout } = useShareWorkout();
  const [workout, setWorkout] = useState<SharedWorkoutDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    const loadWorkout = async () => {
      if (!shareCode) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      const data = await fetchSharedWorkout(shareCode);
      if (data) {
        setWorkout(data as SharedWorkoutDetails);
      } else {
        setNotFound(true);
      }
      setLoading(false);
    };

    loadWorkout();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the trigger changes; the helper it calls is re-created every render, so listing it would refetch on every render
  }, [shareCode]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <CircleNotch className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (notFound || !workout) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4">
        <GlassCard className="text-center max-w-md">
          <div className="text-6xl mb-4">🔍</div>
          <h1 className="text-2xl font-bold mb-2">Workout Not Found</h1>
          <p className="text-muted-foreground mb-6">
            This shared workout may have expired or doesn't exist.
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
            <div className="text-5xl">🏋️</div>
            
            <div>
              <h1 className="text-2xl font-bold">{workout.workout_title}</h1>
              <p className="text-muted-foreground">Workout Complete!</p>
            </div>

            {/* Stats */}
            <div className="flex justify-center gap-8">
              <div className="text-center">
                <p className="text-3xl font-bold text-primary">{workout.exercises_completed}</p>
                <p className="text-sm text-muted-foreground">Exercises</p>
              </div>
              <div className="text-center">
                <div className="flex items-center justify-center gap-1">
                  <Clock className="w-5 h-5 text-primary" />
                  <p className="text-3xl font-bold text-primary">{formatDuration(workout.duration_seconds)}</p>
                </div>
                <p className="text-sm text-muted-foreground">Duration</p>
              </div>
            </div>

            {/* XP Badge */}
            <div className="inline-flex items-center gap-2 bg-accent/20 text-accent px-4 py-2 rounded-full">
              <Trophy className="w-5 h-5" />
              <span className="font-bold">{workout.xp_earned} XP Earned</span>
            </div>

            {workout.message && (
              <p className="text-muted-foreground italic">"{workout.message}"</p>
            )}
          </div>
        </GlassCard>

        {/* Sharer Info */}
        <GlassCard className="animate-slide-up" style={{ animationDelay: "100ms" }}>
          <div className="flex items-center gap-4">
            <Avatar className="w-12 h-12">
              <AvatarImage src={workout.sharerAvatar} />
              <AvatarFallback className="bg-primary/10 text-primary">
                {workout.sharerName.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <p className="font-semibold">{workout.sharerName}</p>
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <Fire className="w-4 h-4 text-orange-500" />
                <span>{workout.sharerStreak} day streak</span>
              </div>
            </div>
          </div>
        </GlassCard>

        {/* CTA */}
        <div className="text-center animate-fade-in" style={{ animationDelay: "200ms" }}>
          <GlowButton size="lg" onClick={() => navigate(user ? "/home" : "/auth")}>
            {user ? "Go to Dashboard" : "Try PULSE Free"}
          </GlowButton>
          <p className="text-sm text-muted-foreground mt-3">
            {user ? "Continue your fitness journey" : "AI-powered workouts for beginners"}
          </p>
        </div>
      </div>
    </div>
  );
};

export default SharedWorkout;
