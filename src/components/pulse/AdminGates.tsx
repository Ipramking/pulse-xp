import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Flag, Plus } from "@phosphor-icons/react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlowButton } from "@/components/pulse/GlowButton";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { APP_VERSION } from "@/lib/version";
import { cn } from "@/lib/utils";

interface AdminGate {
  id: string;
  title: string;
  kind: "standard" | "app_update";
  end_date: string;
  ended: boolean;
  reward_pool: number | null;
  reward_per_user: number | null;
  rewards_paid: number;
  min_app_version: string | null;
  required_platform: string | null;
  participants: number;
  claimed: number;
}

type Kind = "app_update" | "standard";

/** Next patch version after the one running, as a sensible default for "update to ...". */
const nextVersion = (v: string) => {
  const [a, b, c] = v.split(".").map((n) => parseInt(n, 10) || 0);
  return `${a}.${b}.${c + 1}`;
};

/**
 * Admin-only Gate tooling. Reserve ("update") Gates pay a fixed XP amount per player
 * from a fixed pool to players who joined AND are verifiably on the required app
 * version; the server enforces all of it. Only admins can create them.
 */
export const AdminGates = () => {
  const navigate = useNavigate();
  const [gates, setGates] = useState<AdminGate[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [kind, setKind] = useState<Kind>("app_update");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [days, setDays] = useState("30");
  const [pool, setPool] = useState("1000");
  const [perUser, setPerUser] = useState("50");
  const [minVersion, setMinVersion] = useState(nextVersion(APP_VERSION));
  const [platform, setPlatform] = useState<"android" | "web" | "any">("android");
  const [target, setTarget] = useState("10");

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_list_gates");
    if (!error && data) setGates(data as unknown as AdminGate[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const poolN = parseInt(pool, 10) || 0;
  const perN = parseInt(perUser, 10) || 0;
  const slots = perN > 0 ? Math.floor(poolN / perN) : 0;
  const valid =
    title.trim().length > 0 &&
    title.trim().length <= 60 &&
    (parseInt(days, 10) || 0) >= 1 &&
    (kind === "standard"
      ? (parseInt(target, 10) || 0) >= 1
      : poolN >= 1 && perN >= 1 && perN <= poolN && /^\d+\.\d+\.\d+$/.test(minVersion));

  const create = async () => {
    setSaving(true);
    const { data, error } = await supabase.rpc("admin_create_gate", {
      p_title: title.trim(),
      p_description: description.trim(),
      p_kind: kind,
      p_target: kind === "standard" ? parseInt(target, 10) : 1,
      p_days: parseInt(days, 10),
      p_public: true,
      p_reward_pool: kind === "app_update" ? poolN : null,
      p_reward_per_user: kind === "app_update" ? perN : null,
      p_min_version: kind === "app_update" ? minVersion : null,
      p_platform: kind === "app_update" && platform !== "any" ? platform : null,
    });
    setSaving(false);
    if (error) {
      toast.error(error.message || "Couldn't create the Gate.");
      return;
    }
    toast.success("Gate created and live in the Public tab.");
    setOpen(false);
    setTitle("");
    setDescription("");
    load();
    if (data) navigate(`/gate/${data}`);
  };

  const end = async (id: string) => {
    const { error } = await supabase.rpc("admin_end_gate", { p_challenge_id: id });
    if (error) toast.error(error.message || "Couldn't end the Gate.");
    else {
      toast.success("Gate ended. Any unclaimed reserve stays unspent.");
      load();
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
        <Flag className="h-4 w-4" />
        Gates &amp; rewards
        <button
          onClick={() => setOpen((v) => !v)}
          className="ml-auto flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary active:scale-95 transition-all"
        >
          <Plus className="h-3.5 w-3.5" />
          {open ? "Close" : "New Gate"}
        </button>
      </div>

      {open && (
        <GlassCard className="space-y-4 animate-fade-in">
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["app_update", "Update reward", "Fixed XP reserve for players who update"],
                ["standard", "Standard Gate", "A normal target Gate"],
              ] as const
            ).map(([k, label, sub]) => (
              <button
                key={k}
                onClick={() => setKind(k)}
                className={cn(
                  "rounded-xl border p-3 text-left transition-all",
                  kind === k ? "border-primary bg-primary/10" : "border-border/60",
                )}
              >
                <p className="text-sm font-semibold">{label}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{sub}</p>
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Title (max 60)</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder={kind === "app_update" ? `Update to v${minVersion} and earn ${perUser || 50} XP` : "Club challenge"} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Description (max 300)</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} rows={3} placeholder="What players need to do" />
          </div>

          {kind === "app_update" ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">XP reserve</Label>
                  <Input inputMode="numeric" value={pool} onChange={(e) => setPool(e.target.value.replace(/\D/g, ""))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">XP per player</Label>
                  <Input inputMode="numeric" value={perUser} onChange={(e) => setPerUser(e.target.value.replace(/\D/g, ""))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Minimum app version</Label>
                  <Input value={minVersion} onChange={(e) => setMinVersion(e.target.value.trim())} placeholder="1.9.2" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Platform</Label>
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value as typeof platform)}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="android">Android app only</option>
                    <option value="web">Web only</option>
                    <option value="any">Any</option>
                  </select>
                </div>
              </div>
              <p className="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
                {slots > 0
                  ? `Pays ${perN} XP to each of the first ${slots} players who join this Gate and are running v${minVersion}+ (${poolN.toLocaleString()} XP total, then nothing).`
                  : "Set a reserve and a per-player reward (reward can't exceed the reserve)."}
              </p>
            </>
          ) : (
            <div className="space-y-1.5">
              <Label className="text-xs">Target (workouts to complete)</Label>
              <Input inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value.replace(/\D/g, ""))} />
              <p className="text-[11px] text-muted-foreground">The XP reward is set by the server from the target.</p>
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="text-xs">Runs for (days)</Label>
            <Input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))} />
          </div>

          <GlowButton className="w-full" onClick={create} loading={saving} disabled={!valid}>
            Create Gate
          </GlowButton>
        </GlassCard>
      )}

      {loading ? null : gates.length === 0 ? (
        <p className="py-2 text-center text-xs text-muted-foreground">No admin Gates yet.</p>
      ) : (
        gates.map((g) => {
          const left = g.reward_pool != null ? Math.max(0, g.reward_pool - g.rewards_paid) : null;
          const pct = g.reward_pool ? (left! / g.reward_pool) * 100 : 0;
          return (
            <GlassCard key={g.id} className="space-y-2">
              <div className="flex items-start gap-2">
                <button className="min-w-0 flex-1 text-left" onClick={() => navigate(`/gate/${g.id}`)}>
                  <p className="truncate text-sm font-semibold">{g.title}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {g.kind === "app_update" ? `Update v${g.min_app_version}+ (${g.required_platform ?? "any"})` : "Standard"} ·{" "}
                    {g.ended ? "Ended" : `Ends ${g.end_date}`} · {g.participants} joined
                  </p>
                </button>
                {!g.ended && (
                  <button
                    onClick={() => end(g.id)}
                    className="flex-shrink-0 rounded-lg bg-destructive/10 px-2.5 py-1 text-[11px] font-semibold text-destructive active:scale-95 transition-all"
                  >
                    End
                  </button>
                )}
              </div>
              {left != null && (
                <div className="space-y-1">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div className={cn("h-full rounded-full", pct < 25 ? "bg-amber-500" : "bg-primary")} style={{ width: `${pct}%` }} />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {left.toLocaleString()} / {g.reward_pool!.toLocaleString()} XP left · {g.claimed} claimed · {g.reward_per_user} XP each
                  </p>
                </div>
              )}
            </GlassCard>
          );
        })
      )}
    </div>
  );
};
