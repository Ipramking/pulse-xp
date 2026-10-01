import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Irreversible, so it needs two deliberate steps: type DELETE and re-enter the
 * password (the server re-verifies it, so a stolen session alone can't do this).
 */
export const DeleteAccountDialog = ({ open, onOpenChange }: Props) => {
  const { signOut } = useAuth();
  const [confirmText, setConfirmText] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const reset = () => {
    setConfirmText("");
    setPassword("");
    setError("");
  };

  const handleDelete = async () => {
    setBusy(true);
    setError("");
    try {
      const { data, error: fnError } = await supabase.functions.invoke("delete-account", {
        body: { confirm: "DELETE", password },
      });

      if (fnError) {
        let code = "";
        try {
          code = (await (fnError as { context?: Response }).context?.json())?.error ?? "";
        } catch {
          /* non-JSON error body */
        }
        setError(
          code === "WRONG_PASSWORD"
            ? "That password is incorrect."
            : code === "RATE_LIMIT"
              ? "Too many attempts. Try again in a little while."
              : "Couldn't delete your account. Check your connection and try again.",
        );
        return;
      }
      if (!data?.deleted) {
        setError("Couldn't delete your account. Please try again.");
        return;
      }

      toast.success("Your account and data have been deleted.");
      try {
        await signOut(); // clears the local session and returns to /auth
      } catch {
        window.location.href = "/auth";
      }
    } finally {
      setBusy(false);
    }
  };

  const ready = confirmText === "DELETE" && password.length > 0 && !busy;

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete your account?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently deletes your profile, workouts, XP and rank, streaks, meals, measurements, friendships and
            Gates, plus your uploaded photos. It cannot be undone. You may want to download your data first.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-3">
          <label className="block text-sm">
            <span className="text-muted-foreground">
              Type <strong className="text-foreground">DELETE</strong> to confirm
            </span>
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              autoCapitalize="characters"
              autoComplete="off"
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-sm">
            <span className="text-muted-foreground">Your password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </label>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <button
            onClick={handleDelete}
            disabled={!ready}
            className="inline-flex h-10 items-center justify-center rounded-md bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground transition-colors hover:bg-destructive/90 disabled:opacity-50"
          >
            {busy ? "Deleting..." : "Delete forever"}
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
