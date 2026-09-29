import { useState, useEffect, useCallback } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { CircleNotch } from "@phosphor-icons/react";

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute = ({ children }: ProtectedRouteProps) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [checkingOnboarding, setCheckingOnboarding] = useState(true);
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean | null>(null);

  const checkOnboarding = useCallback(async () => {
    if (!user) {
      setCheckingOnboarding(false);
      return;
    }

    // Check if user just completed onboarding (bypass DB check)
    const justCompleted = sessionStorage.getItem("just_completed_onboarding");
    if (justCompleted) {
      sessionStorage.removeItem("just_completed_onboarding");
      setOnboardingCompleted(true);
      setCheckingOnboarding(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("onboarding_completed")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) {
        console.error("Error checking onboarding:", error);
        // If check fails due to network, don't force onboarding redirect
        // instead, assume completed to avoid the reload-purgatory loop
        setOnboardingCompleted(true);
      } else {
        setOnboardingCompleted(data?.onboarding_completed ?? false);
      }
    } catch (err) {
      console.error("Unexpected error checking onboarding:", err);
      setOnboardingCompleted(true);
    }
    setCheckingOnboarding(false);
  }, [user]);

  // Re-check onboarding when route changes (especially after completing onboarding)
  useEffect(() => {
    if (!loading && user) {
      setCheckingOnboarding(true);
      checkOnboarding();
    } else if (!loading) {
      setCheckingOnboarding(false);
    }
  }, [user, loading, location.pathname, checkOnboarding]);

  if (loading || checkingOnboarding) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <CircleNotch className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  // Redirect to onboarding if not completed and not already on onboarding page
  if (onboardingCompleted === false && location.pathname !== "/onboarding") {
    return <Navigate to="/onboarding" replace />;
  }

  return <>{children}</>;
};
