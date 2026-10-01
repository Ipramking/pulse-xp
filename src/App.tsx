import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { ProtectedRoute } from "@/components/pulse/ProtectedRoute";
import { OfflineIndicator } from "@/components/pulse/OfflineIndicator";
import { UpdatePrompt } from "@/components/pulse/UpdatePrompt";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { useSupabaseKeepAlive } from "@/hooks/useSupabaseKeepAlive";
import { useAutoUpdate } from "@/hooks/useAutoUpdate";
import { attachNativePushListeners, isNative } from "@/services/nativePush";
import { NativeUpdateBanner, PushVersionSync } from "@/components/pulse/NativeUpdateBanner";
import { WhatsNewDialog } from "@/components/pulse/WhatsNewDialog";
import { UpdateRewardPrompt } from "@/components/pulse/UpdateRewardPrompt";
import { useTheme } from "next-themes";
import { useEffect, lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, useNavigate, useLocation } from "react-router-dom";
import { CircleNotch } from "@phosphor-icons/react";
import { ErrorBoundary } from "@/components/pulse/ErrorBoundary";
import { requestNativeNotificationPermissions, scheduleDailyWorkoutReminder } from "@/services/nativeApp";
import { App as CapacitorApp } from "@capacitor/app";
// Splash and Auth are the entry funnel every session hits first, so they stay
// in the main chunk. Everything past login is lazy-loaded per route to keep
// the initial bundle small (this was previously a single ~1.5MB chunk).
import Splash from "./pages/Splash";
import Auth from "./pages/Auth";
const Home = lazy(() => import("./pages/Home"));
const WorkoutSession = lazy(() => import("./pages/WorkoutSession"));
const Completion = lazy(() => import("./pages/Completion"));
const Onboarding = lazy(() => import("./pages/Onboarding"));
const Profile = lazy(() => import("./pages/Profile"));
const Progress = lazy(() => import("./pages/Progress"));
const Settings = lazy(() => import("./pages/Settings"));
const Install = lazy(() => import("./pages/Install"));
const History = lazy(() => import("./pages/History"));
const Calendar = lazy(() => import("./pages/Calendar"));
const WorkoutBuilder = lazy(() => import("./pages/WorkoutBuilder"));
const Measurements = lazy(() => import("./pages/Measurements"));
const Social = lazy(() => import("./pages/Social"));
const Diet = lazy(() => import("./pages/Diet"));
const Leaderboard = lazy(() => import("./pages/Leaderboard"));
const SharedWorkout = lazy(() => import("./pages/SharedWorkout"));
const SharedChallenge = lazy(() => import("./pages/SharedChallenge"));
const Offline = lazy(() => import("./pages/Offline"));
const ApkDownload = lazy(() => import("./pages/ApkDownload"));
const Admin = lazy(() => import("./pages/Admin"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));
const Report = lazy(() => import("./pages/Report"));
const GateDetail = lazy(() => import("./pages/GateDetail"));
const EmailConfirmed = lazy(() => import("./pages/EmailConfirmed"));
const NotFound = lazy(() => import("./pages/NotFound"));

const RouteFallback = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <CircleNotch className="w-8 h-8 animate-spin text-primary" />
  </div>
);

const queryClient = new QueryClient();

// Paths that are accessible without a session — never redirect these to /auth
const PUBLIC_PATHS = ["/", "/auth", "/auth/confirmed", "/install", "/offline", "/apk", "/privacy", "/terms"];
const isPublicPath = (path: string) =>
  PUBLIC_PATHS.includes(path) ||
  path.startsWith("/share/") ||
  path.startsWith("/challenge/");

// ─── Theme-color sync ──────────────────────────────────────────────────────────
// Keeps the browser chrome / PWA status-bar color matching the active theme
// (the <meta name="theme-color"> tag doesn't update itself).
const ThemeColorSync = () => {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", resolvedTheme === "dark" ? "#07080f" : "#f7f9fb");
  }, [resolvedTheme]);

  return null;
};

// ─── Offline redirector ───────────────────────────────────────────────────────
const OfflineRedirector = () => {
  const { isOnline } = useNetworkStatus();
  useSupabaseKeepAlive();
  useAutoUpdate(); // hard-reload when a new SW version takes control
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    attachNativePushListeners(); // no-op on web
    requestNativeNotificationPermissions().then(() => scheduleDailyWorkoutReminder());
  }, []);

  useEffect(() => {
    if (!isOnline && location.pathname !== "/offline") {
      navigate("/offline");
    } else if (isOnline && location.pathname === "/offline") {
      navigate(-1);
    }
  }, [isOnline, location.pathname, navigate]);

  return null;
};

// ─── Native hardware back button ──────────────────────────────────────────────
// Default Capacitor behavior exits the app on any back press. Instead: go back
// within the SPA's own history when possible, and only minimize (never kill)
// the app at a screen with nowhere left to go back to.
const NativeBackButtonHandler = () => {
  const navigate = useNavigate();

  useEffect(() => {
    if (!isNative()) return;

    const listenerPromise = CapacitorApp.addListener("backButton", () => {
      const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
      if (idx > 0) {
        navigate(-1);
      } else {
        CapacitorApp.minimizeApp();
      }
    });

    return () => {
      listenerPromise.then((handle) => handle.remove());
    };
  }, [navigate]);

  return null;
};

// ─── Global session watcher ───────────────────────────────────────────────────
// Imperatively redirects to /auth the moment a session expires or is revoked,
// regardless of which page the user is on. This is the safety net that catches
// any edge cases ProtectedRoute might miss (e.g. session expiry mid-session).
const SessionWatcher = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (loading) return; // Don't act while the initial auth check is in flight
    if (!user && !isPublicPath(location.pathname)) {
      // Session expired or was revoked — send to login, remembering where they were
      navigate("/auth", { replace: true, state: { from: location } });
    }
  }, [user, loading, location, navigate]);

  return null;
};

// ─── Routes, keyed by path so a crash on one screen resets on navigation ──────
const AppRoutes = () => {
  const location = useLocation();
  return (
    <ErrorBoundary key={location.pathname}>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<Splash />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/auth/confirmed" element={<EmailConfirmed />} />
          <Route path="/install" element={<Install />} />
          <Route path="/onboarding" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
          <Route path="/home" element={<ProtectedRoute><Home /></ProtectedRoute>} />
          <Route path="/workout/:id" element={<ProtectedRoute><WorkoutSession /></ProtectedRoute>} />
          <Route path="/completion" element={<ProtectedRoute><Completion /></ProtectedRoute>} />
          <Route path="/progress" element={<ProtectedRoute><Progress /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
          <Route path="/history" element={<ProtectedRoute><History /></ProtectedRoute>} />
          <Route path="/calendar" element={<ProtectedRoute><Calendar /></ProtectedRoute>} />
          <Route path="/workout-builder" element={<ProtectedRoute><WorkoutBuilder /></ProtectedRoute>} />
          <Route path="/measurements" element={<ProtectedRoute><Measurements /></ProtectedRoute>} />
          <Route path="/diet" element={<ProtectedRoute><Diet /></ProtectedRoute>} />
          <Route path="/leaderboard" element={<ProtectedRoute><Leaderboard /></ProtectedRoute>} />
          <Route path="/report" element={<ProtectedRoute><Report /></ProtectedRoute>} />
          <Route path="/gate/:id" element={<ProtectedRoute><GateDetail /></ProtectedRoute>} />
          <Route path="/social" element={<ProtectedRoute><Social /></ProtectedRoute>} />
          <Route path="/share/:shareCode" element={<SharedWorkout />} />
          <Route path="/challenge/:shareCode" element={<SharedChallenge />} />
          <Route path="/offline" element={<Offline />} />
          <Route path="/apk" element={<ApkDownload />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/admin" element={<ProtectedRoute><Admin /></ProtectedRoute>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
};

// ─── Password-recovery safety net ────────────────────────────────────────────
// A reset link signs the person in with a short-lived recovery session. If the
// link lands on ANY page other than the new-password form (older app builds
// build their link from a private address Supabase won't redirect to, so it falls
// back to the site's home page), they would end up logged in without ever being
// asked for a new password. Wherever the recovery event arrives, send them to the form.
// Read synchronously at load: supabase-js consumes and clears the link's hash
// shortly after, and its "password recovery" event can fire before React has
// subscribed (events are not replayed), so neither can be relied on alone.
const LANDED_ON_RECOVERY_LINK =
  typeof window !== "undefined" && /[#&]type=recovery(&|$)/.test(window.location.hash);

const RecoveryRedirect = () => {
  const navigate = useNavigate();
  useEffect(() => {
    const goToForm = () => {
      if (!window.location.search.includes("view=update_password")) {
        navigate("/auth?view=update_password", { replace: true });
      }
    };
    if (LANDED_ON_RECOVERY_LINK) goToForm();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") goToForm();
    });
    return () => subscription.unsubscribe();
  }, [navigate]);
  return null;
};

// ─── Route prefetch ──────────────────────────────────────────────────────────
// Every page is its own lazy chunk, downloaded the first time it's opened - on a
// phone that is a visible spinner on each first tap. Once signed in, fetch the
// main tabs quietly while the device is idle so they open instantly.
const RoutePrefetch = () => {
  const { user } = useAuth();
  useEffect(() => {
    if (!user) return;
    const run = () => {
      [
        import("./pages/Progress"),
        import("./pages/Diet"),
        import("./pages/Social"),
        import("./pages/Profile"),
        import("./pages/Leaderboard"),
      ].forEach((p) => p.catch(() => { /* offline: the tap will retry normally */ }));
    };
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(run);
    else setTimeout(run, 2500);
  }, [user]);
  return null;
};

// ─── App ──────────────────────────────────────────────────────────────────────
const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <ThemeColorSync />
          <OfflineRedirector />
          <SessionWatcher />
          <RecoveryRedirect />
          <NativeBackButtonHandler />
          <OfflineIndicator />
          {/* Web/PWA-only: on native, useRegisterSW would register the Workbox
              service worker inside the WebView and risk it intercepting
              cross-origin fetches to Supabase (the exact bug hit on Mystry).
              Native apps update via the Play Store / a new APK instead. */}
          {!isNative() && <UpdatePrompt />}
          {/* Native counterpart: installed APKs never auto-update, so they ask the
              site what the latest release is and announce it; PushVersionSync lets
              the server know this device's version for targeted announcements. */}
          <NativeUpdateBanner />
          <RoutePrefetch />
          <PushVersionSync />
          <WhatsNewDialog />
          <UpdateRewardPrompt />
          <AppRoutes />
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
