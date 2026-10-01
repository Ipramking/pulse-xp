import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CaretLeft, CaretRight, Clock, Fire, Lightning, Snowflake, Target, TrendDown, TrendUp, Trophy } from "@phosphor-icons/react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useChallenges } from "@/hooks/useChallenges";
import { BottomNav } from "@/components/pulse/BottomNav";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlowButton } from "@/components/pulse/GlowButton";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { PageHeader } from "@/components/pulse/PageHeader";
import { SkeletonCard } from "@/components/pulse/SkeletonCard";
import { getHunterRank } from "@/lib/rank";
import { addDaysTo, formatWeekRange, mondayWeeksAgo, toLocalDateString, userTimeZone } from "@/lib/week";
import { REPORT_SEEN_KEY } from "@/components/pulse/ReportCard";
import { cn } from "@/lib/utils";

interface WeeklyReport {
  week_start: string;
  xp: number;
  prev_xp: number;
  workouts: number;
  prev_workouts: number;
  minutes: number;
  prev_minutes: number;
  active_days: number;
  best_day: { date: string; xp: number } | null;
  level_start: number;
  level_end: number;
  rank: number | null;
  prev_rank: number | null;
  participants: number;
  streak: number;
  freezes: number;
  suggested_target: number;
}

const Delta = ({ now, before, unit = "" }: { now: number; before: number; unit?: string }) => {
  const diff = now - before;
  if (diff === 0) return <span className="text-xs text-muted-foreground">same as the week before</span>;
  const up = diff > 0;
  const Icon = up ? TrendUp : TrendDown;
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs", up ? "text-emerald-400" : "text-rose-400")}>
      <Icon className="w-3.5 h-3.5" />
      {up ? "+" : ""}
      {diff}
      {unit} vs the week before
    </span>
  );
};

const Report = () => {
  const navigate = useNavigate();
  const { createChallenge } = useChallenges();
  const [weeksBack, setWeeksBack] = useState(1); // 1 = the last completed week
  const [report, setReport] = useState<WeeklyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [opening, setOpening] = useState(false);

  const monday = mondayWeeksAgo(weeksBack);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    supabase
      .rpc("weekly_report", { p_week_start: toLocalDateString(monday), p_tz: userTimeZone() })
      .then(({ data, error: rpcError }) => {
        if (cancelled) return;
        if (rpcError || !data) {
          setError(true);
          setReport(null);
        } else {
          setReport(data as unknown as WeeklyReport);
          if (weeksBack === 1) {
            try {
              localStorage.setItem(REPORT_SEEN_KEY, toLocalDateString(monday));
            } catch {
              /* storage unavailable */
            }
          }
        }
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weeksBack]);

  const openNextGate = async () => {
    if (!report) return;
    setOpening(true);
    // This week's Gate. It starts TODAY, not Monday: Gate progress only counts
    // quests cleared after the Gate exists, so a Monday start opened on a
    // Wednesday would silently ignore the first two days.
    const thisMonday = addDaysTo(monday, 7);
    const created = await createChallenge({
      title: `Week of ${thisMonday.toLocaleDateString(undefined, { day: "numeric", month: "short" })}: ${report.suggested_target} quests`,
      description: "Opened from my System report",
      challengeType: "workouts",
      targetValue: report.suggested_target,
      startDate: toLocalDateString(new Date()),
      endDate: toLocalDateString(addDaysTo(thisMonday, 6)),
      isPublic: false,
    });
    setOpening(false);
    if (created) {
      toast.success("Gate opened for this week.");
      navigate("/social");
    }
  };

  const levelsGained = report ? report.level_end - report.level_start : 0;
  const rankBefore = report ? getHunterRank(report.level_start).letter : "";
  const rankAfter = report ? getHunterRank(report.level_end).letter : "";
  const empty = !!report && report.workouts === 0;

  return (
    <div className="min-h-screen bg-background pb-24 px-4 pt-8">
      <PageAmbient variant="secondary" />
      <PageHeader title="System Report" subtitle={formatWeekRange(monday)} />

      <div className="max-w-md mx-auto mt-4 space-y-4">
        {/* Week selector */}
        <div className="flex items-center justify-between glass-card px-2 py-1">
          <button
            onClick={() => setWeeksBack((w) => w + 1)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-muted active:scale-95 transition-all"
            aria-label="Earlier week"
          >
            <CaretLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-semibold text-muted-foreground">
            {weeksBack === 1 ? "Last week" : `${weeksBack} weeks ago`}
          </span>
          <button
            onClick={() => setWeeksBack((w) => Math.max(1, w - 1))}
            disabled={weeksBack <= 1}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-muted active:scale-95 transition-all disabled:opacity-30"
            aria-label="Later week"
          >
            <CaretRight className="w-4 h-4" />
          </button>
        </div>

        {loading && (
          <div className="space-y-3">
            <SkeletonCard lines={2} />
            <SkeletonCard lines={2} />
          </div>
        )}

        {error && !loading && (
          <GlassCard className="text-center py-8">
            <p className="text-muted-foreground">Couldn't load this report. Check your connection and try again.</p>
          </GlassCard>
        )}

        {report && !loading && (
          <>
            {empty ? (
              <GlassCard className="text-center py-8">
                <Target className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                <p className="font-semibold">No quests cleared this week</p>
                <p className="text-sm text-muted-foreground mt-1">
                  A fresh week is a fresh start. Clear one quest to begin your next report.
                </p>
              </GlassCard>
            ) : (
              <>
                <GlassCard glow className="text-center space-y-1 animate-slide-up">
                  <div className="flex items-center justify-center gap-2">
                    <Lightning className="w-6 h-6 text-amber-400" />
                    <span className="text-5xl font-bold text-primary">{report.xp.toLocaleString()}</span>
                    <span className="text-lg text-muted-foreground">XP</span>
                  </div>
                  <Delta now={report.xp} before={report.prev_xp} />
                </GlassCard>

                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: "Quests", value: report.workouts, before: report.prev_workouts, unit: "" },
                    { label: "Minutes", value: report.minutes, before: report.prev_minutes, unit: "" },
                    { label: "Active days", value: report.active_days, before: null, unit: "" },
                  ].map((s) => (
                    <GlassCard key={s.label} className="text-center p-3">
                      <p className="text-2xl font-bold">{s.value}</p>
                      <p className="text-[11px] text-muted-foreground">{s.label}</p>
                    </GlassCard>
                  ))}
                </div>

                {report.best_day && (
                  <GlassCard className="flex items-center gap-3">
                    <Fire className="w-6 h-6 text-orange-400 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-semibold">Best day</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(report.best_day.date + "T00:00:00").toLocaleDateString(undefined, { weekday: "long" })}
                        {" - "}
                        {report.best_day.xp} XP
                      </p>
                    </div>
                  </GlassCard>
                )}

                {/* Movement: standing among everyone, and rank letter */}
                <GlassCard className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Trophy className="w-6 h-6 text-yellow-500 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm font-semibold">
                        {report.rank ? `#${report.rank} of ${report.participants} hunters` : "Unranked this week"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {report.rank && report.prev_rank
                          ? report.rank < report.prev_rank
                            ? `Up ${report.prev_rank - report.rank} from #${report.prev_rank} the week before`
                            : report.rank > report.prev_rank
                              ? `Down ${report.rank - report.prev_rank} from #${report.prev_rank} the week before`
                              : "Holding your position"
                          : "Weekly standing by XP earned"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 pt-3 border-t border-border/50">
                    <TrendUp className="w-6 h-6 text-primary flex-shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm font-semibold">
                        {levelsGained > 0
                          ? `Level ${report.level_start} to ${report.level_end}`
                          : `Level ${report.level_end}`}
                        {rankBefore !== rankAfter && ` - ${rankBefore}-Rank to ${rankAfter}-Rank!`}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {levelsGained > 0
                          ? `${levelsGained} level${levelsGained > 1 ? "s" : ""} gained this week`
                          : "No level change this week"}
                      </p>
                    </div>
                  </div>
                </GlassCard>

                <GlassCard className="flex items-center gap-3">
                  <Snowflake className="w-6 h-6 text-sky-400 flex-shrink-0" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold">{report.streak}-day streak right now</p>
                    <p className="text-xs text-muted-foreground">
                      {report.freezes > 0
                        ? `${report.freezes} streak freeze${report.freezes > 1 ? "s" : ""} banked`
                        : "No streak freezes banked - earn one every 7 days"}
                    </p>
                  </div>
                </GlassCard>
              </>
            )}

            {/* Next target */}
            {weeksBack === 1 && (
              <GlassCard glow className="space-y-3">
                <div className="flex items-center gap-2">
                  <Target className="w-5 h-5 text-primary" />
                  <p className="font-semibold">This week's target</p>
                </div>
                <p className="text-sm text-muted-foreground">
                  {empty
                    ? `Ease back in: ${report.suggested_target} quests this week.`
                    : `You cleared ${report.workouts} last week. Push for ${report.suggested_target} this week.`}
                </p>
                <GlowButton className="w-full" onClick={openNextGate} disabled={opening}>
                  <Clock className="w-4 h-4 mr-2" />
                  {opening ? "Opening..." : `Open a ${report.suggested_target}-quest Gate`}
                </GlowButton>
              </GlassCard>
            )}
          </>
        )}
      </div>

      <BottomNav />
    </div>
  );
};

export default Report;
