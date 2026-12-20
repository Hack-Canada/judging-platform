"use client";

import { useEffect, useId, useRef } from "react";
import { Lock, Star } from "lucide-react";

import type { SyncStatus } from "@/lib/judging/use-judging-sync";
import type { JudgingProject } from "@/lib/judging/types";
import { cn } from "@/lib/utils";

const NOTE_PROMPTS = ["Strong demo", "Clear problem", "Tech depth", "Needs polish", "Follow up"];

const NOTES_MIN_PX = 140;

export function notesSyncHint(status: SyncStatus | undefined, pendingNotes: number): string {
  if (status === "offline") return "Offline. Notes are saved on this device until you reconnect.";
  if (status === "pending" && pendingNotes > 0) return "Waiting to sync. Will upload when the connection is stable.";
  if (status === "syncing") return "Saving…";
  return "Saved automatically.";
}

function appendPrompt(notes: string, prompt: string) {
  const trimmed = notes.trimEnd();
  if (!trimmed) return `• ${prompt}`;
  if (trimmed.toLowerCase().includes(prompt.toLowerCase())) return notes;
  return `${trimmed}\n• ${prompt}`;
}

type JudgeNotesPanelProps = {
  project: JudgingProject;
  notes: string;
  onChange: (notes: string) => void;
  syncStatus?: SyncStatus;
  pendingNotesCount?: number;
  rating?: number | null;
  onRate?: (rating: number | null) => void;
};

/** Private notes + optional 1–5 rating for the current project. */
export function JudgeNotesPanel({
  project,
  notes,
  onChange,
  syncStatus,
  pendingNotesCount = 0,
  rating = null,
  onRate,
}: JudgeNotesPanelProps) {
  const textareaId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight + 8, NOTES_MIN_PX)}px`;
  }, [notes, project.id]);

  return (
    <section
      id="j-scorecard"
      aria-labelledby={`${textareaId}-label`}
      className="rounded-[1.5rem] border border-[color:var(--bg-gray-dark)]/65 bg-[var(--bg-white)] p-5 shadow-[0_10px_24px_rgba(15,42,67,0.06)] sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          id={`${textareaId}-label`}
          htmlFor={textareaId}
          className="[font-family:var(--font-figtree)] text-lg font-bold text-[var(--brand-secondary)]"
        >
          Your notes
        </label>
        <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
          <Lock className="size-3" aria-hidden />
          Private to you · {notesSyncHint(syncStatus, pendingNotesCount)}
        </span>
      </div>

      {onRate ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-[var(--text-body)]">
            Rating <span className="font-normal text-[var(--text-tertiary)]">(optional)</span>
          </span>
          <div className="flex items-center" role="radiogroup" aria-label="Optional rating out of 5">
            {[1, 2, 3, 4, 5].map((value) => {
              const filled = rating !== null && value <= rating;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={rating === value}
                  aria-label={`${value} star${value === 1 ? "" : "s"}`}
                  onClick={() => onRate(rating === value ? null : value)}
                  className="flex size-9 items-center justify-center rounded-lg transition-colors hover:bg-[var(--bg-light)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-primary)]"
                >
                  <Star
                    className={cn(
                      "size-5",
                      filled ? "fill-amber-400 text-amber-400" : "text-[var(--bg-gray-dark)]",
                    )}
                    aria-hidden
                  />
                </button>
              );
            })}
          </div>
          {rating !== null ? (
            <button
              type="button"
              onClick={() => onRate(null)}
              className="text-xs text-[var(--text-secondary)] underline underline-offset-2 hover:text-[var(--brand-secondary)]"
            >
              Clear
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Quick note prompts">
        {NOTE_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => onChange(appendPrompt(notes, prompt))}
            className="rounded-full border border-[var(--bg-gray-dark)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[color:var(--brand-primary)]/50 hover:bg-[var(--bg-primary-light)] hover:text-[var(--brand-secondary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-primary)]"
          >
            + {prompt}
          </button>
        ))}
      </div>

      <textarea
        ref={textareaRef}
        id={textareaId}
        value={notes}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`What stood out about ${project.name}? Anything to follow up on?`}
        rows={5}
        className="mt-3 w-full resize-none rounded-xl border border-[var(--bg-gray-dark)] bg-[var(--bg-light)] p-3 text-[15px] leading-relaxed text-[var(--text-body)] placeholder:text-[var(--text-tertiary)] focus-visible:border-[var(--brand-primary)] focus-visible:bg-[var(--bg-white)] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[var(--brand-primary)]/20"
      />
    </section>
  );
}
