import { useEffect } from "react";

/**
 * Automatically hard-reloads the page whenever a new service worker takes
 * control (i.e. after a fresh deployment is downloaded in the background).
 *
 * Flow:
 *  1. You deploy a new version to Vercel
 *  2. The service worker fetches the update silently in the background
 *  3. sw.js calls self.skipWaiting() → new SW activates immediately
 *  4. Browser fires "controllerchange" → this hook reloads the page
 *  5. Both PWA and web users are now on the latest version automatically
 *
 * The `reloading` flag prevents an infinite reload loop.
 * Workout session progress is preserved because it's stored in localStorage.
 */
export const useAutoUpdate = () => {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    let reloading = false;

    const handleControllerChange = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", handleControllerChange);
    };
  }, []);
};
