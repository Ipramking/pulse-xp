import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Safety net: never hang in loading state longer than 8 s
    const loadingTimeout = setTimeout(() => setLoading(false), 8000);

    // ── 1. Subscribe to every auth state change ──────────────────────────────
    // Covers: initial load, token refresh, sign-in, sign-out, tab focus, etc.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, newSession) => {
        setSession(newSession);
        setUser(newSession?.user ?? null);
        setLoading(false);
        clearTimeout(loadingTimeout);

        // Auto-save timezone on first sign-in
        if (event === "SIGNED_IN" && newSession?.user) {
          const userId = newSession.user.id;
          setTimeout(() => {
            const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
            supabase
              .from("profiles")
              .update({ timezone })
              .eq("user_id", userId)
              .then(() => {});
          }, 0);
        }
      }
    );

    // ── 2. Immediately restore any persisted session on every app open ────────
    // getSession() automatically uses the stored refresh token to get a fresh
    // access token if the old one has expired — this is the key "stay logged in"
    // mechanism for users returning to the app.
    supabase.auth.getSession().then(({ data: { session: persisted } }) => {
      setSession(persisted);
      setUser(persisted?.user ?? null);
      setLoading(false);
      clearTimeout(loadingTimeout);
    });

    // ── 3. Re-validate session when the app comes back to the foreground ──────
    // This is the critical piece for PWA/mobile: when the app is backgrounded
    // for a long time and then reopened, the access token may have expired.
    // Calling getSession() on visibility change triggers a silent token refresh
    // using the stored refresh token — keeping the user signed in.
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        supabase.auth.getSession().then(({ data: { session: refreshed } }) => {
          // Only update state if session actually changed (avoids unnecessary re-renders)
          setSession(prev => {
            const prevToken = prev?.access_token;
            const newToken = refreshed?.access_token;
            if (prevToken !== newToken) {
              setUser(refreshed?.user ?? null);
              return refreshed;
            }
            return prev;
          });
        });
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    // ── 4. Also refresh on window focus (desktop browser tab switching) ───────
    const handleFocus = () => {
      supabase.auth.getSession().then(() => {}); // Supabase updates state via listener
    };
    window.addEventListener("focus", handleFocus);

    return () => {
      subscription.unsubscribe();
      clearTimeout(loadingTimeout);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);

    // supabase.auth.signOut() removes its own token through the storage adapter.
    // We only need to clear app-level localStorage keys.
    const keysToRemove = Object.keys(localStorage).filter(
      (k) =>
        !k.startsWith("pulse_daily_goals_") &&
        !k.startsWith("supabase_last_ping")
    );
    keysToRemove.forEach((k) => localStorage.removeItem(k));
    sessionStorage.clear();

    window.location.href = "/auth";
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components -- exports a helper next to the component; only affects dev hot-reload
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) throw new Error("useAuth must be used within an AuthProvider");
  return context;
};
