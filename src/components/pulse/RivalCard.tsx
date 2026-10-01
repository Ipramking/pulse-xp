import { useCallback, useEffect, useState } from "react";
import { Ghost, Sword, X } from "@phosphor-icons/react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useFriends } from "@/hooks/useFriends";
import { GlassCard } from "@/components/pulse/GlassCard";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { mondayOf } from "@/lib/week";
import { cn } from "@/lib/utils";

interface RivalInfo {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  level: number;
  streak: number;
  xp_week: number;
  workouts_week: number;
  last_workout: { title: string | null; xp: number | null; duration_seconds: number | null; completed_at: string } | null;
}
interface Status {
  me: { xp_week: number; workouts_week: number };
  shadow: { xp: number; workouts: number };
  rival: RivalInfo | null;
}

/** Two bars on a shared scale so "ahead" and "behind" are visible at a glance. */
const Versus = ({
  leftLabel, leftValue, rightLabel, rightValue, unit,
}: { leftLabel: string; leftValue: number; rightLabel: string; rightValue: number; unit: string }) => {
  const max = Math.max(leftValue, rightValue, 1);
  const ahead = leftValue > rightValue;
  const tied = leftValue === rightValue;
  return (
    <div className="space-y-1.5">
      {[
        { label: leftLabel, value: leftValue, mine: true },
        { label: rightLabel, value: rightValue, mine: false },
      ].map((row) => (
        <div key={row.label} className="flex items-center gap-2">
          <span className="w-16 flex-shrink-0 truncate text-[11px] text-muted-foreground">{row.label}</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className={cn("h-full rounded-full transition-all duration-700", row.mine ? "bg-primary" : "bg-muted-foreground/50")}
              style={{ width: `${(row.value / max) * 100}%` }}
            />
          </div>
          <span className="w-14 flex-shrink-0 text-right text-xs font-semibold">
            {row.value} {unit}
          </span>
        </div>
      ))}
      <p className={cn("text-xs font-medium", tied ? "text-muted-foreground" : ahead ? "text-emerald-400" : "text-amber-400")}>
        {tied
          ? "Dead even"
          : ahead
            ? `You lead by ${leftValue - rightValue} ${unit}`
            : `${rightValue - leftValue} ${unit} behind - close the gap`}
      </p>
    </div>
  );
};

export const RivalCard = () => {
  const { user } = useAuth();
  const { friends } = useFriends();
  const [status, setStatus] = useState<Status | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    const { data, error } = await supabase.rpc("rival_status", { p_week_start: mondayOf().toISOString() });
    if (!error && data) setStatus(data as unknown as Status);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const accepted = friends.filter((f) => f.status === "accepted");

  const pickRival = async (friendId: string) => {
    if (!user) return;
    setBusy(true);
    const { error } = await supabase.from("rivalries").upsert({ user_id: user.id, rival_id: friendId }, { onConflict: "user_id" });
    setBusy(false);
    if (error) {
      toast.error("Couldn't set your rival. Try again.");
      return;
    }
    setPickerOpen(false);
    load();
  };

  const dropRival = async () => {
    if (!user) return;
    await supabase.from("rivalries").delete().eq("user_id", user.id);
    load();
  };

  if (!status) return null;
  const { me, shadow, rival } = status;

  return (
    <div className="animate-slide-up" style={{ animationDelay: "118ms" }}>
      <GlassCard className="space-y-4">
        {/* Shadow: you, last week, at this same point in the week */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Ghost className="h-4 w-4 text-violet-400" weight="fill" />
            <p className="text-sm font-semibold">Your Shadow</p>
            <span className="text-[11px] text-muted-foreground">last week's you, same point</span>
          </div>
          <Versus leftLabel="You" leftValue={me.xp_week} rightLabel="Shadow" rightValue={shadow.xp} unit="XP" />
        </div>

        <div className="border-t border-border/50 pt-3">
          {rival ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Sword className="h-4 w-4 text-rose-400" weight="fill" />
                <p className="min-w-0 flex-1 truncate text-sm font-semibold">Rival: {rival.display_name}</p>
                <button
                  onClick={dropRival}
                  className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-muted active:scale-90 transition-all"
                  aria-label="Drop rival"
                >
                  <X className="h-3.5 w-3.5 text-muted-foreground" />
                </button>
              </div>
              <Versus
                leftLabel="You"
                leftValue={me.xp_week}
                rightLabel={rival.display_name.split(" ")[0]}
                rightValue={rival.xp_week}
                unit="XP"
              />
              {rival.last_workout && (
                <p className="text-[11px] text-muted-foreground">
                  Their last quest: {rival.last_workout.title ?? "a workout"}
                  {rival.last_workout.duration_seconds ? ` - ${Math.round(rival.last_workout.duration_seconds / 60)} min` : ""}
                  {rival.last_workout.xp ? ` - ${rival.last_workout.xp} XP` : ""}. Beat it.
                </p>
              )}
            </div>
          ) : (
            <button
              onClick={() => setPickerOpen(true)}
              className="flex w-full items-center gap-2 text-left active:scale-[0.99] transition-transform"
            >
              <Sword className="h-4 w-4 text-rose-400" />
              <div className="flex-1">
                <p className="text-sm font-semibold">Pick a rival</p>
                <p className="text-[11px] text-muted-foreground">Race a friend's XP this week</p>
              </div>
              <span className="text-xs font-semibold text-primary">Choose</span>
            </button>
          )}
        </div>
      </GlassCard>

      <AlertDialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Choose your rival</AlertDialogTitle>
            <AlertDialogDescription>
              Pick a friend to race this week. They'll see nothing - it's your private challenge.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="max-h-[45vh] space-y-2 overflow-y-auto">
            {accepted.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                Add a friend in the Social tab first - rivals have to be friends.
              </p>
            ) : (
              accepted.map((f) => (
                <button
                  key={f.friendId}
                  disabled={busy}
                  onClick={() => pickRival(f.friendId)}
                  className="flex w-full items-center gap-3 rounded-xl border border-border/60 px-3 py-2.5 text-left hover:bg-muted active:scale-[0.99] transition-all disabled:opacity-50"
                >
                  <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/20 text-xs font-bold text-primary">
                    {f.avatarUrl ? <img src={f.avatarUrl} alt="" className="h-full w-full object-cover" /> : f.displayName.charAt(0).toUpperCase()}
                  </div>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{f.displayName}</span>
                  {f.currentLevel ? <span className="text-xs text-muted-foreground">Lv {f.currentLevel}</span> : null}
                </button>
              ))
            )}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
