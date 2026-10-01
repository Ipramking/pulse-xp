import { useEffect, useRef, useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { CheckCircle, LockKey, WarningCircle } from "@phosphor-icons/react";
import { PulseLogo } from "@/components/pulse/PulseLogo";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlassInput } from "@/components/pulse/GlassInput";
import { GlowButton } from "@/components/pulse/GlowButton";
import { EmailSentCard, EmailSentKind } from "@/components/pulse/auth/EmailSentCard";
import { PasswordChecklist } from "@/components/pulse/auth/PasswordChecklist";
import { isPasswordValid } from "@/lib/passwordRules";
import { supabase } from "@/integrations/supabase/client";
import { authRedirectBase } from "@/lib/site";
import { toast } from "sonner";
import { z } from "zod";

const emailSchema = z.string().trim().email("Please enter a valid email");
const WEAK_PASSWORD = "Use at least 8 characters, with a letter and a number";

type View = "login" | "signup" | "reset" | "update_password" | "check_email";
type Errors = { email?: string; password?: string; confirm?: string; displayName?: string };

/** Turns Supabase's raw error text into something a person can act on. */
const friendlyError = (error: { message?: string; status?: number; code?: string }): string => {
  const msg = error.message ?? "";
  if (error.status === 429 || /rate limit|too many|security purposes/i.test(msg)) {
    return "Too many emails requested. Please wait a few minutes and try again.";
  }
  if (/password should|weak/i.test(msg)) return WEAK_PASSWORD;
  return msg || "Something went wrong. Please try again.";
};

const Auth = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [view, setView] = useState<View>("login");
  const [sentKind, setSentKind] = useState<EmailSentKind>("signup");
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [passwordDone, setPasswordDone] = useState(false);
  // While a password-recovery link is being used we must NOT bounce to /home
  // just because the link also signed the user in.
  const recoveryRef = useRef(false);

  const redirectFrom = () =>
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || "/home";

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));

    // A link that failed (expired / already used) comes back as #error_code=...
    const errorCode = hash.get("error_code");
    if (errorCode) {
      setNotice(
        errorCode === "otp_expired"
          ? "That link has expired or was already used. Enter your email and we'll send a fresh one."
          : "That link didn't work. Enter your email and we'll send a new one.",
      );
      setView("reset");
      window.history.replaceState(null, "", window.location.pathname);
    } else if (params.get("view") === "update_password" || hash.get("type") === "recovery") {
      recoveryRef.current = true;
      setView("update_password");
    }

    if (!recoveryRef.current && !errorCode) {
      // Already signed in: skip this page
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.user && !recoveryRef.current) navigate(redirectFrom(), { replace: true });
      });
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        recoveryRef.current = true;
        setView("update_password");
      } else if ((event === "SIGNED_IN" || event === "TOKEN_REFRESHED") && session?.user && !recoveryRef.current) {
        navigate(redirectFrom(), { replace: true });
      }
    });

    return () => subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per mount; redirectFrom only reads location state
  }, [navigate]);

  const goTo = (next: View) => {
    setView(next);
    setErrors({});
    setNotice(null);
  };

  const validate = (): boolean => {
    const next: Errors = {};

    if (view !== "update_password") {
      const r = emailSchema.safeParse(email);
      if (!r.success) next.email = r.error.errors[0].message;
    }
    if (view === "login" && !password) next.password = "Please enter your password";
    if (view === "signup" && !isPasswordValid(password)) next.password = WEAK_PASSWORD;
    if (view === "update_password") {
      if (!isPasswordValid(password)) next.password = WEAK_PASSWORD;
      else if (password !== confirm) next.confirm = "The two passwords don't match";
    }
    if (view === "signup" && !displayName.trim()) next.displayName = "Please enter your name";

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  // Exact-match name check that works before an account (or session) exists
  const displayNameTaken = async (name: string) => {
    const { data, error } = await supabase.rpc("display_name_available", { p_name: name });
    if (error) {
      console.error("Error checking display name:", error);
      return false;
    }
    return data === false;
  };

  const sendConfirmation = () =>
    supabase.auth.resend({
      type: "signup",
      email: email.trim(),
      options: { emailRedirectTo: `${authRedirectBase()}/auth/confirmed` },
    });

  const sendReset = () =>
    supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${authRedirectBase()}/auth?view=update_password`,
    });

  /** Used by the "Resend" button. Returns an error message, or null on success. */
  const resend = async (): Promise<string | null> => {
    const { error } = sentKind === "signup" ? await sendConfirmation() : await sendReset();
    return error ? friendlyError(error) : null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);

    try {
      if (view === "reset") {
        const { error } = await sendReset();
        if (error) {
          toast.error(friendlyError(error));
        } else {
          setSentKind("reset");
          goTo("check_email");
        }
      } else if (view === "update_password") {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) {
          toast.error(friendlyError(error));
        } else {
          recoveryRef.current = false;
          setPasswordDone(true);
          setTimeout(() => navigate("/home", { replace: true }), 1800);
        }
      } else if (view === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) {
          if (/email not confirmed/i.test(error.message) || error.code === "email_not_confirmed") {
            setSentKind("signup");
            setNotice("Your email isn't confirmed yet. Open the link we sent, or request a new one below.");
            setView("check_email");
          } else if (/invalid login credentials/i.test(error.message)) {
            toast.error("Invalid email or password. Please try again.");
          } else {
            toast.error(friendlyError(error));
          }
          return;
        }
        toast.success("Welcome back!");
        navigate("/home", { replace: true });
      } else {
        // sign up
        if (await displayNameTaken(displayName)) {
          setErrors({ displayName: "This display name is already taken" });
          toast.error("Display name already taken");
          return;
        }

        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${authRedirectBase()}/auth/confirmed`,
            data: { display_name: displayName.trim() },
          },
        });

        if (error) {
          toast.error(/already registered/i.test(error.message) ? "This email is already registered. Try signing in instead." : friendlyError(error));
          return;
        }

        // With email confirmation on, an already-registered address "succeeds" but
        // returns a user with no identities (so attackers can't probe for accounts).
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          toast.error("This email is already registered. Try signing in, or reset your password.");
          return;
        }

        if (!data.session) {
          // Email confirmation is on: they must open the link before signing in
          setSentKind("signup");
          goTo("check_email");
          return;
        }

        toast.success("Welcome to PULSE! Let's set up your preferences.");
        navigate("/onboarding", { replace: true });
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const titles: Record<Exclude<View, "check_email">, { title: string; sub: string }> = {
    login: { title: "Welcome back", sub: "Ready to continue your journey?" },
    signup: { title: "Create account", sub: "Start building your fitness habit" },
    reset: { title: "Forgot your password?", sub: "No problem. Enter your email and we'll send you a link to choose a new one." },
    update_password: { title: "Choose a new password", sub: "Pick something you haven't used before." },
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-background">
      <PageAmbient variant="warm" />

      <div className="mb-8 animate-fade-in">
        <PulseLogo size="lg" />
      </div>

      <GlassCard className="w-full max-w-sm animate-slide-up" glow>
        {notice && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-left text-xs text-amber-700 dark:text-amber-300"
          >
            <WarningCircle className="mt-0.5 h-4 w-4 flex-shrink-0" weight="fill" />
            <span>{notice}</span>
          </div>
        )}

        {view === "check_email" ? (
          <EmailSentCard
            kind={sentKind}
            email={email.trim()}
            onResend={resend}
            onBack={() => goTo(sentKind === "signup" ? "signup" : "login")}
          />
        ) : passwordDone ? (
          <div className="space-y-3 py-4 text-center animate-fade-in">
            <CheckCircle className="mx-auto h-14 w-14 text-emerald-500" weight="fill" />
            <h2 className="text-2xl font-bold">Password updated</h2>
            <p className="text-sm text-muted-foreground">You're signed in. Taking you to your quests...</p>
          </div>
        ) : (
          <>
            {view === "update_password" && (
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15">
                <LockKey className="h-6 w-6 text-primary" weight="duotone" />
              </div>
            )}
            <h2 className="mb-2 text-center text-2xl font-bold">{titles[view].title}</h2>
            <p className="mb-6 text-center text-sm text-muted-foreground">{titles[view].sub}</p>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {view === "signup" && (
                <GlassInput
                  label="Your name"
                  placeholder="Enter your name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  error={errors.displayName}
                  autoComplete="name"
                  maxLength={40}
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
                  inputMode="email"
                />
              )}

              {view !== "reset" && (
                <div className="space-y-2">
                  <GlassInput
                    label={view === "update_password" ? "New password" : "Password"}
                    type="password"
                    placeholder={view === "login" ? "Enter your password" : "Create a password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    error={errors.password}
                    autoComplete={view === "login" ? "current-password" : "new-password"}
                  />
                  {view === "login" && (
                    <div className="text-right">
                      <button
                        type="button"
                        onClick={() => goTo("reset")}
                        className="text-xs text-muted-foreground transition-colors hover:text-primary"
                      >
                        Forgot password?
                      </button>
                    </div>
                  )}
                  {(view === "signup" || view === "update_password") && <PasswordChecklist password={password} />}
                </div>
              )}

              {view === "update_password" && (
                <GlassInput
                  label="Confirm new password"
                  type="password"
                  placeholder="Type it again"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  error={errors.confirm}
                  autoComplete="new-password"
                />
              )}

              <GlowButton type="submit" className="mt-6 w-full" loading={loading}>
                {view === "login"
                  ? "Sign in"
                  : view === "signup"
                    ? "Create account"
                    : view === "update_password"
                      ? "Update password"
                      : "Email me a reset link"}
              </GlowButton>
            </form>

            <div className="mt-6 space-y-2 text-center">
              {view === "reset" ? (
                <button
                  type="button"
                  onClick={() => goTo("login")}
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  Back to sign in
                </button>
              ) : view !== "update_password" ? (
                <button
                  type="button"
                  onClick={() => goTo(view === "login" ? "signup" : "login")}
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  {view === "login" ? "Don't have an account? " : "Already have an account? "}
                  <span className="font-medium text-primary">{view === "login" ? "Sign up" : "Sign in"}</span>
                </button>
              ) : null}
            </div>
          </>
        )}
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
