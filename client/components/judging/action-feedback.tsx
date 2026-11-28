"use client";

import { X } from "lucide-react";

type ActionFeedbackProps = {
  message: string;
  detail?: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
};

/** Toast above the decision bar, e.g. "Marked reviewed · Up next: X [Undo]". */
export function ActionFeedback({
  message,
  detail,
  actionLabel,
  onAction,
  onDismiss,
}: ActionFeedbackProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4 sm:bottom-24"
    >
      <div className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl bg-[var(--brand-secondary)] px-4 py-3 text-white shadow-[0_14px_32px_rgba(15,42,67,0.28)]">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{message}</p>
          {detail ? <p className="truncate text-xs text-white/70">{detail}</p> : null}
        </div>
        {actionLabel && onAction ? (
          <button
            type="button"
            onClick={onAction}
            className="rounded-full bg-white/15 px-3 py-1.5 text-sm font-semibold hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {actionLabel}
          </button>
        ) : null}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="flex size-8 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
