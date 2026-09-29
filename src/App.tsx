import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/pulse/ProtectedRoute";
import { OfflineIndicator } from "@/components/pulse/OfflineIndicator";
import { UpdatePrompt } from "@/components/pulse/UpdatePrompt";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { useSupabaseKeepAlive } from "@/hooks/useSupabaseKeepAlive";
import { useAutoUpdate } from "@/hooks/useAutoUpdate";
import { attachNativePushListeners, isNative } from "@/services/nativePush";
import { useTheme } from "next-themes";
import { useEffect } from "react";
import { BrowserRouter, Routes, Route, useNavigate, useLocation } from "react-router-dom";
import Splash from "./pages/Splash";
import Auth from "./pages/Auth";
import Home from "./pages/Home";
import WorkoutSession from "./pages/WorkoutSession";
import Completion from "./pages/Completion";
import Onboarding from "./pages/Onboarding";
import Profile from "./pages/Profile";
import Progress from "./pages/Progress";
import Settings from "./pages/Settings";
import Install from "./pages/Install";
import History from "./pages/History";
import Calendar from "./pages/Calendar";
import WorkoutBuilder from "./pages/WorkoutBuilder";
import Measurements from "./pages/Measurements";
import Social from "./pages/Social";
import Diet from "./pages/Diet";
import Leaderboard from "./pages/Leaderboard";
import SharedWorkout from "./pages/SharedWorkout";
import SharedChallenge from "./pages/SharedChallenge";
import Offline from "./pages/Offline";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

// Paths that are accessible without a session — never redirect these to /auth
const PUBLIC_PATHS = ["/", "/auth", "/install", "/offline"];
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
          <OfflineIndicator />
          {/* Web/PWA-only: on native, useRegisterSW would register the Workbox
              service worker inside the WebView and risk it intercepting
              cross-origin fetches to Supabase (the exact bug hit on Mystry).
              Native apps update via the Play Store / a new APK instead. */}
          {!isNative() && <UpdatePrompt />}
          <Routes>
            <Route path="/" element={<Splash />} />
            <Route path="/auth" element={<Auth />} />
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
            <Route path="/social" element={<ProtectedRoute><Social /></ProtectedRoute>} />
            <Route path="/share/:shareCode" element={<SharedWorkout />} />
            <Route path="/challenge/:shareCode" element={<SharedChallenge />} />
            <Route path="/offline" element={<Offline />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
