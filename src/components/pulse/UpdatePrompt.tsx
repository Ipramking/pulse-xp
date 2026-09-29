import { useRegisterSW } from "virtual:pwa-register/react";
import { useState, useEffect } from "react";
import { ArrowsClockwise, Sparkle, X, CaretDown, CaretUp } from "@phosphor-icons/react";
import { APP_VERSION, WHATS_NEW, RELEASE_DATE } from "@/lib/version";

export const UpdatePrompt = () => {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r) {
      // Poll for updates every 60 minutes while the app is open
      if (r) {
        setInterval(() => r.update(), 60 * 60 * 1000);
      }
    },
  });

  const [showWhatsNew, setShowWhatsNew] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  // Reset dismissed state whenever a NEW version triggers needRefresh
  useEffect(() => {
    if (needRefresh) setDismissed(false);
  }, [needRefresh]);

  if (!needRefresh || dismissed) return null;

  return (
    // Sits above the bottom nav (z-[55]) but below modals (z-[60])
    <div className="fixed bottom-[72px] left-3 right-3 z-[55] animate-slide-up">
      <div className="rounded-2xl border border-primary/30 bg-background/95 backdrop-blur-xl shadow-2xl shadow-primary/10 overflow-hidden">
        {/* Top bar */}
        <div className="flex items-center gap-3 p-4 pb-3">
          <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center">
            <Sparkle className="w-5 h-5 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm">Update available — v{APP_VERSION}</p>
            <p className="text-xs text-muted-foreground">{RELEASE_DATE} · Tap to install instantly</p>
          </div>
          <button
            onClick={() => setDismissed(true)}
            className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-lg hover:bg-muted active:scale-90 transition-all"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        {/* What's new toggle */}
        <button
          onClick={() => setShowWhatsNew(v => !v)}
          className="w-full flex items-center justify-between px-4 py-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <span>What's new in this update</span>
          {showWhatsNew ? <CaretUp className="w-3.5 h-3.5" /> : <CaretDown className="w-3.5 h-3.5" />}
        </button>

        {showWhatsNew && (
          <ul className="px-4 pb-3 space-y-1.5 animate-fade-in">
            {WHATS_NEW.map((item, i) => (
              <li key={i} className="flex gap-2 text-xs text-muted-foreground">
                <span className="flex-shrink-0 text-primary mt-0.5">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}

        {/* Action buttons */}
        <div className="flex gap-2 p-3 pt-1">
          <button
            onClick={() => updateServiceWorker(true)}
            className="flex-1 flex items-center justify-center gap-2 h-11 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 active:scale-95 transition-all"
          >
            <ArrowsClockwise className="w-4 h-4" />
            Update Now
          </button>
          <button
            onClick={() => setDismissed(true)}
            className="h-11 px-4 rounded-xl border border-border text-sm text-muted-foreground hover:bg-muted active:scale-95 transition-all"
          >
            Later
          </button>
        </div>

        {/* PWA-specific tip */}
        <p className="text-center text-[10px] text-muted-foreground/60 pb-3 px-4">
          📱 PWA users: tap <strong>Update Now</strong> — no reinstall needed
        </p>
      </div>
    </div>
  );
};
