import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowsClockwise, CaretDown, CaretUp, Sparkle, X } from "@phosphor-icons/react";
import { useAppUpdate, type RemoteVersion } from "@/hooks/useAppUpdate";
import { useAuth } from "@/hooks/useAuth";
import { APP_VERSION } from "@/lib/version";
import { isNative, registerNativePush } from "@/services/nativePush";

const DISMISS_KEY = "pulse_update_dismissed";

/**
 * Installed-APK update announcement. Optional updates show a dismissible banner
 * (re-shown for each newer release); a build below the minimum supported version
 * gets a blocking "update required" screen. Tapping Update opens /apk, which
 * hands the download to the system browser.
 */
export const NativeUpdateBanner = () => {
  const native = isNative();
  const { info, available, required } = useAppUpdate(native);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [dismissedFor, setDismissedFor] = useState<string | null>(() => {
    try {
      return localStorage.getItem(DISMISS_KEY);
    } catch {
      return null;
    }
  });

  if (!native || !available || !info) return null;
  if (pathname === "/apk" || pathname === "/auth") return null;
  if (!required && dismissedFor === info.version) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, info.version);
    } catch {
      /* storage unavailable */
    }
    setDismissedFor(info.version);
  };

  return (
    <UpdateBannerView
      info={info}
      required={required}
      onUpdate={() => navigate("/apk")}
      onDismiss={dismiss}
    />
  );
};

interface ViewProps {
  info: RemoteVersion;
  required: boolean;
  onUpdate: () => void;
  onDismiss: () => void;
}

/** Presentational half: no hooks that touch the platform, so it can be previewed anywhere. */
export const UpdateBannerView = ({ info, required, onUpdate, onDismiss }: ViewProps) => {
  const [showNotes, setShowNotes] = useState(false);

  if (required) {
    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/95 backdrop-blur-sm p-6">
        <div className="w-full max-w-sm rounded-2xl border border-primary/30 bg-background p-6 text-center shadow-2xl">
          <ArrowsClockwise className="mx-auto mb-3 h-10 w-10 text-primary" />
          <h2 className="text-lg font-bold">Update required</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            This version (v{APP_VERSION}) is no longer supported. Install v{info.version} to keep training and earning XP.
          </p>
          <button
            onClick={onUpdate}
            className="mt-5 h-11 w-full rounded-xl bg-primary font-semibold text-primary-foreground active:scale-95 transition-all"
          >
            Update now
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed bottom-[72px] left-3 right-3 z-[55] animate-slide-up">
      <div className="overflow-hidden rounded-2xl border border-primary/30 bg-background/95 shadow-2xl shadow-primary/10 backdrop-blur-xl">
        <div className="flex items-center gap-3 p-4 pb-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-primary/15">
            <Sparkle className="h-5 w-5 text-primary" />
          </div>
          <button className="min-w-0 flex-1 text-left" onClick={onUpdate}>
            <p className="text-sm font-semibold">New version available - v{info.version}</p>
            <p className="text-xs text-muted-foreground">You have v{APP_VERSION}. Tap to update.</p>
          </button>
          <button
            onClick={onDismiss}
            className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg hover:bg-muted active:scale-90 transition-all"
            aria-label="Dismiss"
          >
            <X className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>

        {info.notes.length > 0 && (
          <>
            <button
              onClick={() => setShowNotes((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <span>What's new</span>
              {showNotes ? <CaretUp className="h-3.5 w-3.5" /> : <CaretDown className="h-3.5 w-3.5" />}
            </button>
            {showNotes && (
              <ul className="space-y-1.5 px-4 pb-3 animate-fade-in">
                {info.notes.slice(0, 5).map((n, i) => (
                  <li key={i} className="flex gap-2 text-xs text-muted-foreground">
                    <span className="mt-0.5 flex-shrink-0 text-primary">•</span>
                    <span>{n}</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        <div className="p-3 pt-1">
          <button
            onClick={onUpdate}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:opacity-90 active:scale-95 transition-all"
          >
            <ArrowsClockwise className="h-4 w-4" />
            Update
          </button>
        </div>
      </div>
    </div>
  );
};

/**
 * Tells the server which app version this device runs, so release announcements
 * only go to devices that are actually behind. Re-registers the push token once
 * per launch (its upsert records APP_VERSION); never prompts for permission.
 */
export const PushVersionSync = () => {
  const { user } = useAuth();
  const done = useRef(false);

  useEffect(() => {
    if (!user || done.current || !isNative()) return;
    if (localStorage.getItem("pushNotificationsEnabled") !== "true") return;
    done.current = true;
    registerNativePush(user.id).catch(() => {
      /* best effort */
    });
  }, [user]);

  return null;
};
