import { cn } from "@/lib/utils";
import { Check, Fire, Bed } from "@phosphor-icons/react";

interface DayData {
  date: string;
  dayName: string;
  dayNumber: number;
  isToday: boolean;
  isRestDay: boolean;
  workoutsCompleted: number;
  totalWorkouts: number;
  xpEarned: number;
}

interface WeeklyCalendarProps {
  days: DayData[];
  className?: string;
  onDayClick?: (date: string) => void;
}

export const WeeklyCalendar = ({ days, className, onDayClick }: WeeklyCalendarProps) => {
  return (
    <div className={cn("w-full", className)}>
      <div className="grid grid-cols-7 gap-2">
        {days.map((day) => (
          <button
            key={day.date}
            onClick={() => onDayClick?.(day.date)}
            disabled={!onDayClick}
            className={cn(
              "flex flex-col items-center p-2 rounded-xl transition-all",
              day.isToday && "bg-primary/20 border border-primary/30",
              !day.isToday && "bg-card/50",
              onDayClick && "hover:bg-muted cursor-pointer"
            )}
          >
            <span className="text-[10px] text-muted-foreground uppercase">{day.dayName}</span>
            <span
              className={cn(
                "text-sm font-semibold mt-1",
                day.isToday ? "text-primary" : "text-foreground"
              )}
            >
              {day.dayNumber}
            </span>
            <div className="mt-2 h-5 flex items-center justify-center">
              {day.isRestDay ? (
                <Bed className="w-4 h-4 text-muted-foreground" />
              ) : day.workoutsCompleted > 0 ? (
                day.workoutsCompleted === day.totalWorkouts ? (
                  <Check className="w-4 h-4 text-success" />
                ) : (
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div
                        key={i}
                        className={cn(
                          "w-1.5 h-1.5 rounded-full",
                          i < day.workoutsCompleted ? "bg-success" : "bg-muted"
                        )}
                      />
                    ))}
                  </div>
                )
              ) : (
                <div className="w-4 h-4 rounded-full border-2 border-muted" />
              )}
            </div>
            {day.xpEarned > 0 && (
              <span className="text-[10px] text-primary mt-1">+{day.xpEarned}</span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
};

// eslint-disable-next-line react-refresh/only-export-components -- exports a helper next to the component; only affects dev hot-reload
export const generateWeekDays = (
  preferredDays: number[] = [1, 3, 5],
  completedWorkouts: { date: string; count: number; xp: number }[] = [],
  referenceDate: Date = new Date()
): DayData[] => {
  const dayOfWeek = referenceDate.getDay();
  const monday = new Date(referenceDate);
  const diff = (dayOfWeek + 6) % 7; // Calculate how far back Monday is
  monday.setDate(referenceDate.getDate() - diff);

  const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const todayStr = new Date().toISOString().split("T")[0];

  return Array.from({ length: 7 }).map((_, i) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    const dateStr = date.toISOString().split("T")[0];
    const dayIndex = i + 1; // 1 = Monday, 7 = Sunday

    const completed = completedWorkouts.find((w) => w.date === dateStr);

    return {
      date: dateStr,
      dayName: dayNames[i],
      dayNumber: date.getDate(),
      isToday: dateStr === todayStr,
      isRestDay: !preferredDays.includes(dayIndex),
      workoutsCompleted: completed?.count || 0,
      totalWorkouts: preferredDays.includes(dayIndex) ? 3 : 0, // 3 slots per day
      xpEarned: completed?.xp || 0,
    };
  });
};
