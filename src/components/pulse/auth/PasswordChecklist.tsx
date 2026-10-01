import { Check, Circle } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

export interface PasswordChecks {
  length: boolean;
  letter: boolean;
  number: boolean;
}

/** Same rules the Supabase dashboard enforces ("Letters and digits", min 8). */
export const checkPassword = (pw: string): PasswordChecks => ({
  length: pw.length >= 8,
  letter: /[A-Za-z]/.test(pw),
  number: /[0-9]/.test(pw),
});

export const isPasswordValid = (pw: string): boolean => {
  const c = checkPassword(pw);
  return c.length && c.letter && c.number;
};

/** Live checklist + strength bar so people see what's missing before they submit. */
export const PasswordChecklist = ({ password }: { password: string }) => {
  if (!password) return null;
  const c = checkPassword(password);
  const met = [c.length, c.letter, c.number].filter(Boolean).length;
  // A longer password is stronger even when all three basics are met
  const bonus = password.length >= 12 && /[^A-Za-z0-9]/.test(password) ? 1 : 0;
  const level = Math.min(4, met + bonus);
  const labels = ["", "Weak", "Fair", "Good", "Strong"];
  const colors = ["bg-muted", "bg-rose-400", "bg-amber-400", "bg-emerald-400", "bg-emerald-500"];

  return (
    <div className="space-y-2 animate-fade-in" aria-live="polite">
      <div className="flex items-center gap-2">
        <div className="flex flex-1 gap-1">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className={cn("h-1.5 flex-1 rounded-full transition-colors duration-300", i <= level ? colors[level] : "bg-muted")}
            />
          ))}
        </div>
        <span className="w-12 text-right text-[11px] font-medium text-muted-foreground">{labels[level]}</span>
      </div>
      <ul className="grid grid-cols-1 gap-1">
        {[
          { ok: c.length, text: "At least 8 characters" },
          { ok: c.letter, text: "A letter" },
          { ok: c.number, text: "A number" },
        ].map((r) => (
          <li
            key={r.text}
            className={cn(
              "flex items-center gap-2 text-xs transition-colors",
              r.ok ? "text-emerald-500" : "text-muted-foreground",
            )}
          >
            {r.ok ? <Check className="h-3.5 w-3.5" weight="bold" /> : <Circle className="h-3.5 w-3.5" />}
            {r.text}
          </li>
        ))}
      </ul>
    </div>
  );
};
