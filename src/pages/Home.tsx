import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { BottomNav } from "@/components/pulse/BottomNav";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlowButton } from "@/components/pulse/GlowButton";
import { ProgressRing } from "@/components/pulse/ProgressRing";
import { AILoadingIndicator } from "@/components/pulse/AILoadingIndicator";
import { XPBar } from "@/components/pulse/XPBar";
import { WorkoutGenerationDialog, WorkoutPreferences } from "@/components/pulse/WorkoutGenerationDialog";

import { TimeSlotIndicator, getCurrentTimeSlot, TimeSlot } from "@/components/pulse/TimeSlotIndicator";
import { WeeklyGoals } from "@/components/pulse/WeeklyGoals";
import { ReportCard } from "@/components/pulse/ReportCard";
import { RivalCard } from "@/components/pulse/RivalCard";
import { Tutorial } from "@/components/pulse/Tutorial";
import { useProgression } from "@/hooks/useProgression";
import { supabase } from "@/integrations/supabase/client";
import { WorkoutCard } from "@/components/pulse/WorkoutCard";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { Barbell, Fire, Calendar, ClockCounterClockwise, Bed, User, Plus, Warning, Snowflake } from "@phosphor-icons/react";
import { toast } from "sonner";

interface Workout {
  id: string;
  title: string;
  description: string;
  exercises: Array<{ name: string; sets: number; reps: number; rest: number }>;
  duration_minutes: number;
  time_slot: TimeSlot;
  is_completed: boolean;
}

const timeSlotLabels: Record<TimeSlot, string> = {
  morning: "Morning Quest",
  afternoon: "Afternoon Quest",
  night: "Tonight's Quest",
};

const Home = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { progression, error: xpError, loading: xpLoading } = useProgression();
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [streak, setStreak] = useState(0);
  const [freezes, setFreezes] = useState(0);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [currentSlot, setCurrentSlot] = useState<TimeSlot>(getCurrentTimeSlot());
  const [isRestDay, setIsRestDay] = useState(false);
  const [preferredDays, setPreferredDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [showTutorial, setShowTutorial] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [userProfile, setUserProfile] = useState<Record<string, unknown> | null>(null);

  // Dialog State
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedSlotForGeneration, setSelectedSlotForGeneration] = useState<TimeSlot | null>(null);

  const location = useLocation();

  useEffect(() => {
    const fetchData = () => {
      if (user) {
        // console.log("Home: Fetching data due to user/location change");
        fetchTodayWorkouts();
        fetchStreak();
        fetchPreferences();
        checkTutorial();
      }
    };

    fetchData();

    // Auto-refresh on focus to handle "next day" scenario if app is left open
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchData();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    // Also check every minute if the day has changed
    const interval = setInterval(() => {
      const currentSlotCheck = getCurrentTimeSlot();
      if (currentSlotCheck !== currentSlot) {
        setCurrentSlot(currentSlotCheck);
        fetchData();
      }
    }, 60000);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      clearInterval(interval);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the trigger changes; the helper it calls is re-created every render, so listing it would refetch on every render
  }, [user, location.key]);

  const checkTutorial = async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("tutorial_completed, avatar_url, display_name")
      .eq("user_id", user?.id)
      .maybeSingle();

    if (error) {
      console.error("Error fetching profile:", error);
      return;
    }

    if (data) {
      setAvatarUrl(data.avatar_url);
      setDisplayName(data.display_name || "");
      if (!data.tutorial_completed) {
        setShowTutorial(true);
      }
    }
  };

  const handleTutorialComplete = async () => {
    setShowTutorial(false);
    await supabase
      .from("profiles")
      .update({ tutorial_completed: true })
      .eq("user_id", user?.id);
  };

  const fetchPreferences = async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("preferred_days, fitness_level, workout_goal, workout_location")
      .eq("user_id", user?.id)
      .maybeSingle();

    if (error) {
      console.error("Error fetching preferences:", error);
      return;
    }

    if (data) {
      setUserProfile(data);
      if (data.preferred_days) {
        setPreferredDays(data.preferred_days);
        const today = new Date().getDay(); // 0 = Sunday, 1 = Monday, etc.
        setIsRestDay(!data.preferred_days.includes(today));
      }
    }
  };

  const fetchStreak = async () => {
    const { data } = await supabase
      .from("user_streaks")
      .select("current_streak, freezes")
      .eq("user_id", user?.id)
      .maybeSingle();
    if (data) {
      setStreak(data.current_streak || 0);
      setFreezes(data.freezes || 0);
    }
  };

  const fetchTodayWorkouts = async () => {
    const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time
    const { data } = await supabase
      .from("workouts")
      .select("*")
      .eq("user_id", user?.id)
      .eq("scheduled_for", today);

    if (data) {
      const mapped: Workout[] = data.map((w) => ({
        id: w.id,
        title: w.title,
        description: w.description || "",
        exercises: w.exercises as Workout["exercises"],
        duration_minutes: w.duration_minutes || 30,
        time_slot: (w.time_slot as TimeSlot) || "morning",
        is_completed: w.is_completed || false,
      }));
      setWorkouts(mapped);
    }
    setLoading(false);
  };

  const [generatedOnRestDay, setGeneratedOnRestDay] = useState(false);

  // Open the dialog instead of generating immediately
  const openGenerationDialog = (slot: TimeSlot) => {
    setSelectedSlotForGeneration(slot);
    setDialogOpen(true);
  };

  const handleGenerateWithPreferences = (prefs: WorkoutPreferences) => {
    if (selectedSlotForGeneration) {
      generateWorkout(selectedSlotForGeneration, prefs);
    }
  };

  const generateWorkout = async (slot: TimeSlot, preferences?: WorkoutPreferences) => {
    setGenerating(true);
    try {
      // Use the new Hybrid AI Service (Direct Gemini + Offline Fallback)
      const { generateAIWorkout } = await import("@/services/ai");
      const workoutData = await generateAIWorkout({
        userProfile,
        timeSlot: slot,
        preferences // Pass the user preferences
      });

      if (workoutData) {
        // Save the result to the database
        const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time
        const { data: savedWorkout, error: saveError } = await supabase
          .from("workouts")
          .insert({
            user_id: user?.id,
            title: workoutData.title,
            description: workoutData.description,
            exercises: workoutData.exercises,
            duration_minutes: workoutData.duration_minutes,
            difficulty: workoutData.difficulty,
            scheduled_for: today,
            time_slot: slot,
            is_completed: false
          })
          .select()
          .single();

        if (saveError) throw saveError;

        if (savedWorkout) {
          const newWorkout: Workout = {
            id: savedWorkout.id,
            title: savedWorkout.title,
            description: savedWorkout.description || "",
            exercises: savedWorkout.exercises as unknown as Workout["exercises"],
            duration_minutes: savedWorkout.duration_minutes || 30,
            time_slot: slot,
            is_completed: false,
          };
          setWorkouts((prev) => [...prev.filter((w) => w.time_slot !== slot), newWorkout]);
          if (isRestDay) setGeneratedOnRestDay(true);
          toast.success("Workout generated!");
        }
      }
    } catch (e) {
      console.error("Failed to generate workout:", e);
      toast.error(`Error: ${e instanceof Error ? e.message : "Online generation failed"}`);
    } finally {
      setGenerating(false);
    }
  };

  const currentWorkout = workouts.find((w) => w.time_slot === currentSlot);
  const completedSlots = workouts.filter((w) => w.is_completed).map((w) => w.time_slot);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="min-h-screen bg-background pb-24 px-4 pt-8">
      <PageAmbient variant="warm" />
      {showTutorial && <Tutorial onComplete={handleTutorialComplete} />}

      {/* Smart Generation Dialog */}
      <WorkoutGenerationDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onGenerate={handleGenerateWithPreferences}
        timeSlot={selectedSlotForGeneration || "morning"}
      />

      <div className="max-w-md mx-auto space-y-6">
        {/* Header with Avatar */}
        <div className="flex items-center gap-3 animate-fade-in">
          <div
            onClick={() => navigate("/profile")}
            className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center text-sm font-bold text-primary overflow-hidden cursor-pointer hover:ring-2 hover:ring-primary/40 active:scale-95 transition-all duration-150"
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
            ) : displayName ? (
              getInitials(displayName)
            ) : (
              <User className="w-5 h-5" />
            )}
          </div>
          <div className="flex-1">
            <h1 className="text-lg font-bold">{getGreeting()}, {displayName || "Hunter"}</h1>
            <p className="text-sm text-muted-foreground">Your quest log is ready.</p>
          </div>
        </div>

        {/* XP Progress with Level Badge */}
        {progression && (
          <GlassCard className="animate-slide-up mystical-glow mystical-glow-primary" style={{ animationDelay: "50ms" }}>
            <XPBar
              currentXp={progression.totalXp}
              xpToNext={progression.xpToNextLevel}
              progress={progression.xpProgress}
              xpInCurrentLevel={progression.xpInCurrentLevel}
              level={progression.currentLevel}
            />
          </GlassCard>
        )}

        {/* Streak Card */}
        <GlassCard className="flex items-center gap-4 animate-slide-up mystical-glow mystical-glow-primary" style={{ animationDelay: "100ms" }}>
          <ProgressRing progress={Math.min(streak * 14.28, 100)} size={80}>
            <div className="text-center relative z-10">
              <Fire className="w-5 h-5 text-primary mx-auto animate-pulse" />
              <span className="text-lg font-bold">{streak}</span>
            </div>
          </ProgressRing>
          <div className="flex-1">
            <p className="font-bold">Quest Streak</p>
            <p className="text-sm text-muted-foreground">
              {streak > 0 ? "You're building consistency!" : "Complete a quest to start!"}
            </p>
            {streak > 0 && !isRestDay && !currentWorkout?.is_completed && (
              <p className="flex items-center gap-1 text-xs text-destructive mt-1">
                <Warning className="w-3 h-3 flex-shrink-0" />
                Penalty zone — clear today's quest to keep your streak
              </p>
            )}
            <p
              className="flex items-center gap-1 text-xs text-sky-400 mt-1"
              title="A streak freeze automatically covers one missed day. You earn one every 7-day streak (max 2)."
            >
              <Snowflake className="w-3 h-3 flex-shrink-0" weight={freezes > 0 ? "fill" : "regular"} />
              {freezes > 0
                ? `${freezes} streak freeze${freezes > 1 ? "s" : ""} banked`
                : "Earn a streak freeze every 7 days"}
            </p>
          </div>
          <div className="flex flex-col gap-2 relative z-10">
            <button
              onClick={() => navigate("/calendar")}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-muted/50 hover:bg-muted active:scale-95 transition-all"
            >
              <Calendar className="w-4 h-4 text-muted-foreground" />
            </button>
            <button
              onClick={() => navigate("/history")}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-muted/50 hover:bg-muted active:scale-95 transition-all"
            >
              <ClockCounterClockwise className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>
        </GlassCard>

        {/* Monday System Report prompt (hides itself once opened) */}
        <ReportCard />

        {/* Race last week's you, and optionally a friend */}
        <RivalCard />

        {/* Weekly Goals */}
        <div className="animate-slide-up" style={{ animationDelay: "125ms" }}>
          <WeeklyGoals />
        </div>

        {/* Time Slot Indicator */}
        {!isRestDay && (
          <div className="animate-slide-up" style={{ animationDelay: "150ms" }}>
            <TimeSlotIndicator
              currentSlot={currentSlot}
              completedSlots={completedSlots}
              onSlotClick={(slot) => setCurrentSlot(slot)}
            />
          </div>
        )}

        {/* Today's Workout */}
        <div className="animate-slide-up" style={{ animationDelay: "200ms" }}>
          <h2 className="text-lg font-medium mb-3">
            {isRestDay ? "Quest Cooldown" : timeSlotLabels[currentSlot]}
          </h2>

          {isRestDay && !generatedOnRestDay && !currentWorkout ? (
            <GlassCard className="text-center py-8">
              <Bed className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Time to Recover</h3>
              <p className="text-sm text-muted-foreground mb-4 max-w-xs mx-auto">
                Rest days are crucial for muscle recovery and growth. Stay hydrated and get good sleep!
              </p>
              <GlowButton variant="secondary" onClick={() => openGenerationDialog(currentSlot)}>
                Accept Light Quest Anyway
              </GlowButton>
            </GlassCard>
          ) : isRestDay && generating ? (
            <GlassCard className="h-40 flex items-center justify-center" glow>
              <AILoadingIndicator text="Creating light workout..." />
            </GlassCard>
          ) : isRestDay && currentWorkout ? (
            <WorkoutCard
              workout={currentWorkout}
              badge={<span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full">Cooldown Bonus</span>}
            />
          ) : loading ? (
            <GlassCard className="h-40 flex items-center justify-center">
              <AILoadingIndicator text="Loading..." />
            </GlassCard>
          ) : generating ? (
            <GlassCard className="h-40 flex items-center justify-center" glow>
              <AILoadingIndicator text="Creating your workout..." />
            </GlassCard>
          ) : currentWorkout ? (
            <WorkoutCard workout={currentWorkout} />
          ) : (
            <GlassCard className="text-center py-8">
              <Barbell className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground mb-4">No {currentSlot} quest logged yet</p>
              <div className="flex gap-3 justify-center">
                <GlowButton onClick={() => openGenerationDialog(currentSlot)}>Accept Quest</GlowButton>
                <GlowButton variant="secondary" onClick={() => navigate("/workout-builder")}>
                  <Plus className="w-4 h-4 mr-1" /> Build Custom
                </GlowButton>
              </div>
            </GlassCard>
          )}
        </div>
      </div>
      <BottomNav />
    </div>
  );
};

export default Home;
