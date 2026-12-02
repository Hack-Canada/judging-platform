"use client";

import { Check, RotateCcw, SkipForward, Trophy } from "lucide-react";

import type { SkipReason } from "@/lib/judging/types";
import { cn } from "@/lib/utils";

const REASONS: { id: SkipReason; label: string }[] = [
  { id: "absent", label: "Team absent" },
  { id: "not_ready", label: "Not ready" },
  { id: "wrong_track", label: "Wrong track" },
];

type DecisionBarProps = {
  projectName: string;
  isJudged: boolean;
  isSkipped: boolean;
  isWinner: boolean;
  onReviewed: () => void;
  onStartSkip: () => void;
  onUnmark: () => void;
  onToggleWinner: () => void;
  /** Skip flow: when set, the bar asks for an optional reason. */
  skipping: boolean;
  skipReason: SkipReason | null;
  onSkipReason: (reason: SkipReason | null) => void;
  onConfirmSkip: () => void;
  onCancelSkip: () => void;
};

const btn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)] sm:px-5";
const primary = `${btn} bg-[var(--brand-secondary)] text-white hover:bg-[#0a1f33]`;
const secondary = `${btn} border border-[var(--bg-gray-dark)] bg-[var(--bg-white)] text-[var(--brand-secondary)] hover:bg-[var(--bg-light)]`;

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="hidden rounded border border-current/25 px-1 font-mono text-[10px] leading-4 opacity-60 lg:inline">
      {children}
    </kbd>
  );
}

/** The one place a judge makes a call on the current project. */
export function DecisionBar(props: DecisionBarProps) {
  const {
    projectName,
    isJudged,
    isSkipped,
    isWinner,
    onReviewed,
    onStartSkip,
    onUnmark,
    onToggleWinner,
    skipping,
    skipReason,
    onSkipReason,
    onConfirmSkip,
    onCancelSkip,
  } = props;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[color:var(--bg-gray-dark)]/60 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        {skipping ? (
          <>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[var(--brand-secondary)]">
                Skip {projectName}?
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Skip reason (optional)">
                {REASONS.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={skipReason === id}
                    onClick={() => onSkipReason(skipReason === id ? null : id)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-primary)]",
                      skipReason === id
                        ? "border-[var(--brand-secondary)] bg-[var(--brand-secondary)] text-white"
                        : "border-[var(--bg-gray-dark)] text-[var(--text-secondary)] hover:bg-[var(--bg-light)]",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <button type="button" className={secondary} onClick={onCancelSkip}>
                Cancel
              </button>
              <button type="button" className={primary} onClick={onConfirmSkip}>
                Confirm skip
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="hidden min-w-0 truncate text-sm text-[var(--text-secondary)] sm:block">
              {isJudged ? (
                <>
                  <span className="font-semibold text-[var(--brand-secondary)]">{projectName}</span>{" "}
                  is {isSkipped ? "skipped" : "reviewed"}.
                </>
              ) : (
                <>
                  Judging{" "}
                  <span className="font-semibold text-[var(--brand-secondary)]">{projectName}</span>
                </>
              )}
              <span className="ml-3 hidden text-xs text-[var(--text-tertiary)] xl:inline">
                ← → to browse
              </span>
            </p>
            <div className="grid grid-cols-3 gap-2 sm:flex sm:shrink-0">
              <button
                type="button"
                className={cn(
                  secondary,
                  isWinner && "border-amber-400 bg-amber-50 text-amber-800 hover:bg-amber-100",
                )}
                aria-pressed={isWinner}
                onClick={onToggleWinner}
              >
                <Trophy className={cn("size-4", isWinner && "fill-amber-400 text-amber-500")} aria-hidden />
                <span className="hidden sm:inline">{isWinner ? "Winner pick" : "Pick winner"}</span>
                <span className="sm:hidden">Winner</span>
                <Kbd>W</Kbd>
              </button>
              {isJudged ? (
                <button type="button" className={cn(secondary, "col-span-2")} onClick={onUnmark}>
                  <RotateCcw className="size-4" aria-hidden />
                  Undo {isSkipped ? "skip" : "review"}
                  <Kbd>U</Kbd>
                </button>
              ) : (
                <>
                  <button type="button" className={secondary} onClick={onStartSkip}>
                    <SkipForward className="size-4" aria-hidden />
                    Skip
                    <Kbd>S</Kbd>
                  </button>
                  <button type="button" className={primary} onClick={onReviewed}>
                    <Check className="size-4" strokeWidth={3} aria-hidden />
                    <span className="hidden sm:inline">Mark reviewed</span>
                    <span className="sm:hidden">Reviewed</span>
                    <Kbd>J</Kbd>
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
