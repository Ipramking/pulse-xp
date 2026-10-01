import { cn } from "@/lib/utils";
import { Sun, SunHorizon, Moon, Check } from "@phosphor-icons/react";

export type TimeSlot = "morning" | "afternoon" | "night";

interface TimeSlotIndicatorProps {
  currentSlot: TimeSlot;
  completedSlots: TimeSlot[];
  className?: string;
  onSlotClick?: (slot: TimeSlot) => void;
}

const slotConfig: Record<TimeSlot, { icon: typeof Sun; label: string; time: string }> = {
  morning: { icon: Sun, label: "Morning", time: "5AM - 12PM" },
  afternoon: { icon: SunHorizon, label: "Afternoon", time: "12PM - 6PM" },
  night: { icon: Moon, label: "Night", time: "6PM - 12AM" },
};

// eslint-disable-next-line react-refresh/only-export-components -- exports a helper next to the component; only affects dev hot-reload
export const getCurrentTimeSlot = (): TimeSlot => {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "afternoon";
  return "night";
};

export const TimeSlotIndicator = ({
  currentSlot,
  completedSlots,
  className,
  onSlotClick,
}: TimeSlotIndicatorProps) => {
  const slots: TimeSlot[] = ["morning", "afternoon", "night"];

  return (
    <div className={cn("flex items-center gap-2", className)}>
      {slots.map((slot) => {
        const config = slotConfig[slot];
        const Icon = config.icon;
        const isCompleted = completedSlots.includes(slot);
        const isCurrent = slot === currentSlot;

        return (
          <button
            key={slot}
            onClick={() => onSlotClick?.(slot)}
            disabled={!onSlotClick}
            className={cn(
              "flex items-center gap-2 px-3 py-2 rounded-xl transition-all",
              isCurrent && !isCompleted && "bg-primary/20 border border-primary/30",
              isCompleted && "bg-success/20 border border-success/30",
              !isCurrent && !isCompleted && "bg-muted/50 opacity-50",
              onSlotClick && "hover:opacity-100 cursor-pointer"
            )}
          >
            {isCompleted ? (
              <Check className="w-4 h-4 text-success" />
            ) : (
              <Icon className={cn("w-4 h-4", isCurrent ? "text-primary" : "text-muted-foreground")} />
            )}
            <span className={cn("text-xs font-medium", isCurrent ? "text-foreground" : "text-muted-foreground")}>
              {config.label}
            </span>
          </button>
        );
      })}
    </div>
  );
};
