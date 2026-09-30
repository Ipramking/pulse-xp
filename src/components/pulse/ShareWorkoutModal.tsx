import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GlowButton } from "@/components/pulse/GlowButton";
import { GlassCard } from "@/components/pulse/GlassCard";
import { useShareWorkout, SharedWorkoutData } from "@/hooks/useShareWorkout";
import { Copy, ShareNetwork, Check, CircleNotch } from "@phosphor-icons/react";

interface ShareWorkoutModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workoutData: SharedWorkoutData;
}

export const ShareWorkoutModal = ({ open, onOpenChange, workoutData }: ShareWorkoutModalProps) => {
  const { createShare, copyShareLink, nativeShare, getShareUrl, loading } = useShareWorkout();
  const [shareCode, setShareCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCreateShare = async () => {
    const code = await createShare(workoutData);
    if (code) {
      setShareCode(code);
    }
  };

  const handleCopy = async () => {
    if (shareCode) {
      const success = await copyShareLink(shareCode);
      if (success) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    }
  };

  const handleNativeShare = async () => {
    if (shareCode) {
      await nativeShare(shareCode, workoutData.workoutTitle);
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-background border-border">
        <DialogHeader>
          <DialogTitle className="text-center">Share Your Workout</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Workout Preview Card */}
          <GlassCard className="text-center">
            <div className="space-y-3">
              <div className="text-4xl">🏋️</div>
              <h3 className="font-semibold text-lg">{workoutData.workoutTitle}</h3>
              <div className="flex justify-center gap-6 text-sm">
                <div>
                  <p className="text-2xl font-bold text-primary">{workoutData.exercisesCompleted}</p>
                  <p className="text-muted-foreground">exercises</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-primary">{formatDuration(workoutData.durationSeconds)}</p>
                  <p className="text-muted-foreground">duration</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-accent">{workoutData.xpEarned}</p>
                  <p className="text-muted-foreground">XP</p>
                </div>
              </div>
            </div>
          </GlassCard>

          {!shareCode ? (
            <GlowButton 
              className="w-full" 
              onClick={handleCreateShare}
              disabled={loading}
            >
              {loading ? (
                <>
                  <CircleNotch className="w-4 h-4 mr-2 animate-spin" />
                  Creating link...
                </>
              ) : (
                <>
                  <ShareNetwork className="w-4 h-4 mr-2" />
                  Generate Share Link
                </>
              )}
            </GlowButton>
          ) : (
            <div className="space-y-3">
              <div className="flex gap-2">
                <div className="flex-1 bg-muted rounded-lg px-3 py-2 text-sm truncate">
                  {shareCode && getShareUrl(shareCode)}
                </div>
                <GlowButton variant="secondary" size="sm" onClick={handleCopy} className="px-3">
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </GlowButton>
              </div>
              
              {"share" in navigator && (
                <GlowButton className="w-full" onClick={handleNativeShare}>
                  <ShareNetwork className="w-4 h-4 mr-2" />
                  Share
                </GlowButton>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
