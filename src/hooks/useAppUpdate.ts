import { useCallback, useEffect, useState } from "react";
import { App as CapacitorApp } from "@capacitor/app";
import { APP_VERSION, VERSION_URL } from "@/lib/version";
import { compareVersions } from "@/lib/semver";

export interface RemoteVersion {
  version: string;
  minSupported: string;
  releaseDate: string;
  notes: string[];
}

const CHECK_EVERY_MS = 30 * 60 * 1000;

/**
 * Native-app update check. The web build updates itself through its service
 * worker, but an installed APK never does: it only knows what it shipped with.
 * So it asks the website what the latest release is (public/version.json,
 * regenerated on every deploy) on launch and each time it returns to the
 * foreground, at most every 30 minutes.
 */
export function useAppUpdate(enabled: boolean) {
  const [info, setInfo] = useState<RemoteVersion | null>(null);

  const check = useCallback(async (force = false) => {
    try {
      const last = Number(sessionStorage.getItem("pulse_update_checked") || 0);
      if (!force && Date.now() - last < CHECK_EVERY_MS) return;
      sessionStorage.setItem("pulse_update_checked", String(Date.now()));

      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      const res = await fetch(`${VERSION_URL}?t=${Date.now()}`, { cache: "no-store", signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) return;

      const data = await res.json();
      if (typeof data?.version !== "string" || typeof data?.minSupported !== "string") return;
      setInfo({
        version: data.version,
        minSupported: data.minSupported,
        releaseDate: String(data.releaseDate ?? ""),
        notes: Array.isArray(data.notes) ? data.notes.filter((n: unknown) => typeof n === "string") : [],
      });
    } catch {
      // Offline or the site is unreachable: just try again next time
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    check(true);
    const handle = CapacitorApp.addListener("appStateChange", (state) => {
      if (state.isActive) check();
    });
    return () => {
      handle.then((h) => h.remove());
    };
  }, [enabled, check]);

  const available = !!info && compareVersions(info.version, APP_VERSION) > 0;
  const required = !!info && compareVersions(info.minSupported, APP_VERSION) > 0;
  return { info, available, required };
}
