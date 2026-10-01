import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle, DeviceMobile, WarningCircle } from "@phosphor-icons/react";
import { PulseLogo } from "@/components/pulse/PulseLogo";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { GlassCard } from "@/components/pulse/GlassCard";
import { GlassInput } from "@/components/pulse/GlassInput";
import { GlowButton } from "@/components/pulse/GlowButton";
import { supabase } from "@/integrations/supabase/client";
import { authRedirectBase } from "@/lib/site";
import { z } from "zod";

type State = "checking" | "confirmed" | "expired";

/**
 * Where the "Confirm my email" link in the signup email lands. Three outcomes:
 *  - confirmed + signed in (web): straight on to setting up their profile
 *  - confirmed, no session here (they tapped the link in a phone browser but signed
 *    up in the app): tell them to go back to the app and sign in
 *  - link expired / already used: let them request a fresh one right here
 */
const EmailConfirmed = () => {
  const navigate = useNavigate();
  const [state, setState] = useState<State>("checking");
  const [signedIn, setSignedIn] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [sending, setSending] = useState(false);
  const [resent, setResent] = useState(false);

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    if (hash.get("error_code") || hash.get("error")) {
      setState("expired");
      window.history.replaceState(null, "", window.location.pathname);
      return;
    }

    let cancelled = false;
    // supabase-js reads the tokens from the link on load; give it a moment, then look
    const timer = setTimeout(async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (cancelled) return;
      setSignedIn(!!session);
      setName((session?.user?.user_metadata?.display_name as string | undefined) ?? "");
      setState("confirmed");
    }, 700);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  const resend = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = z.string().trim().email().safeParse(email);
    if (!parsed.success) {
      setEmailError("Please enter a valid email");
      return;
    }
    setEmailError("");
    setSending(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: parsed.data,
      options: { emailRedirectTo: `${authRedirectBase()}/auth/confirmed` },
    });
    setSending(false);
    if (error) {
      setEmailError(
        error.status === 429 ? "Too many emails requested. Please wait a few minutes." : error.message,
      );
      return;
    }
    setResent(true);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-background">
      <PageAmbient variant="warm" />
      <div className="mb-8 animate-fade-in">
        <PulseLogo size="lg" />
      </div>

      <GlassCard className="w-full max-w-sm animate-slide-up" glow>
        {state === "checking" && (
          <div className="space-y-3 py-6 text-center" role="status">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-primary/20 border-t-primary" />
            <p className="text-sm text-muted-foreground">Confirming your email...</p>
          </div>
        )}

        {state === "confirmed" && (
          <div className="space-y-5 text-center animate-fade-in">
            <CheckCircle className="mx-auto h-16 w-16 animate-scale-in text-emerald-500" weight="fill" />
            <div className="space-y-1">
              <h1 className="text-2xl font-bold">Email confirmed</h1>
              <p className="text-sm text-muted-foreground">
                {signedIn
                  ? `Welcome${name ? `, ${name}` : ""}. Your account is ready - let's set up your quests.`
                  : "Your account is ready. Sign in to start training."}
              </p>
            </div>

            <GlowButton className="w-full" onClick={() => navigate(signedIn ? "/onboarding" : "/auth", { replace: true })}>
              {signedIn ? "Set up my profile" : "Sign in"}
            </GlowButton>

            <div className="flex items-start gap-2.5 rounded-xl bg-muted/50 p-3 text-left text-xs text-muted-foreground">
              <DeviceMobile className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
              <span>Signed up in the Pulse XP app? Head back to the app and sign in with your email and password.</span>
            </div>
          </div>
        )}

        {state === "expired" && (
          <div className="space-y-4 animate-fade-in">
            <div className="space-y-2 text-center">
              <WarningCircle className="mx-auto h-14 w-14 text-amber-500" weight="fill" />
              <h1 className="text-2xl font-bold">This link has expired</h1>
              <p className="text-sm text-muted-foreground">
                Confirmation links work once and expire after a while. Enter your email and we'll send a new one.
              </p>
            </div>

            {resent ? (
              <p className="rounded-xl bg-emerald-500/10 p-3 text-center text-sm text-emerald-600 dark:text-emerald-400" role="status">
                A fresh link is on its way to {email.trim()}. Check your inbox (and spam).
              </p>
            ) : (
              <form onSubmit={resend} className="space-y-4" noValidate>
                <GlassInput
                  label="Email"
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={emailError}
                  autoComplete="email"
                  inputMode="email"
                />
                <GlowButton type="submit" className="w-full" loading={sending}>
                  Send a new link
                </GlowButton>
              </form>
            )}

            <button
              type="button"
              onClick={() => navigate("/auth", { replace: true })}
              className="block w-full text-center text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Back to sign in
            </button>
          </div>
        )}
      </GlassCard>
    </div>
  );
};

export default EmailConfirmed;
