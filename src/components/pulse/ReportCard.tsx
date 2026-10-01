import { useNavigate } from "react-router-dom";
import { ChartLineUp, CaretRight } from "@phosphor-icons/react";
import { GlassCard } from "@/components/pulse/GlassCard";
import { formatWeekRange, mondayWeeksAgo, toLocalDateString } from "@/lib/week";

export const REPORT_SEEN_KEY = "pulse_report_seen_week";

/**
 * Home prompt for last week's System report. Shows from Monday until the report
 * has been opened (or three days have passed, so it never nags forever).
 */
export const ReportCard = () => {
  const navigate = useNavigate();
  const now = new Date();
  const daysSinceMonday = (now.getDay() + 6) % 7;
  const lastMonday = mondayWeeksAgo(1);

  let seen: string | null = null;
  try {
    seen = localStorage.getItem(REPORT_SEEN_KEY);
  } catch {
    /* storage unavailable */
  }

  if (daysSinceMonday > 2 || seen === toLocalDateString(lastMonday)) return null;

  return (
    <div className="animate-slide-up" style={{ animationDelay: "110ms" }}>
    <GlassCard
      className="flex items-center gap-3 cursor-pointer mystical-glow mystical-glow-primary active:scale-[0.99] transition-transform"
      onClick={() => navigate("/report")}
    >
      <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center flex-shrink-0">
        <ChartLineUp className="w-5 h-5 text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm">Your System Report is ready</p>
        <p className="text-xs text-muted-foreground">{formatWeekRange(lastMonday)} - XP, rank movement, next target</p>
      </div>
      <CaretRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
    </GlassCard>
    </div>
  );
};
