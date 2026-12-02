"use client";

import Link from "next/link";
import { CloudOff, Clock, ListChecks, Loader2, Check } from "lucide-react";

import type { PendingSummary } from "@/lib/judging/offline-queue";
import type { JudgingStream } from "@/lib/judging/types";
import type { SyncStatus } from "@/lib/judging/use-judging-sync";
import { cn } from "@/lib/utils";

type Progress = { judged: number; skipped: number; total: number };

type DeskHeaderProps = {
  streams: JudgingStream[];
  activeStreamId: string;
  streamLocked: boolean;
  progressByStream: Record<string, Progress>;
  onSelectStream: (streamId: string) => void;
  doneCount: number;
  totalCount: number;
  syncStatus?: SyncStatus;
  pendingCount?: number;
  pendingSummary?: PendingSummary;
  scheduleOffsetLabel?: string | null;
  /** Mobile only: opens the project queue sheet. */
  onOpenQueue?: () => void;
};

function pendingTooltip(count: number, summary?: PendingSummary): string {
  if (!summary || summary.total !== count) {
    return `${count} item${count === 1 ? "" : "s"} waiting to sync`;
  }
  const parts: string[] = [];
  if (summary.marks > 0) parts.push(`${summary.marks} mark${summary.marks === 1 ? "" : "s"}`);
  if (summary.notesOnly > 0) {
    parts.push(`${summary.notesOnly} note${summary.notesOnly === 1 ? "" : "s"}`);
  }
  return parts.length ? `${parts.join(", ")} waiting to sync` : `${count} items waiting to sync`;
}

export function SyncPill({
  status,
  pendingCount = 0,
  pendingSummary,
}: {
  status: SyncStatus;
  pendingCount?: number;
  pendingSummary?: PendingSummary;
}) {
  const config = {
    synced: { label: "Saved", icon: Check, tone: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700" },
    syncing: { label: "Saving…", icon: Loader2, tone: "border-[color:var(--brand-primary)]/30 bg-[var(--bg-primary-light)] text-[var(--text-primary)]" },
    pending: { label: "Waiting to sync", icon: Clock, tone: "border-amber-500/35 bg-amber-500/10 text-amber-700" },
    offline: { label: "Offline · saved on device", icon: CloudOff, tone: "border-amber-500/35 bg-amber-500/10 text-amber-700" },
  }[status];
  const Icon = config.icon;
  const showCount = (status === "pending" || status === "offline") && pendingCount > 0;

  return (
    <span
      role="status"
      title={pendingCount > 0 ? pendingTooltip(pendingCount, pendingSummary) : config.label}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold",
        config.tone,
      )}
    >
      <Icon className={cn("size-3.5", status === "syncing" && "animate-spin")} aria-hidden />
      <span className="sr-only sm:not-sr-only">
        {config.label}
        {showCount ? ` (${pendingCount})` : null}
      </span>
    </span>
  );
}

export function DeskHeader({
  streams,
  activeStreamId,
  streamLocked,
  progressByStream,
  onSelectStream,
  doneCount,
  totalCount,
  syncStatus,
  pendingCount,
  pendingSummary,
  scheduleOffsetLabel,
  onOpenQueue,
}: DeskHeaderProps) {
  const activeStream = streams.find((s) => s.id === activeStreamId);
  const streamLabel = activeStream?.shortName ?? activeStream?.name ?? "Judging";
  const percent = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
  const canSwitch = !streamLocked && streams.length > 1;

  return (
    <header className="sticky top-0 z-40 border-b border-[color:var(--bg-gray-dark)]/60 bg-white/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1400px] items-center gap-3 px-4 py-3 sm:gap-5 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-5">
          <Link
            href="/"
            className="hidden shrink-0 [font-family:var(--font-fredoka)] text-xl sm:inline font-semibold tracking-[-0.02em] text-[var(--brand-secondary)]"
          >
            Hack<span className="text-[var(--text-primary)]">Canada</span>
          </Link>
          <span aria-hidden className="hidden h-6 w-px bg-[var(--bg-gray-dark)] sm:block" />
          <div className="min-w-0 flex-1">
            <p className="whitespace-nowrap [font-family:var(--font-jetbrains-mono)] text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
              Judge desk
            </p>
            {canSwitch ? (
              <label className="block">
                <span className="sr-only">Judging stream</span>
                <select
                  value={activeStreamId}
                  onChange={(e) => onSelectStream(e.target.value)}
                  className="w-full max-w-[22rem] truncate rounded-lg border border-[var(--bg-gray-dark)] bg-[var(--bg-white)] py-0.5 pl-2 pr-7 text-sm font-semibold text-[var(--brand-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
                >
                  {streams.map((stream) => {
                    const p = progressByStream[stream.id];
                    const count = p && p.total > 0 ? ` · ${p.judged + p.skipped}/${p.total}` : "";
                    return (
                      <option key={stream.id} value={stream.id}>
                        {(stream.shortName ?? stream.name) + count}
                      </option>
                    );
                  })}
                </select>
              </label>
            ) : (
              <p className="truncate text-sm font-semibold text-[var(--brand-secondary)]">
                {streamLabel}
              </p>
            )}
          </div>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <div className="w-44">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-semibold text-[var(--brand-secondary)]">
                {doneCount} of {totalCount} done
              </span>
              <span className="text-[var(--text-secondary)]">{percent}%</span>
            </div>
            <div
              className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--bg-gray)]"
              role="progressbar"
              aria-label="Projects done"
              aria-valuemin={0}
              aria-valuemax={totalCount}
              aria-valuenow={doneCount}
            >
              <div
                className="h-full rounded-full bg-[var(--brand-primary)] transition-[width] duration-500"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {scheduleOffsetLabel ? (
            <span
              className="hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-700 sm:inline-flex"
              title="Organizer schedule delay. Slot times on this desk are shifted."
            >
              <Clock className="size-3.5" aria-hidden />
              {scheduleOffsetLabel}
            </span>
          ) : null}
          {syncStatus ? (
            <SyncPill status={syncStatus} pendingCount={pendingCount} pendingSummary={pendingSummary} />
          ) : null}
          {onOpenQueue ? (
            <button
              type="button"
              onClick={onOpenQueue}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--bg-gray-dark)] bg-[var(--bg-light)] px-3 py-1.5 text-sm font-semibold text-[var(--brand-secondary)] hover:bg-[var(--bg-primary-light)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)] lg:hidden"
            >
              <ListChecks className="size-4" aria-hidden />
              <span className="tabular-nums">
                {doneCount}/{totalCount}
              </span>
              <span className="sr-only">projects done. Open project list</span>
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
