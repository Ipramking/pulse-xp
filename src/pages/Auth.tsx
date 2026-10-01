import { useState, useEffect } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { PulseLogo } from "@/components/pulse/PulseLogo";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlassInput } from "@/components/pulse/GlassInput";
import { GlowButton } from "@/components/pulse/GlowButton";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { z } from "zod";

const emailSchema = z.string().email("Please enter a valid email");
// Stricter than the server minimum so new accounts start with a decent password
// (existing accounts with shorter passwords can still sign in: the length rule
// is only enforced on signup / password change, not on login).
const passwordSchema = z.string().min(8, "Password must be at least 8 characters");
const loginPasswordSchema = z.string().min(1, "Please enter your password");

const Auth = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [view, setView] = useState<"login" | "signup" | "reset" | "update_password">("login");
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; displayName?: string }>({});

  useEffect(() => {
    // If already authenticated, skip this page and go where they came from (or home)
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || "/home";
        navigate(from, { replace: true });
      }
    });

    // Handle URL params for password reset flow
    const params = new URLSearchParams(window.location.search);
    if (params.get("view") === "update_password") {
      setView("update_password");
    }

    // Listen for magic-link / password-recovery auth events
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        setView("update_password");
      } else if ((event === "SIGNED_IN" || event === "TOKEN_REFRESHED") && session?.user) {
        // Successful login — go to intended destination or home
        const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || "/home";
        navigate(from, { replace: true });
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate, location]);

  const validateForm = () => {
    const newErrors: typeof errors = {};

    // Only validate email for login/signup/reset (not update_password if implied)
    if (view !== "update_password") {
      const emailResult = emailSchema.safeParse(email);
      if (!emailResult.success) {
        newErrors.email = emailResult.error.errors[0].message;
      }
    }

    if (view !== "reset") {
      const passwordResult = (view === "login" ? loginPasswordSchema : passwordSchema).safeParse(password);
      if (!passwordResult.success) {
        newErrors.password = passwordResult.error.errors[0].message;
      }
    }

    if (view === "signup" && !displayName.trim()) {
      newErrors.displayName = "Please enter your name";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const checkDisplayName = async (name: string) => {
    // Server-side exact check that works before the account (and any session)
    // exists: the old direct query was blocked by RLS for logged-out users, so it
    // always said "available".
    const { data, error } = await supabase.rpc("display_name_available", { p_name: name });

    if (error) {
      console.error("Error checking display name:", error);
      return false;
    }

    return data === false;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    setLoading(true);

    try {
      if (view === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth?view=update_password`,
        });

        if (error) {
          toast.error(error.message);
        } else {
          toast.success("Check your email for the password reset link!");
          setView("login");
        }
      } else if (view === "update_password") {
        // Update user's password
        const { error } = await supabase.auth.updateUser({ password: password });

        if (error) {
          toast.error(error.message);
        } else {
          toast.success("Password updated successfully! Logging you in...");
          navigate("/home", { replace: true });
        }
      } else if (view === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) {
          if (error.message.includes("Invalid login credentials")) {
            toast.error("Invalid email or password. Please try again.");
          } else {
            toast.error(error.message);
          }
          return;
        }

        toast.success("Welcome back!");
        navigate("/home", { replace: true });
      } else {
        // Check availability
        const exists = await checkDisplayName(displayName);
        if (exists) {
          setErrors({ ...errors, displayName: "This display name is already taken" });
          toast.error("Display name already taken");
          setLoading(false);
          return;
        }

        const redirectUrl = `${window.location.origin}/`;

        const { data: signUpData, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: redirectUrl,
            data: {
              display_name: displayName,
            },
          },
        });

        if (error) {
          if (error.message.includes("already registered")) {
            toast.error("This email is already registered. Try logging in instead.");
          } else {
            toast.error(error.message);
          }
          return;
        }

        // With email confirmation switched on no session comes back yet: the
        // user has to open the link we emailed them first.
        if (!signUpData.session) {
          toast.success("Check your email to confirm your account, then log in.");
          setView("login");
          return;
        }

        toast.success("Welcome to PULSE! Let's set up your preferences.");
        navigate("/onboarding", { replace: true });
      }
    } catch (error) {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-background">
      <PageAmbient variant="warm" />

      {/* Logo */}
      <div className="mb-8 animate-fade-in">
        <PulseLogo size="lg" />
      </div>

      {/* Auth Card */}
      <GlassCard className="w-full max-w-sm animate-slide-up" glow>
        <h2 className="text-2xl font-bold text-center mb-2">
          {view === "login" ? "Welcome back" : view === "signup" ? "Create account" : view === "reset" ? "Reset Password" : "Set New Password"}
        </h2>
        <p className="text-muted-foreground text-center text-sm mb-6">
          {view === "login"
            ? "Ready to continue your journey?"
            : view === "signup"
              ? "Start building your fitness habit"
              : view === "reset"
                ? "Enter your email to receive reset instructions"
                : "Enter your new password below"}
        </p>


        <form onSubmit={handleSubmit} className="space-y-4">
          {view === "signup" && (
            <GlassInput
              label="Your name"
              placeholder="Enter your name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              error={errors.displayName}
              autoComplete="name"
            />
          )}

          {view !== "update_password" && (
            <GlassInput
              label="Email"
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              autoComplete="email"
            />
          )}

          {view !== "reset" && (
            <div className="space-y-1">
              <GlassInput
                label="Password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={errors.password}
                autoComplete={view === "login" ? "current-password" : "new-password"}
              />
              {view === "login" && (
                <div className="text-right">
                  <button
                    type="button"
                    onClick={() => setView("reset")}
                    className="text-xs text-muted-foreground hover:text-primary transition-colors"
                  >
                    Forgot password?
                  </button>
                </div>
              )}
            </div>
          )}

          <GlowButton
            type="submit"
            className="w-full mt-6"
            loading={loading}
          >
            {view === "login"
              ? "Sign in"
              : view === "signup"
                ? "Create account"
                : view === "update_password"
                  ? "Update Password"
                  : "Send Reset Link"}
          </GlowButton>
        </form>

        <div className="mt-6 text-center space-y-2">
          {view === "reset" ? (
            <button
              type="button"
              onClick={() => {
                setView("login");
                setErrors({});
              }}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              Back to Sign in
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setView(view === "login" ? "signup" : "login");
                setErrors({});
              }}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              {view === "login" ? "Don't have an account? " : "Already have an account? "}
              <span className="text-primary font-medium">
                {view === "login" ? "Sign up" : "Sign in"}
              </span>
            </button>
          )}
        </div>
      </GlassCard>

      <p className="mt-6 max-w-sm text-center text-xs text-muted-foreground">
        {view === "signup" ? "By creating an account you agree to our " : "By using Pulse XP you agree to our "}
        <Link to="/terms" className="underline underline-offset-2 hover:text-foreground">Terms</Link>
        {" and "}
        <Link to="/privacy" className="underline underline-offset-2 hover:text-foreground">Privacy Policy</Link>.
      </p>
    </div>
  );
};

export default Auth;
