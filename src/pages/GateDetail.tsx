import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  CheckCircle, Circle, Clock, Crown, DeviceMobile, Lightning, Medal, ShareNetwork, Target, Trophy, UsersThree, Gift,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useChallenges } from "@/hooks/useChallenges";
import { BottomNav } from "@/components/pulse/BottomNav";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlowButton } from "@/components/pulse/GlowButton";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { PageHeader } from "@/components/pulse/PageHeader";
import { SkeletonCard } from "@/components/pulse/SkeletonCard";
import { cn } from "@/lib/utils";

interface BoardRow {
  rank: number;
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  progress: number;
  pct: number;
  completed: boolean;
  is_me: boolean;
}

interface GateDetails {
  challenge: {
    id: string;
    title: string;
    description: string | null;
    challenge_type: "workouts" | "streak" | "xp" | "duration";
    target_value: number;
    start_date: string;
    end_date: string;
    days_left: number;
    ended: boolean;
    reward_xp: number;
    is_public: boolean;
    share_code: string | null;
    is_creator: boolean;
    creator_name: string | null;
    creator_avatar: string | null;
    kind: "standard" | "app_update";
    reward_pool: number | null;
    reward_per_user: number | null;
    rewards_paid: number;
    min_app_version: string | null;
    required_platform: string | null;
  };
  stats: {
    participants: number;
    completed: number;
    in_progress: number;
    avg_pct: number;
    updated: number;
    slots_left: number | null;
  };
  board: BoardRow[];
  me: { joined: boolean; progress: number; pct: number; completed: boolean; claimed: boolean };
  my_app: { version: string | null; platform: string | null; meets_requirement: boolean };
}

const TYPE_GOAL: Record<GateDetails["challenge"]["challenge_type"], (n: number) => string> = {
  workouts: (n) => `Complete ${n} workout${n === 1 ? "" : "s"}`,
  streak: (n) => `Reach a ${n}-day streak`,
  xp: (n) => `Earn ${n.toLocaleString()} XP`,
  duration: (n) => `Train for ${n} minutes`,
};

const Bar = ({ pct, className }: { pct: number; className?: string }) => (
  <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
    <div
      className={cn("h-full rounded-full bg-primary transition-all duration-700", className)}
      style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
    />
  </div>
);

const Avatar = ({ row, size = "h-10 w-10" }: { row: Pick<BoardRow, "display_name" | "avatar_url">; size?: string }) => (
  <div className={cn("flex flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/20 text-xs font-bold text-primary", size)}>
    {row.avatar_url ? (
      <img src={row.avatar_url} alt="" className="h-full w-full object-cover" />
    ) : (
      row.display_name.charAt(0).toUpperCase()
    )}
  </div>
);

const Stat = ({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) => (
  <GlassCard className="p-3 text-center">
    <p className="text-2xl font-bold leading-tight">{value}</p>
    <p className="text-[11px] text-muted-foreground">{label}</p>
    {hint && <p className="mt-0.5 text-[10px] text-muted-foreground/70">{hint}</p>}
  </GlassCard>
);

const GateDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { joinChallenge, leaveChallenge, deleteChallenge, claimReward, copyShareLink } = useChallenges();
  const [data, setData] = useState<GateDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const { data: res, error } = await supabase.rpc("gate_details", { p_challenge_id: id });
    // The function returns null for a private/missing Gate; also guard against any
    // malformed response so the page can never try to render half a Gate.
    if (error || !res || !(res as { challenge?: unknown }).challenge) {
      setMissing(true);
    } else {
      setData(res as unknown as GateDetails);
      setMissing(false);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
      load();
    }
  };

  const claimUpdate = async () => {
    if (!id) return;
    setBusy(true);
    const { data: res, error } = await supabase.rpc("claim_update_reward", { p_challenge_id: id });
    setBusy(false);
    const r = res as { success?: boolean; message?: string; xp_awarded?: number } | null;
    if (error || !r?.success) {
      toast.error(r?.message || "Couldn't claim the reward. Please try again.");
    } else {
      toast.success(`+${r.xp_awarded} XP claimed. Thanks for updating!`);
    }
    load();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background px-4 pt-8 pb-24">
        <PageAmbient variant="secondary" />
        <PageHeader title="Gate" />
        <div className="mx-auto mt-4 max-w-md space-y-3">
          <SkeletonCard lines={3} />
          <SkeletonCard lines={2} />
        </div>
        <BottomNav />
      </div>
    );
  }

  if (missing || !data) {
    return (
      <div className="min-h-screen bg-background px-4 pt-8 pb-24">
        <PageAmbient variant="secondary" />
        <PageHeader title="Gate" />
        <div className="mx-auto mt-4 max-w-md">
          <GlassCard className="py-10 text-center">
            <Target className="mx-auto mb-3 h-12 w-12 text-muted-foreground" />
            <p className="font-semibold">Gate not found</p>
            <p className="mt-1 text-sm text-muted-foreground">It may be private, or it was deleted.</p>
            <GlowButton className="mt-5" variant="secondary" onClick={() => navigate("/social")}>
              Back to Gates
            </GlowButton>
          </GlassCard>
        </div>
        <BottomNav />
      </div>
    );
  }

  const { challenge: c, stats, board, me, my_app: app } = data;
  const isUpdate = c.kind === "app_update";
  const top3 = board.slice(0, 3);
  const rest = board.slice(3);
  const reserveTotal = c.reward_pool ?? 0;
  const reserveLeft = Math.max(0, reserveTotal - c.rewards_paid);
  const reservePct = reserveTotal > 0 ? (reserveLeft / reserveTotal) * 100 : 0;
  const soldOut = isUpdate && (stats.slots_left ?? 0) <= 0;
  const remainingParticipants = Math.max(0, stats.participants - stats.completed);

  const podiumStyle = [
    { icon: Crown, ring: "ring-yellow-500/60", text: "text-yellow-500", label: "1st" },
    { icon: Medal, ring: "ring-slate-400/60", text: "text-slate-400", label: "2nd" },
    { icon: Medal, ring: "ring-amber-700/60", text: "text-amber-700", label: "3rd" },
  ];

  return (
    <div className="min-h-screen bg-background px-4 pt-8 pb-28">
      <PageAmbient variant="secondary" />
      <PageHeader
        title={isUpdate ? "Update Reward" : "Gate"}
        subtitle={c.ended ? "This Gate has ended" : c.days_left === 0 ? "Last day" : `${c.days_left} day${c.days_left === 1 ? "" : "s"} left`}
        action={
          c.share_code ? (
            <button
              onClick={() => copyShareLink(c.share_code!)}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl hover:bg-muted active:scale-95 transition-all"
              aria-label="Copy share link"
            >
              <ShareNetwork className="h-5 w-5" />
            </button>
          ) : undefined
        }
      />

      <div className="mx-auto mt-4 max-w-md space-y-4">
        {/* Hero */}
        <GlassCard glow className="space-y-3 animate-slide-up">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl bg-primary/15">
              {isUpdate ? <DeviceMobile className="h-6 w-6 text-primary" weight="duotone" /> : <Trophy className="h-6 w-6 text-primary" weight="duotone" />}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold leading-snug">{c.title}</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Opened by {c.creator_name ?? "a hunter"} · {format(new Date(c.start_date + "T00:00:00"), "MMM d")} to{" "}
                {format(new Date(c.end_date + "T00:00:00"), "MMM d")}
              </p>
            </div>
          </div>
          {c.description && <p className="text-sm leading-relaxed text-muted-foreground">{c.description}</p>}
          <div className="flex flex-wrap gap-2">
            <span className="rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
              {isUpdate ? `Update to v${c.min_app_version ?? "latest"}` : TYPE_GOAL[c.challenge_type](c.target_value)}
            </span>
            <span className="rounded-lg bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
              {c.is_public ? "Public" : "Private"}
            </span>
            <span
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs font-medium",
                c.ended ? "bg-destructive/10 text-destructive" : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
              )}
            >
              {c.ended ? "Ended" : "Active"}
            </span>
          </div>
        </GlassCard>

        {/* Reward */}
        {isUpdate ? (
          <GlassCard className="space-y-4">
            <div className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-amber-500" weight="fill" />
              <p className="font-semibold">XP reserve</p>
              <span className="ml-auto text-xs text-muted-foreground">{c.reward_per_user} XP per player</span>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-end justify-between">
                <p className="text-3xl font-bold text-primary">
                  {reserveLeft.toLocaleString()}
                  <span className="ml-1 text-sm font-medium text-muted-foreground">/ {reserveTotal.toLocaleString()} XP left</span>
                </p>
              </div>
              <Bar pct={reservePct} className={reservePct < 25 ? "bg-amber-500" : undefined} />
              <p className="text-xs text-muted-foreground">
                {soldOut
                  ? "The reserve has been fully claimed."
                  : `${stats.slots_left} reward${stats.slots_left === 1 ? "" : "s"} left. First come, first served - when it hits zero, no more XP.`}
              </p>
            </div>

            {/* What you need to do */}
            <div className="space-y-2.5 border-t border-border/50 pt-3">
              {[
                { ok: me.joined, text: "Join this Gate" },
                {
                  ok: app.meets_requirement,
                  text: `Run the updated Android app (v${c.min_app_version}+)`,
                  sub: app.version
                    ? app.meets_requirement
                      ? `You're on v${app.version}`
                      : `You're on v${app.version} (${app.platform})`
                    : "Open the updated app once so we can verify it",
                },
                { ok: me.claimed, text: `Claim your ${c.reward_per_user} XP` },
              ].map((step) => (
                <div key={step.text} className="flex items-start gap-2.5">
                  {step.ok ? (
                    <CheckCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-500" weight="fill" />
                  ) : (
                    <Circle className="mt-0.5 h-5 w-5 flex-shrink-0 text-muted-foreground" />
                  )}
                  <div>
                    <p className={cn("text-sm", step.ok && "text-muted-foreground line-through")}>{step.text}</p>
                    {"sub" in step && step.sub && <p className="text-xs text-muted-foreground">{step.sub}</p>}
                  </div>
                </div>
              ))}
            </div>

            {me.claimed ? (
              <p className="rounded-xl bg-emerald-500/10 p-3 text-center text-sm font-medium text-emerald-600 dark:text-emerald-400">
                Reward claimed. Thank you for updating!
              </p>
            ) : c.ended ? null : soldOut ? null : !me.joined ? (
              <GlowButton className="w-full" loading={busy} onClick={() => run(() => joinChallenge(c.id))}>
                Join Gate
              </GlowButton>
            ) : app.meets_requirement ? (
              <GlowButton className="w-full" loading={busy} onClick={claimUpdate}>
                <Lightning className="mr-2 h-4 w-4" weight="fill" />
                Claim {c.reward_per_user} XP
              </GlowButton>
            ) : (
              <GlowButton className="w-full" variant="secondary" onClick={() => navigate("/apk")}>
                Get the update
              </GlowButton>
            )}
          </GlassCard>
        ) : (
          <>
            {me.joined && (
              <GlassCard className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">Your progress</p>
                  <span className="text-sm font-bold text-primary">{me.pct}%</span>
                </div>
                <Bar pct={me.pct} />
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {Math.min(me.progress, c.target_value).toLocaleString()} / {c.target_value.toLocaleString()}
                  </span>
                  <span>{me.completed ? "Completed" : `${Math.max(0, c.target_value - me.progress).toLocaleString()} to go`}</span>
                </div>
              </GlassCard>
            )}
            <GlassCard className="flex items-center gap-3">
              <Lightning className="h-6 w-6 flex-shrink-0 text-amber-500" weight="fill" />
              <div>
                <p className="text-sm font-semibold">{c.reward_xp} XP reward</p>
                <p className="text-xs text-muted-foreground">
                  {c.reward_xp} XP for everyone who finishes{stats.participants < 2 ? " (halved if you're the only one in it)" : ""}
                </p>
              </div>
            </GlassCard>
          </>
        )}

        {/* Numbers */}
        <div className="grid grid-cols-2 gap-3">
          <Stat label="In this Gate" value={stats.participants} />
          <Stat
            label={isUpdate ? "Rewards claimed" : "Completed"}
            value={stats.completed}
            hint={stats.participants > 0 ? `${Math.round((stats.completed / stats.participants) * 100)}% of players` : undefined}
          />
          <Stat label={isUpdate ? "Joined, not claimed" : "Still going"} value={remainingParticipants} />
          {isUpdate ? (
            <Stat label="Already updated" value={stats.updated} hint="of those who joined" />
          ) : (
            <Stat label="Average progress" value={`${stats.avg_pct}%`} />
          )}
        </div>

        {/* Top 3 */}
        <GlassCard className="space-y-3">
          <div className="flex items-center gap-2">
            <UsersThree className="h-5 w-5 text-primary" />
            <p className="font-semibold">{isUpdate ? "First to update" : "Top 3"}</p>
          </div>
          {top3.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">Nobody has joined yet. Be the first!</p>
          ) : (
            <div className="space-y-2">
              {top3.map((row, i) => {
                const p = podiumStyle[i];
                const Icon = p.icon;
                return (
                  <div
                    key={row.user_id}
                    className={cn("flex items-center gap-3 rounded-xl border border-border/50 p-3", row.is_me && "ring-2 ring-primary/50", i === 0 && "bg-yellow-500/5")}
                  >
                    <Icon className={cn("h-6 w-6 flex-shrink-0", p.text)} weight="fill" />
                    <Avatar row={row} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {row.display_name}
                        {row.is_me && <span className="ml-1.5 rounded-full bg-primary/20 px-1.5 py-0.5 text-[10px] text-primary">You</span>}
                      </p>
                      <div className="mt-1.5">
                        <Bar pct={row.pct} className={row.completed ? "bg-emerald-500" : undefined} />
                      </div>
                    </div>
                    <span className={cn("w-12 flex-shrink-0 text-right text-xs font-bold", row.completed ? "text-emerald-500" : "text-muted-foreground")}>
                      {row.completed ? "Done" : `${row.pct}%`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </GlassCard>

        {/* Everyone else */}
        {rest.length > 0 && (
          <GlassCard className="space-y-2">
            <p className="text-sm font-semibold">Everyone else</p>
            {rest.map((row) => (
              <div key={row.user_id} className={cn("flex items-center gap-3 rounded-lg px-1 py-1.5", row.is_me && "bg-primary/10")}>
                <span className="w-6 text-center text-xs font-bold text-muted-foreground">{row.rank}</span>
                <Avatar row={row} size="h-8 w-8" />
                <p className="min-w-0 flex-1 truncate text-sm">
                  {row.display_name}
                  {row.is_me && <span className="ml-1.5 text-[10px] text-primary">(you)</span>}
                </p>
                <span className={cn("text-xs font-semibold", row.completed ? "text-emerald-500" : "text-muted-foreground")}>
                  {row.completed ? "Done" : `${row.pct}%`}
                </span>
              </div>
            ))}
            {stats.participants > board.length && (
              <p className="pt-1 text-center text-[11px] text-muted-foreground">
                Showing the top {board.length} of {stats.participants}
              </p>
            )}
          </GlassCard>
        )}

        {/* Actions for standard Gates */}
        {!isUpdate && (
          <div className="space-y-2 pb-2">
            {me.joined && me.progress >= c.target_value && !me.claimed && (
              <GlowButton className="w-full" loading={busy} onClick={() => run(() => claimReward(c.id))}>
                <Clock className="mr-2 h-4 w-4" />
                Claim {c.reward_xp} XP
              </GlowButton>
            )}
            {c.is_creator ? (
              <GlowButton
                className="w-full"
                variant="danger"
                loading={busy}
                onClick={() =>
                  run(async () => {
                    await deleteChallenge(c.id);
                    navigate("/social");
                  })
                }
              >
                Delete Gate
              </GlowButton>
            ) : me.joined ? (
              <GlowButton className="w-full" variant="secondary" loading={busy} onClick={() => run(() => leaveChallenge(c.id))}>
                Leave Gate
              </GlowButton>
            ) : c.ended ? (
              <p className="text-center text-sm text-muted-foreground">This Gate has closed.</p>
            ) : (
              <GlowButton className="w-full" loading={busy} onClick={() => run(() => joinChallenge(c.id))}>
                Join Gate
              </GlowButton>
            )}
          </div>
        )}

        {/* Leave an update Gate */}
        {isUpdate && me.joined && !me.claimed && !c.ended && (
          <button
            onClick={() => run(() => leaveChallenge(c.id))}
            className="block w-full text-center text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            Leave this Gate
          </button>
        )}
      </div>

      <BottomNav />
    </div>
  );
};

export default GateDetail;
