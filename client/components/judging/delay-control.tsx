"use client";

import { useState } from "react";
import { Clock, Minus, Plus, RotateCcw } from "lucide-react";

import { formatOffsetLabel } from "@/lib/judging/schedule-offset";
import { cn } from "@/lib/utils";

type DelayControlProps = {
  offsetMinutes: number;
  /** Called with the server-confirmed offset after a successful update. */
  onApplied: (minutes: number) => void;
  className?: string;
};

type Patch = { addMinutes: number } | { scheduleOffsetMinutes: number };

async function patchOffset(body: Patch): Promise<number | null> {
  try {
    const res = await fetch("/api/judging-config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { scheduleOffsetMinutes?: number };
    const minutes = Number(data.scheduleOffsetMinutes);
    return Number.isFinite(minutes) ? minutes : null;
  } catch {
    return null;
  }
}

const stepBtn =
  "flex size-8 items-center justify-center rounded-full border border-[var(--bg-gray-dark)] bg-[var(--bg-white)] text-[var(--brand-secondary)] transition-colors hover:bg-[var(--bg-primary-light)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-primary)] disabled:cursor-not-allowed disabled:opacity-40";

/**
 * Lets any judge shift the shared schedule when pitches run behind.
 * Writes the global offset; every judge's desk picks it up within ~10s.
 */
export function DelayControl({ offsetMinutes, onApplied, className }: DelayControlProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function apply(body: Patch) {
    setBusy(true);
    setError(false);
    const next = await patchOffset(body);
    setBusy(false);
    if (next === null) {
      setError(true);
      return;
    }
    onApplied(next);
  }

  const behind = offsetMinutes > 0;

  return (
    <div
      className={cn(
        "rounded-2xl border border-[color:var(--bg-gray-dark)]/65 bg-[var(--bg-white)] p-3",
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <Clock className="size-4 text-[var(--text-primary)]" aria-hidden />
        <span className="text-sm font-semibold text-[var(--brand-secondary)]">Schedule pace</span>
        <span
          className={cn(
            "ml-auto rounded-full px-2 py-0.5 text-xs font-semibold",
            behind ? "bg-amber-500/15 text-amber-700" : "bg-emerald-500/10 text-emerald-700",
          )}
        >
          {formatOffsetLabel(offsetMinutes) ?? "On time"}
        </span>
      </div>
      <div className="mt-2.5 flex items-center gap-2" role="group" aria-label="Adjust event delay">
        <button
          type="button"
          className={stepBtn}
          aria-label="Catch up 5 minutes"
          title="Catch up 5 minutes"
          disabled={busy || offsetMinutes <= 0}
          onClick={() => apply({ addMinutes: -5 })}
        >
          <Minus className="size-4" aria-hidden />
        </button>
        <span className="min-w-14 text-center text-sm tabular-nums text-[var(--text-body)]" aria-live="polite">
          {offsetMinutes} min
        </span>
        <button
          type="button"
          className={stepBtn}
          aria-label="Add 5 minutes of delay"
          title="Add 5 minutes of delay"
          disabled={busy}
          onClick={() => apply({ addMinutes: 5 })}
        >
          <Plus className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-light)] hover:text-[var(--brand-secondary)] disabled:cursor-not-allowed disabled:opacity-40"
          title="Clear delay: back on time"
          disabled={busy || offsetMinutes === 0}
          onClick={() => apply({ scheduleOffsetMinutes: 0 })}
        >
          <RotateCcw className="size-3.5" aria-hidden />
          On time
        </button>
      </div>
      <p className="mt-2 text-xs leading-snug text-[var(--text-secondary)]">
        Shifts every judge desk. Updates in about 10 seconds.
      </p>
      {error ? (
        <p className="mt-1.5 text-xs font-medium text-[var(--text-danger)]" role="alert">
          Couldn&apos;t update the delay. Check your connection and try again.
        </p>
      ) : null}
    </div>
  );
}
