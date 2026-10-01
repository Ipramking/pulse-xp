import { useEffect, useState } from "react";
import { ArrowLeft, EnvelopeSimple, PaperPlaneTilt } from "@phosphor-icons/react";
import { GlowButton } from "@/components/pulse/GlowButton";

export type EmailSentKind = "signup" | "reset";

interface Props {
  kind: EmailSentKind;
  email: string;
  /** Sends the email again. Resolve to an error message string, or null on success. */
  onResend: () => Promise<string | null>;
  onBack: () => void;
}

const COOLDOWN_SECONDS = 60;

const COPY: Record<EmailSentKind, { title: string; lead: string; steps: string[]; back: string }> = {
  signup: {
    title: "Check your email",
    lead: "We sent a confirmation link to",
    steps: [
      "Open the email from Pulse XP",
      "Tap Confirm my email",
      "Come back here and sign in",
    ],
    back: "Use a different email",
  },
  reset: {
    title: "Check your email",
    lead: "If there's an account for",
    steps: [
      "Open the email from Pulse XP",
      "Tap Choose a new password",
      "Set it, and you're back in",
    ],
    back: "Back to sign in",
  },
};

/**
 * Shared "we emailed you" screen for sign-up confirmation and password reset:
 * where the email went, what to do next, a resend button with a cooldown (so it
 * can't be hammered), and a way back if the address was wrong.
 */
export const EmailSentCard = ({ kind, email, onResend, onBack }: Props) => {
  const copy = COPY[kind];
  const [seconds, setSeconds] = useState(COOLDOWN_SECONDS);
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null);

  useEffect(() => {
    if (seconds <= 0) return;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);

  const resend = async () => {
    setSending(true);
    setNote(null);
    const error = await onResend();
    setSending(false);
    if (error) {
      setNote({ text: error, error: true });
    } else {
      setNote({ text: "Sent again. It can take a minute to arrive.", error: false });
      setSeconds(COOLDOWN_SECONDS);
    }
  };

  return (
    <div className="space-y-5 text-center animate-fade-in">
      <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/15">
        <EnvelopeSimple className="h-8 w-8 text-primary" weight="duotone" />
        <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <PaperPlaneTilt className="h-3 w-3" weight="fill" />
        </span>
      </div>

      <div className="space-y-1">
        <h2 className="text-2xl font-bold">{copy.title}</h2>
        <p className="text-sm text-muted-foreground">{copy.lead}</p>
        <p className="break-all text-sm font-semibold text-foreground">{email}</p>
        {kind === "reset" && <p className="text-sm text-muted-foreground">we've sent a link to reset the password.</p>}
      </div>

      <ol className="mx-auto max-w-[16rem] space-y-2 text-left">
        {copy.steps.map((s, i) => (
          <li key={s} className="flex items-center gap-3 text-sm text-muted-foreground">
            <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              {i + 1}
            </span>
            {s}
          </li>
        ))}
      </ol>

      <div className="space-y-2">
        <GlowButton variant="secondary" className="w-full" onClick={resend} loading={sending} disabled={seconds > 0}>
          {seconds > 0 ? `Resend email in ${seconds}s` : "Resend email"}
        </GlowButton>
        {note && (
          <p className={note.error ? "text-xs text-destructive" : "text-xs text-emerald-500"} role="status">
            {note.text}
          </p>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Nothing there? Check your spam or promotions folder - it's sent from Pulse XP.
      </p>

      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {copy.back}
      </button>
    </div>
  );
};
