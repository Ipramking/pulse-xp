import { Plus, Minus, Barbell, Coffee } from "@phosphor-icons/react";
import { GlowButton } from "./GlowButton";
import { cn } from "@/lib/utils";

interface WorkoutTimerProps {
  time: number;
  maxTime: number;
  label: string;
  onAddTime: () => void;
  onSubtractTime?: () => void;
  onSkip: () => void;
  onComplete: () => void;
  isRest?: boolean;
}

export const WorkoutTimer = ({
  time,
  maxTime,
  label,
  onAddTime,
  onSubtractTime,
  onSkip,
  onComplete,
  isRest = false,
}: WorkoutTimerProps) => {
  const safeMaxTime = maxTime > 0 ? maxTime : 1; // Prevent division by zero
  const safeTime = isNaN(time) ? 0 : time;
  const progress = Math.min(100, Math.max(0, (safeTime / safeMaxTime) * 100)); // Clamp between 0-100
  const circumference = 2 * Math.PI * 80;
  const strokeDashoffset = isNaN(progress) ? circumference : circumference - (progress / 100) * circumference;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0 ? `${mins}:${secs.toString().padStart(2, "0")}` : `${secs}s`;
  };

  return (
    <div className={`flex flex-col items-center animate-scale-in w-full ${isRest ? 'rest-mode' : ''}`}>
      {/* Mode indicator with distinct styling */}
      <div className={`mb-6 px-6 py-2 rounded-full font-semibold text-sm uppercase tracking-wider ${isRest
        ? 'bg-accent/20 text-accent border border-accent/30'
        : 'bg-primary/20 text-primary border border-primary/30'
        }`}>
        {isRest ? '☕ Rest Time' : '💪 Workout'}
      </div>

      <p className="text-muted-foreground mb-4 text-center">{label}</p>

      {/* Circular Timer with distinct backgrounds */}
      <div className={cn(
        "relative w-[280px] h-[280px] mb-8 flex items-center justify-center rounded-full transition-all duration-500",
        isRest
          ? 'bg-secondary/5 shadow-[0_0_40px_hsl(var(--secondary)/0.15)]'
          : 'bg-primary/5 shadow-[0_0_40px_hsl(var(--primary)/0.15)]'
      )}>
        {/* Animated pulse ring for rest mode */}
        {isRest && (
          <div className="absolute inset-0 rounded-full animate-pulse bg-secondary/10" />
        )}

        <svg viewBox="0 0 200 200" className="w-full h-full transform -rotate-90">
          {/* Background circle */}
          <circle
            cx="100"
            cy="100"
            r="85"
            stroke="currentColor"
            strokeWidth="8"
            fill="none"
            className="text-muted/10"
          />
          {/* Progress circle */}
          <circle
            cx="100"
            cy="100"
            r="85"
            stroke="currentColor"
            strokeWidth="8"
            fill="none"
            strokeLinecap="round"
            className={isRest ? "text-secondary" : "text-primary"}
            style={{
              strokeDasharray: 2 * Math.PI * 85,
              strokeDashoffset: (2 * Math.PI * 85) - (progress / 100) * (2 * Math.PI * 85),
              transition: "stroke-dashoffset 1s linear",
            }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center z-10">
          {/* Icon inside timer */}
          <div className={cn(
            "mb-3 p-4 rounded-2xl transition-all duration-300",
            isRest
              ? 'bg-secondary/20 shadow-[0_0_20px_hsl(var(--secondary)/0.2)]'
              : 'bg-primary/20 shadow-[0_0_20px_hsl(var(--primary)/0.2)]'
          )}>
            {isRest ? (
              <Coffee className="w-8 h-8 text-secondary animate-pulse" />
            ) : (
              <Barbell className="w-8 h-8 text-primary" />
            )}
          </div>

          <span className={cn(
            "text-6xl font-black tracking-tighter",
            isRest ? 'text-secondary font-mono' : 'text-foreground'
          )}>
            {formatTime(time)}
          </span>
          <span className={cn(
            "text-xs font-bold uppercase tracking-[0.2em] mt-2",
            isRest ? 'text-secondary/70' : 'text-primary/70'
          )}>
            {isRest ? 'recover' : 'remaining'}
          </span>
        </div>
      </div>

      {/* Time Adjustment Buttons */}
      <div className="flex items-center gap-2 mb-6">
        {onSubtractTime && (
          <>
            <button
              onClick={() => { onSubtractTime(); onSubtractTime(); }}
              className="flex items-center gap-1 px-3 py-2 rounded-full bg-muted/50 hover:bg-muted transition-colors text-sm"
              disabled={time <= 10}
            >
              <Minus className="w-3 h-3" />
              10s
            </button>
            <button
              onClick={onSubtractTime}
              className="flex items-center gap-1 px-3 py-2 rounded-full bg-muted/50 hover:bg-muted transition-colors text-sm"
              disabled={time <= 5}
            >
              <Minus className="w-3 h-3" />
              5s
            </button>
          </>
        )}
        <button
          onClick={onAddTime}
          className="flex items-center gap-1 px-3 py-2 rounded-full bg-muted/50 hover:bg-muted transition-colors text-sm"
        >
          <Plus className="w-3 h-3" />
          5s
        </button>
        <button
          onClick={() => { onAddTime(); onAddTime(); }}
          className="flex items-center gap-1 px-3 py-2 rounded-full bg-muted/50 hover:bg-muted transition-colors text-sm"
        >
          <Plus className="w-3 h-3" />
          10s
        </button>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-3 w-full max-w-xs">
        <GlowButton variant="secondary" className="flex-1" onClick={onSkip}>
          Skip
        </GlowButton>
        <GlowButton
          className={`flex-1 ${isRest ? 'bg-accent hover:bg-accent/90' : ''}`}
          onClick={onComplete}
        >
          {isRest ? "Start Next" : "Complete"}
        </GlowButton>
      </div>
    </div>
  );
};
