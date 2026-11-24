"use client";

import { passwordProblems, passwordStrength } from "@/lib/auth/password-rules";
import { cn } from "@/lib/utils";

const LABELS = ["Too weak", "Weak", "Fair", "Good", "Strong"] as const;
const COLORS = ["bg-danger", "bg-danger", "bg-warning", "bg-success", "bg-success"] as const;

/** Four-bar strength meter + the first thing to fix. The server applies the same rules (src/lib/auth/password-rules). */
export function PasswordStrength({ password, context = [], id }: { password: string; context?: string[]; id: string }) {
  if (!password) {
    return (
      <p id={id} className="text-caption text-muted-foreground">
        At least 10 characters, mixing upper- and lower-case letters, numbers or symbols.
      </p>
    );
  }
  const score = passwordStrength(password);
  const problem = passwordProblems(password, context)[0];
  return (
    <div id={id} aria-live="polite">
      <div className="flex gap-1" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={cn("h-1.5 flex-1 rounded-full", i <= Math.max(score, 1) ? COLORS[score] : "bg-muted")} />
        ))}
      </div>
      <p className="mt-1 text-caption">
        <span className={cn("font-medium", score >= 3 && !problem ? "text-success" : "text-muted-foreground")}>
          {problem ? LABELS[Math.min(score, 1)] : LABELS[score]}
        </span>
        {problem && <span className="text-muted-foreground"> · {problem}</span>}
      </p>
    </div>
  );
}
