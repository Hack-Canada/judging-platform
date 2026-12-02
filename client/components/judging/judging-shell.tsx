import type { ReactNode } from "react";

// Page frame for the judge desk: portal background + Figtree body text.
export function JudgingShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh w-full bg-[var(--bg-light)] [font-family:var(--font-figtree)] text-[var(--text-body)]">
      {children}
    </div>
  );
}
