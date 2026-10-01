import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Gift } from "@phosphor-icons/react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { APP_VERSION } from "@/lib/version";
import { isNative } from "@/services/nativePush";
import { GlowButton } from "@/components/pulse/GlowButton";
import {
  AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface UpdateGate {
  challenge_id: string;
  title: string;
  reward_per_user: number;
  reserve_left: number;
  joined: boolean;
  claimed: boolean;
  eligible: boolean;
}

/**
 * 1. Tells the server which app version this device really runs (this is what an
 *    update reward is checked against - it can't be inferred from anything the
 *    older builds send).
 * 2. If an update-reward Gate is open and this device now qualifies, offers the
 *    reward right away: "Claim 50 XP" if already joined, "Join and claim" if not.
 */
export const UpdateRewardPrompt = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const started = useRef(false);
  const [gate, setGate] = useState<UpdateGate | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user || started.current) return;
    started.current = true;

    (async () => {
      const { error } = await supabase.rpc("report_app_version", {
        p_version: APP_VERSION,
        p_platform: isNative() ? "android" : "web",
      });
      if (error) {
        console.error("report_app_version failed:", error.message);
        return;
      }
      const { data } = await supabase.rpc("my_update_reward_status");
      const open = ((data ?? []) as unknown as UpdateGate[]).find((g) => g.eligible && !g.claimed);
      if (!open) return;
      try {
        // Ask once per Gate per app launch; the Gate page is always there afterwards
        if (sessionStorage.getItem(`pulse_update_prompt_${open.challenge_id}`)) return;
      } catch {
        /* storage unavailable: just show it */
      }
      setGate(open);
    })();
  }, [user]);

  const dismiss = () => {
    if (gate) {
      try {
        sessionStorage.setItem(`pulse_update_prompt_${gate.challenge_id}`, "1");
      } catch {
        /* ignore */
      }
    }
    setGate(null);
  };

  const claim = async () => {
    if (!gate || !user) return;
    setBusy(true);
    if (!gate.joined) {
      const { error: joinError } = await supabase
        .from("challenge_participants")
        .insert({ challenge_id: gate.challenge_id, user_id: user.id });
      // 23505 = already in (a double tap or a stale list): fine, carry on
      if (joinError && joinError.code !== "23505") {
        setBusy(false);
        toast.error("Couldn't join the Gate. Please try again.");
        return;
      }
    }
    const { data, error } = await supabase.rpc("claim_update_reward", { p_challenge_id: gate.challenge_id });
    setBusy(false);
    const r = data as { success?: boolean; message?: string; xp_awarded?: number } | null;
    if (error || !r?.success) {
      toast.error(r?.message || "Couldn't claim the reward. Please try again.");
    } else {
      toast.success(`+${r.xp_awarded} XP claimed. Thanks for updating!`);
      setGate(null);
    }
  };

  return (
    <AlertDialog open={!!gate} onOpenChange={(o) => !o && dismiss()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="mx-auto mb-1 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15">
            <Gift className="h-8 w-8 text-amber-500" weight="fill" />
          </div>
          <AlertDialogTitle className="text-center">You updated - nice!</AlertDialogTitle>
          <AlertDialogDescription className="text-center">
            {gate?.joined
              ? `You qualify for ${gate?.reward_per_user} XP from the update reserve.`
              : `Join "${gate?.title}" and claim ${gate?.reward_per_user} XP.`}{" "}
            {gate && gate.reserve_left <= (gate.reward_per_user ?? 0) * 5
              ? `Only ${Math.floor(gate.reserve_left / Math.max(1, gate.reward_per_user))} left, so don't wait.`
              : "It's first come, first served while the reserve lasts."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
          <GlowButton className="w-full" loading={busy} onClick={claim}>
            {gate?.joined ? `Claim ${gate?.reward_per_user} XP` : `Join & claim ${gate?.reward_per_user} XP`}
          </GlowButton>
          <button
            onClick={() => {
              const id = gate?.challenge_id;
              dismiss();
              if (id) navigate(`/gate/${id}`);
            }}
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            See details
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
