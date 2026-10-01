import { useEffect, useState } from "react";
import { Sparkle } from "@phosphor-icons/react";
import { useAuth } from "@/hooks/useAuth";
import { APP_VERSION, WHATS_NEW } from "@/lib/version";
import {
  AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const KEY = "pulse_last_seen_version";

/**
 * Shown once, right after the app has been updated: "you're now on vX, here's
 * what changed". Brand-new installs just record the version silently (nothing
 * has "changed" for them).
 */
export const WhatsNewDialog = () => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    try {
      const seen = localStorage.getItem(KEY);
      if (seen === APP_VERSION) return;
      localStorage.setItem(KEY, APP_VERSION);
      if (seen) setOpen(true); // had a previous version -> this is an update
    } catch {
      /* storage unavailable */
    }
  }, [user]);

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <Sparkle className="h-5 w-5 text-primary" />
            Updated to v{APP_VERSION}
          </AlertDialogTitle>
          <AlertDialogDescription>Here's what's new:</AlertDialogDescription>
        </AlertDialogHeader>
        <ul className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
          {WHATS_NEW.slice(0, 8).map((item, i) => (
            <li key={i} className="flex gap-2 text-sm text-muted-foreground">
              <span className="mt-0.5 flex-shrink-0 text-primary">•</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <AlertDialogFooter>
          <AlertDialogAction>Got it</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
