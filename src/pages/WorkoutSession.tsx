import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlowButton } from "@/components/pulse/GlowButton";
import { ExerciseInfo } from "@/components/pulse/ExerciseInfo";
import { WorkoutTimer } from "@/components/pulse/WorkoutTimer";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useAchievements } from "@/hooks/useAchievements";
import { useAudioCoaching } from "@/hooks/useAudioCoaching";
import { calculateWorkoutXp } from "@/hooks/useProgression";
import { ArrowLeft, Play, CheckCircle } from "@phosphor-icons/react";
import { TimeSlot } from "@/components/pulse/TimeSlotIndicator";
import { scheduleTimerNotification, cancelTimerNotification } from "@/services/nativeApp";

interface Exercise {
  name: string;
  sets: number;
  reps: number | string;
  rest: number;
  estimated_duration?: number;
  description?: string;
  instructions?: string;
  benefits?: string;
}

type WorkoutState = "preview" | "active" | "rest";

// ─── Workout session persistence helpers ──────────────────────────────────────
const getSessionKey = (workoutId: string) => `pulse_session_${workoutId}`;

interface SavedSession {
  currentIndex: number;
  currentSet: number;
  completedSets: string[];
  savedAt: number;
}

function saveSession(workoutId: string, data: SavedSession) {
  try { localStorage.setItem(getSessionKey(workoutId), JSON.stringify(data)); } catch { /* storage full */ }
}

function loadSession(workoutId: string): SavedSession | null {
  try {
    const raw = localStorage.getItem(getSessionKey(workoutId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSession;
    // Discard sessions older than 24 h (stale data)
    if (Date.now() - parsed.savedAt > 86_400_000) {
      localStorage.removeItem(getSessionKey(workoutId));
      return null;
    }
    return parsed;
  } catch { return null; }
}

function clearSession(workoutId: string) {
  try {
    localStorage.removeItem(getSessionKey(workoutId));
    localStorage.removeItem(`pulse_start_${workoutId}`);
  } catch { /* ok */ }
}

// ─── Persist workout start time so duration is accurate even after backgrounding
function getOrCreateStartTime(workoutId: string): number {
  const key = `pulse_start_${workoutId}`;
  const stored = localStorage.getItem(key);
  if (stored) return parseInt(stored, 10);
  const now = Date.now();
  try { localStorage.setItem(key, String(now)); } catch { /* ok */ }
  return now;
}

// ─── Component ────────────────────────────────────────────────────────────────
const WorkoutSession = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { checkAndUnlockAchievements } = useAchievements();
  const audioCoaching = useAudioCoaching();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentSet, setCurrentSet] = useState(1);
  const [workoutState, setWorkoutState] = useState<WorkoutState>("preview");
  const [timer, setTimer] = useState(0);
  const [maxTimer, setMaxTimer] = useState(0);
  const [workoutTitle, setWorkoutTitle] = useState("");
  const [workoutDifficulty, setWorkoutDifficulty] = useState("beginner");
  const [workoutTimeSlot, setWorkoutTimeSlot] = useState<TimeSlot>("morning");
  // startTime is persisted in localStorage so backgrounding the app never resets the clock
  const [startTime] = useState(() => id ? getOrCreateStartTime(id) : Date.now());
  const [completedSets, setCompletedSets] = useState<Set<string>>(new Set());
  const [isCompleting, setIsCompleting] = useState(false);
  // Tracks whether session state was restored from localStorage
  const sessionRestoredRef = useRef(false);
  const completingRef = useRef(false);
  const lastAnnouncedCountdown = useRef<number | null>(null);
  // A local notification scheduled to fire when the rest timer ends, so the
  // user still gets pinged if they background the app mid-rest (e.g. to
  // check their phone) instead of only relying on the in-app countdown.
  const restNotificationId = useRef<number | null>(null);

  useEffect(() => {
    if (id) fetchWorkout();
  }, [id]);

  // ── Restore saved session after exercises are loaded ─────────────────────
  useEffect(() => {
    if (!id || exercises.length === 0 || sessionRestoredRef.current) return;
    sessionRestoredRef.current = true;

    const saved = loadSession(id);
    if (!saved) return;

    // Make sure saved index is still valid for this workout
    if (saved.currentIndex < exercises.length) {
      setCurrentIndex(saved.currentIndex);
      setCurrentSet(saved.currentSet);
      setCompletedSets(new Set(saved.completedSets));
      // Always restore to preview — never auto-start a timer on return
      setWorkoutState("preview");
    }
  }, [id, exercises]);

  // ── Persist session whenever progress changes ─────────────────────────────
  useEffect(() => {
    if (!id || exercises.length === 0) return;
    saveSession(id, {
      currentIndex,
      currentSet,
      completedSets: Array.from(completedSets),
      savedAt: Date.now(),
    });
  }, [id, currentIndex, currentSet, completedSets, exercises.length]);

  // Timer countdown effect with audio coaching
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if ((workoutState === "active" || workoutState === "rest") && timer > 0) {
      interval = setInterval(() => setTimer((t) => t - 1), 1000);

      // Audio countdown for last 5 seconds
      if (timer <= 5 && timer > 0 && lastAnnouncedCountdown.current !== timer) {
        lastAnnouncedCountdown.current = timer;
        audioCoaching.announceCountdown(timer);
      } else if (timer === 10 && lastAnnouncedCountdown.current !== 10) {
        lastAnnouncedCountdown.current = 10;
        audioCoaching.announceCountdown(10);
      }
    } else if (timer === 0 && workoutState === "active") {
      audioCoaching.announceSetComplete();
      handleSetComplete();
    } else if (timer === 0 && workoutState === "rest") {
      handleRestComplete();
    }
    return () => clearInterval(interval);
  }, [workoutState, timer]);

  const fetchWorkout = async () => {
    const { data } = await supabase
      .from("workouts")
      .select("*")
      .eq("id", id)
      .single();
    if (data) {
      // Check if already completed
      if (data.is_completed) {
        navigate("/home");
        return;
      }
      setWorkoutTitle(data.title);
      setWorkoutDifficulty(data.difficulty || "beginner");
      setWorkoutTimeSlot((data.time_slot as TimeSlot) || "morning");
      setExercises(Array.isArray(data.exercises) ? (data.exercises as unknown as Exercise[]) : []);
    }
  };

  const exercise = exercises[currentIndex];

  // Fetch user settings (rest time)
  const [userRestTime, setUserRestTime] = useState(30);

  useEffect(() => {
    const fetchSettings = async () => {
      if (!user) return;
      const { data } = await supabase.from("profiles").select("default_rest_time").eq("user_id", user.id).single();
      if (data?.default_rest_time) setUserRestTime(data.default_rest_time);
    };
    fetchSettings();
  }, [user]);

  const handleStartSet = useCallback(() => {
    if (!exercise) return;

    // Parse duration logic
    let duration = 30; // Safe default

    if (exercise.estimated_duration) {
      duration = exercise.estimated_duration;
    } else {
      const repsVal = exercise.reps;
      if (typeof repsVal === 'string' && repsVal.includes('s')) {
        // Handle "45s" or "45s hold"
        const parsed = parseInt(repsVal);
        if (!isNaN(parsed)) duration = parsed;
      } else if (typeof repsVal === 'number') {
        duration = repsVal * 3; // Approx 3s per rep
      }
    }

    // Ensure minimum reasonable time
    duration = Math.max(duration, 10);

    setTimer(duration);
    setMaxTimer(duration);
    setWorkoutState("active");
    lastAnnouncedCountdown.current = null;
    audioCoaching.announceSetStart(currentSet, exercise.sets);
  }, [exercise, currentSet, audioCoaching]);

  const handleAddTime = useCallback(() => {
    setTimer((t) => t + 5);
    setMaxTimer((m) => m + 5);
  }, []);

  const handleSubtractTime = useCallback(() => {
    setTimer((t) => Math.max(0, t - 5));
    setMaxTimer((m) => Math.max(5, m - 5));
  }, []);

  const handleSetComplete = useCallback(() => {
    if (!exercise) return;
    const setKey = `${currentIndex}-${currentSet}`;
    setCompletedSets((prev) => new Set(prev).add(setKey));

    // Use exercise rest OR user preference (defaulting to 60s if both missing)
    const restDuration = exercise.rest > 0 ? exercise.rest : (userRestTime || 60);

    if (currentSet < exercise.sets) {
      setTimer(restDuration);
      setMaxTimer(restDuration);
      setWorkoutState("rest");
      lastAnnouncedCountdown.current = null;
      audioCoaching.announceRest(restDuration);
      scheduleTimerNotification("Rest's over 💪", "Back to it — next set is ready.", restDuration)
        .then((id) => { restNotificationId.current = id; });
    } else {
      if (currentIndex < exercises.length - 1) {
        setTimer(restDuration);
        setMaxTimer(restDuration);
        setWorkoutState("rest");
        lastAnnouncedCountdown.current = null;
        audioCoaching.announceRest(restDuration);
        scheduleTimerNotification("Rest's over 💪", "Time for your next exercise.", restDuration)
          .then((id) => { restNotificationId.current = id; });
      } else {
        completeWorkout();
      }
    }
  }, [exercise, currentSet, currentIndex, exercises.length, audioCoaching, userRestTime]);

  const handleRestComplete = useCallback(() => {
    if (!exercise) return;
    cancelTimerNotification(restNotificationId.current);
    restNotificationId.current = null;

    if (currentSet < exercise.sets) {
      setCurrentSet((s) => s + 1);
      setWorkoutState("preview");
    } else {
      const nextExercise = exercises[currentIndex + 1];
      if (nextExercise) {
        audioCoaching.announceExercise(nextExercise.name, nextExercise.sets, nextExercise.reps);
      }
      setCurrentIndex((i) => i + 1);
      setCurrentSet(1);
      setWorkoutState("preview");
    }
  }, [exercise, currentSet, exercises, currentIndex, audioCoaching]);

  const handleSkip = useCallback(() => {
    setTimer(0);
  }, []);

  const completeWorkout = async () => {
    // Prevent duplicate calls using both state and ref - check ref FIRST (synchronous)
    if (completingRef.current) return;
    completingRef.current = true;

    // Also set state for UI feedback
    if (isCompleting) return;
    setIsCompleting(true);

    try {
      // Double-check database to prevent duplicates
      const { data: existingWorkout } = await supabase
        .from("workouts")
        .select("is_completed")
        .eq("id", id)
        .single();

      if (existingWorkout?.is_completed) {
        navigate("/home");
        return;
      }

      const duration = Math.floor((Date.now() - startTime) / 1000);

      // Get current streak for XP calculation
      const { data: streakData } = await supabase
        .from("user_streaks")
        .select("current_streak")
        .eq("user_id", user?.id)
        .single();

      const streak = streakData?.current_streak || 0;

      // Calculate XP
      const xpResult = calculateWorkoutXp(
        workoutDifficulty,
        streak,
        exercises.length,
        exercises.length,
        workoutTimeSlot
      );

      // Award XP using database function
      const { data: xpData } = await supabase.rpc("award_xp", {
        p_user_id: user?.id,
        p_xp_amount: xpResult.totalXp,
      });

      const leveledUp = xpData?.[0]?.leveled_up || false;
      const newLevel = xpData?.[0]?.new_level || 1;

      // Update challenge progress
      try {
        const today = new Date().toISOString();
        const { data: activeChallenges } = await supabase
          .from("challenge_participants")
          .select("*, challenges(*)")
          .eq("user_id", user?.id)
          .is("completed_at", null);

        if (activeChallenges) {
          for (const participation of activeChallenges) {
            const challenge = participation.challenges;
            if (!challenge) continue;

            let increment = 0;
            if (challenge.challenge_type === "workouts") increment = 1;
            else if (challenge.challenge_type === "xp") increment = xpResult.totalXp;
            else if (challenge.challenge_type === "duration") increment = Math.floor(duration / 60);

            if (increment > 0) {
              const newProgress = (participation.current_progress || 0) + increment;
              const isCompleted = newProgress >= challenge.target_value;

              await supabase
                .from("challenge_participants")
                .update({
                  current_progress: newProgress,
                  completed_at: isCompleted ? today : null
                })
                .eq("id", participation.id);

              if (isCompleted) {
                toast.success(`Challenge Completed: ${challenge.title}!`);
              }
            }
          }
        }
      } catch {
        // challenge progress update is non-critical
      }

      // Clear saved session — workout is done
      if (id) clearSession(id);

      // Mark workout as completed FIRST to prevent race conditions
      await supabase
        .from("workouts")
        .update({ is_completed: true })
        .eq("id", id);

      // Save workout history with XP - unique constraint will prevent duplicates
      const { error: historyError } = await supabase.from("workout_history").insert({
        user_id: user?.id,
        workout_id: id,
        duration_seconds: duration,
        exercises_completed: exercises.length,
        total_exercises: exercises.length,
        xp_earned: xpResult.totalXp,
        time_slot: workoutTimeSlot,
      });

      // If duplicate error (23505), just continue - workout already logged
      if (historyError && !historyError.message.includes("duplicate")) {
        toast.error("Failed to save workout stats");
      }

      // Update streak
      const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time
      const { data: existingStreak } = await supabase
        .from("user_streaks")
        .select("*")
        .eq("user_id", user?.id)
        .single();

      let newStreak = 1;
      let wasPenalized = false;
      let previousStreak = 0;

      if (existingStreak) {
        const lastDateLine = existingStreak.last_workout_date; // YYYY-MM-DD

        // Calculate yesterday correctly in local time
        const d = new Date();
        d.setDate(d.getDate() - 1);
        const yesterday = d.toLocaleDateString("en-CA");

        if (lastDateLine === today) {
          // Already worked out today: keep current streak
          newStreak = existingStreak.current_streak;
        } else if (lastDateLine === yesterday) {
          // Worked out yesterday: increment
          newStreak = existingStreak.current_streak + 1;
        } else {
          // Missed a day (or new user): reset to 1 - a real streak, broken
          if (existingStreak.current_streak > 1) {
            wasPenalized = true;
            previousStreak = existingStreak.current_streak;
          }
          newStreak = 1;
        }

        if (lastDateLine !== today) {
          await supabase
            .from("user_streaks")
            .update({
              current_streak: newStreak,
              longest_streak: Math.max(newStreak, existingStreak.longest_streak || 0),
              last_workout_date: today,
            })
            .eq("user_id", user?.id);
        }
      } else {
        // First ever workout
        await supabase.from("user_streaks").insert({
          user_id: user?.id,
          current_streak: 1,
          longest_streak: 1,
          last_workout_date: today
        });
      }

      // Update streak-type challenge progress. Separate from the
      // workouts/xp/duration pass above because it needs newStreak, which
      // isn't known until the streak update just above runs - streak
      // challenges were previously never incremented at all (dead type).
      try {
        const { data: streakChallenges } = await supabase
          .from("challenge_participants")
          .select("*, challenges(*)")
          .eq("user_id", user?.id)
          .is("completed_at", null);

        if (streakChallenges) {
          for (const participation of streakChallenges) {
            const challenge = participation.challenges;
            if (!challenge || challenge.challenge_type !== "streak") continue;

            const isStreakCompleted = newStreak >= challenge.target_value;
            await supabase
              .from("challenge_participants")
              .update({
                current_progress: newStreak,
                completed_at: isStreakCompleted ? new Date().toISOString() : null,
              })
              .eq("id", participation.id);

            if (isStreakCompleted) {
              toast.success(`Challenge Completed: ${challenge.title}!`);
            }
          }
        }
      } catch {
        // non-critical
      }

      // Fetch stats for achievement checking
      const { count: totalWorkouts } = await supabase
        .from("workout_history")
        .select("id", { count: "exact" })
        .eq("user_id", user?.id);

      const { count: morningWorkouts } = await supabase
        .from("workout_history")
        .select("id", { count: "exact" })
        .eq("user_id", user?.id)
        .eq("time_slot", "morning");

      const { count: nightWorkouts } = await supabase
        .from("workout_history")
        .select("id", { count: "exact" })
        .eq("user_id", user?.id)
        .eq("time_slot", "night");

      // Check for new achievements
      const newAchievements = await checkAndUnlockAchievements({
        totalWorkouts: totalWorkouts || 0,
        currentStreak: newStreak,
        currentLevel: newLevel,
        morningWorkouts: morningWorkouts || 0,
        nightWorkouts: nightWorkouts || 0,
      });

      // Check SS-rank eligibility (S-rank level + sustained effort) - the
      // RPC re-verifies everything server-side and only ever affects the
      // caller's own row, so it's safe to call on every completion.
      try {
        const { data: ssResult } = await supabase.rpc("check_ss_eligibility");
        if (ssResult?.awarded) {
          toast.success("SS-Rank Awakened! You've surpassed S-Rank.");
        }
      } catch {
        // non-critical
      }

      // Announce workout complete
      audioCoaching.announceComplete(xpResult.totalXp);

      navigate("/completion", {
        state: {
          exercises: exercises.length,
          duration,
          xpEarned: xpResult.totalXp,
          xpBreakdown: xpResult.breakdown,
          leveledUp,
          newLevel,
          newAchievements,
          workoutTitle,
          wasPenalized,
          previousStreak,
        },
      });
    } catch {
      toast.error("Something went wrong. Please try again.");
      completingRef.current = false;
      setIsCompleting(false);
    }
  };

  if (!exercise) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  const completedSetsForExercise = Array.from({ length: exercise.sets }, (_, i) => {
    const setKey = `${currentIndex}-${i + 1}`;
    return completedSets.has(setKey);
  });

  return (
    <div className="min-h-screen bg-background px-4 py-8 flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 mb-8">
        <button onClick={() => navigate("/home")} className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-muted active:scale-95 transition-all duration-150">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold truncate">{workoutTitle}</p>
          <p className="text-xs text-muted-foreground">
            Quest Step {currentIndex + 1} of {exercises.length}
          </p>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col items-center justify-center max-w-md mx-auto w-full">
        {workoutState === "preview" && (
          <div className="w-full space-y-4 animate-fade-in">
            <GlassCard className="text-center" glow>
              <h2 className="text-2xl font-bold mb-2">{exercise.name}</h2>
              <p className="text-4xl font-bold text-primary my-4">
                {typeof exercise.reps === "string" && exercise.reps.includes("s")
                  ? exercise.reps
                  : `${exercise.reps} reps`}
              </p>
              <p className="text-muted-foreground mb-4">
                Set {currentSet} of {exercise.sets}
              </p>

              {/* Set Progress Indicators */}
              <div className="flex justify-center gap-2 mb-4">
                {completedSetsForExercise.map((completed, i) => (
                  <div
                    key={i}
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${completed
                      ? "bg-primary text-primary-foreground"
                      : i + 1 === currentSet
                        ? "bg-primary/20 text-primary border-2 border-primary"
                        : "bg-muted text-muted-foreground"
                      }`}
                  >
                    {completed ? <CheckCircle className="w-4 h-4" /> : i + 1}
                  </div>
                ))}
              </div>
            </GlassCard>

            <ExerciseInfo
              name={exercise.name}
              description={exercise.description}
              instructions={exercise.instructions}
              benefits={exercise.benefits}
            />

            <GlowButton size="xl" className="w-full" onClick={handleStartSet}>
              <Play className="w-5 h-5 mr-2" /> Start Set
            </GlowButton>
          </div>
        )}

        {workoutState === "active" && (
          <WorkoutTimer
            time={timer}
            maxTime={maxTimer}
            label={`${exercise.name} - Set ${currentSet}`}
            onAddTime={handleAddTime}
            onSubtractTime={handleSubtractTime}
            onSkip={handleSkip}
            onComplete={handleSetComplete}
          />
        )}

        {workoutState === "rest" && (
          <WorkoutTimer
            time={timer}
            maxTime={maxTimer}
            label="Rest Time"
            onAddTime={handleAddTime}
            onSubtractTime={handleSubtractTime}
            onSkip={handleSkip}
            onComplete={handleRestComplete}
            isRest
          />
        )}
      </div>

      {/* Progress */}
      <div className="flex gap-1 justify-center mt-8">
        {exercises.map((_, i) => (
          <div
            key={i}
            className={`h-1 w-8 rounded-full transition-colors ${i < currentIndex ? "bg-primary" : i === currentIndex ? "bg-primary/50" : "bg-muted"
              }`}
          />
        ))}
      </div>
    </div>
  );
};

export default WorkoutSession;
