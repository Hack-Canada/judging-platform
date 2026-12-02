"use client";

import { RefreshCw } from "lucide-react";

type JudgingErrorScreenProps = {
  message?: string;
};

export function JudgingErrorScreen({
  message = "Could not load judging data. Check your connection and try again.",
}: JudgingErrorScreenProps) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 py-24 text-center">
      <div className="w-full max-w-md rounded-[1.5rem] border border-[color:var(--bg-gray-dark)]/65 bg-[var(--bg-white)] p-8 shadow-[0_10px_24px_rgba(15,42,67,0.06)]">
        <p className="[font-family:var(--font-jetbrains-mono)] text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-primary)]">
          Judge desk
        </p>
        <h1 className="mt-1 text-2xl font-black text-[var(--brand-secondary)]">
          Couldn&apos;t load the schedule
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">{message}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--brand-secondary)] px-5 text-sm font-semibold text-white hover:bg-[#0a1f33] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
        >
          <RefreshCw className="size-4" aria-hidden />
          Try again
        </button>
      </div>
    </div>
  );
}
