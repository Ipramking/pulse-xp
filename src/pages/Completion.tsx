import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { GlowButton } from "@/components/pulse/GlowButton";
import { AchievementBadge } from "@/components/pulse/AchievementBadge";
import { GlassCard } from "@/components/pulse/GlassCard";
import { ShareWorkoutModal } from "@/components/pulse/ShareWorkoutModal";
import { SystemWindow } from "@/components/pulse/SystemWindow";
import { Achievement } from "@/hooks/useAchievements";
import { getHunterRank } from "@/lib/rank";
import { ShareNetwork, House, Barbell, Clock, Lightning, TrendUp, Trophy, Snowflake } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

interface CompletionState {
  exercises: number;
  duration: number;
  xpEarned: number;
  xpBreakdown: string[];
  leveledUp: boolean;
  newLevel: number;
  newAchievements?: Achievement[];
  workoutTitle?: string;
  wasPenalized?: boolean;
  previousStreak?: number;
  freezeUsed?: boolean;
  freezeEarned?: boolean;
  freezesLeft?: number;
  newStreak?: number;
}

const formatDuration = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
};

const Completion = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [showXP, setShowXP] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showLevelUpWindow, setShowLevelUpWindow] = useState(false);
  const [showPenaltyWindow, setShowPenaltyWindow] = useState(false);

  const state = (location.state as CompletionState) || {
    exercises: 0, duration: 0, xpEarned: 0, xpBreakdown: [],
    leveledUp: false, newLevel: 1, newAchievements: [], workoutTitle: "Workout",
    wasPenalized: false, previousStreak: 0,
  };

  useEffect(() => {
    const t1 = setTimeout(() => setVisible(true), 100);
    const t2 = setTimeout(() => setShowStats(true), 500);
    const t3 = setTimeout(() => setShowXP(true), 900);
    const t4 = setTimeout(() => setShowAchievements(true), 1300);
    const timers = [t1, t2, t3, t4];
    // Penalty (bad news) surfaces first, then level-up (good news) once dismissed.
    if (state.wasPenalized) {
      timers.push(setTimeout(() => setShowPenaltyWindow(true), 1600));
    } else if (state.leveledUp) {
      timers.push(setTimeout(() => setShowLevelUpWindow(true), 1600));
    }
    return () => timers.forEach(clearTimeout);
  }, [state.leveledUp, state.wasPenalized]);

  const dismissPenaltyWindow = () => {
    setShowPenaltyWindow(false);
    if (state.leveledUp) {
      setTimeout(() => setShowLevelUpWindow(true), 300);
    }
  };

  const rank = getHunterRank(state.newLevel);

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4 py-10 overflow-hidden">
      {/* Ambient glow */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full blur-[140px]"
          style={{
            background: "radial-gradient(circle, hsl(var(--primary) / 0.12) 0%, transparent 70%)",
            opacity: visible ? 1 : 0,
            transition: "opacity 1.5s ease",
          }} />
        <div className="absolute bottom-0 right-1/4 w-[300px] h-[300px] rounded-full blur-[100px]"
          style={{
            background: "radial-gradient(circle, hsl(var(--secondary) / 0.08) 0%, transparent 70%)",
            opacity: showXP ? 1 : 0,
            transition: "opacity 1s ease",
          }} />
      </div>

      <div className="max-w-sm w-full space-y-6 relative z-10">

        {/* Check + Title */}
        <div className={cn("text-center transition-all duration-700", visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6")}>
          {/* Animated check ring */}
          <div className="relative w-24 h-24 mx-auto mb-6">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="44" fill="none" stroke="hsl(var(--muted))" strokeWidth="4" />
              <circle cx="50" cy="50" r="44" fill="none"
                stroke="hsl(var(--primary))"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 44}`}
                strokeDashoffset={visible ? 0 : `${2 * Math.PI * 44}`}
                style={{ transition: "stroke-dashoffset 1s ease-out 0.2s" }}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-14 h-14 rounded-full bg-primary/15 flex items-center justify-center">
                <svg className="w-7 h-7 text-primary" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                  style={{
                    strokeDasharray: 30,
                    strokeDashoffset: visible ? 0 : 30,
                    transition: "stroke-dashoffset 0.5s ease 0.8s",
                  }}>
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
            </div>
          </div>

          <h1 className="text-3xl font-bold">Quest Cleared</h1>
          <p className="text-muted-foreground mt-1 text-sm">{state.workoutTitle}</p>
        </div>

        {/* Stats row */}
        <div className={cn(
          "grid grid-cols-2 gap-3 transition-all duration-500",
          showStats ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
        )}>
          <GlassCard className="!p-4 text-center">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-2">
              <Barbell className="w-4 h-4 text-primary" />
            </div>
            <p className="text-2xl font-bold">{state.exercises}</p>
            <p className="text-xs text-muted-foreground">Exercises</p>
          </GlassCard>
          <GlassCard className="!p-4 text-center">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-2">
              <Clock className="w-4 h-4 text-primary" />
            </div>
            <p className="text-2xl font-bold">{formatDuration(state.duration)}</p>
            <p className="text-xs text-muted-foreground">Duration</p>
          </GlassCard>
        </div>

        {/* XP Card */}
        {state.xpEarned > 0 && (
          <div className={cn(
            "transition-all duration-600",
            showXP ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-4 scale-95"
          )}>
            <GlassCard glow className="text-center space-y-3">
              <div className="flex items-center justify-center gap-2">
                <Lightning className="w-5 h-5 text-amber-400" />
                <span className="text-4xl font-bold text-primary">+{state.xpEarned}</span>
                <span className="text-lg text-muted-foreground font-medium">XP</span>
              </div>

              {state.xpBreakdown.length > 0 && (
                <div className="space-y-1 pt-1 border-t border-border/50">
                  {state.xpBreakdown.map((item, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs text-muted-foreground justify-center">
                      <TrendUp className="w-3 h-3 text-primary/60 flex-shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              )}

            </GlassCard>
          </div>
        )}

        {/* Streak freeze: spent to save the streak, and/or a new one earned */}
        {(state.freezeUsed || state.freezeEarned) && (
          <div className={cn(
            "transition-all duration-500",
            showAchievements ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          )}>
            <GlassCard className="space-y-2 border-sky-400/30">
              {state.freezeUsed && (
                <p className="flex items-center gap-2 text-sm">
                  <Snowflake className="w-5 h-5 text-sky-400 flex-shrink-0" weight="fill" />
                  <span>
                    <span className="font-semibold">Streak freeze used.</span> You missed a day, but your{" "}
                    {state.newStreak}-day streak survived.
                  </span>
                </p>
              )}
              {state.freezeEarned && (
                <p className="flex items-center gap-2 text-sm">
                  <Snowflake className="w-5 h-5 text-sky-400 flex-shrink-0" />
                  <span>
                    <span className="font-semibold">Streak freeze earned!</span> {state.freezesLeft} banked. It covers
                    one missed day automatically.
                  </span>
                </p>
              )}
            </GlassCard>
          </div>
        )}

        {/* Achievements */}
        {state.newAchievements && state.newAchievements.length > 0 && (
          <div className={cn(
            "transition-all duration-500",
            showAchievements ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          )}>
            <GlassCard glow className="text-center">
              <p className="flex items-center justify-center gap-1.5 text-sm font-semibold mb-3">
                <Trophy className="w-4 h-4 text-amber-400" /> Title Earned
              </p>
              <div className="flex justify-center gap-4 flex-wrap">
                {state.newAchievements.map((a) => (
                  <AchievementBadge key={a.id} achievement={a} unlocked newlyUnlocked size="lg" />
                ))}
              </div>
            </GlassCard>
          </div>
        )}

        {/* Actions */}
        <div className={cn(
          "flex gap-3 transition-all duration-500",
          showXP ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
        )}>
          <GlowButton variant="secondary" className="flex-1" onClick={() => setShareModalOpen(true)}>
            <ShareNetwork className="w-4 h-4 mr-2" /> Share
          </GlowButton>
          <GlowButton className="flex-1" onClick={() => navigate("/home", { replace: true })}>
            <House className="w-4 h-4 mr-2" /> Home
          </GlowButton>
        </div>
      </div>

      <ShareWorkoutModal
        open={shareModalOpen}
        onOpenChange={setShareModalOpen}
        workoutData={{
          workoutTitle: state.workoutTitle || "Workout",
          exercisesCompleted: state.exercises,
          durationSeconds: state.duration,
          xpEarned: state.xpEarned,
        }}
      />

      <SystemWindow
        open={showPenaltyWindow}
        label="System"
        title="STREAK BROKEN"
        accent="destructive"
        onDismiss={dismissPenaltyWindow}
        dismissLabel="Acknowledge"
      >
        <p className="text-destructive tracking-wide">
          {state.previousStreak}-day streak reset to 1
        </p>
        <p className="text-muted-foreground text-xs">A missed quest costs your streak bonus. Clear today's quest daily to rebuild it.</p>
      </SystemWindow>

      <SystemWindow
        open={showLevelUpWindow}
        label="System"
        title={`LEVEL UP — LV${state.newLevel}`}
        onDismiss={() => setShowLevelUpWindow(false)}
      >
        <p className="text-primary tracking-wide">{rank.letter}-RANK · {rank.title}</p>
        <p className="text-muted-foreground text-xs">Your hunter rank has been recalculated.</p>
      </SystemWindow>
    </div>
  );
};

export default Completion;
