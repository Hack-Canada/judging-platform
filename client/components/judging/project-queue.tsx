"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Search, SkipForward, Trophy } from "lucide-react";

import { formatSlotTime, isValidRoom, resolveSlotRoom } from "@/lib/judging/format";
import type { JudgingProject, JudgingSlotWithStatus } from "@/lib/judging/types";
import { cn } from "@/lib/utils";

type Filter = "todo" | "done" | "all";

type ProjectQueueProps = {
  slots: JudgingSlotWithStatus[];
  projects: JudgingProject[];
  activeProjectId: string;
  judgedIds: Set<string>;
  skippedIds: Set<string>;
  winnerIds: Set<string>;
  onSelect: (projectId: string) => void;
  scheduleApproximate?: boolean;
  className?: string;
};

type Row = {
  slot: JudgingSlotWithStatus;
  project: JudgingProject;
};

/**
 * The judge's navigation: every project in this stream in pitch order, with
 * a search box and To judge / Done / All filters. Selecting a row opens it.
 */
export function ProjectQueue({
  slots,
  projects,
  activeProjectId,
  judgedIds,
  skippedIds,
  winnerIds,
  onSelect,
  scheduleApproximate,
  className,
}: ProjectQueueProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("todo");
  const activeRef = useRef<HTMLButtonElement>(null);

  // One row per project (a project can hold several slots; show its first).
  const rows = useMemo<Row[]>(() => {
    const byId = new Map(projects.map((p) => [p.id, p]));
    const seen = new Set<string>();
    const out: Row[] = [];
    for (const slot of slots) {
      if (seen.has(slot.projectId)) continue;
      const project = byId.get(slot.projectId);
      if (!project) continue;
      seen.add(slot.projectId);
      out.push({ slot, project });
    }
    return out;
  }, [slots, projects]);

  const doneCount = rows.filter((r) => judgedIds.has(r.project.id)).length;
  const counts: Record<Filter, number> = {
    todo: rows.length - doneCount,
    done: doneCount,
    all: rows.length,
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(({ project }) => {
      const done = judgedIds.has(project.id);
      if (filter === "todo" && done) return false;
      if (filter === "done" && !done) return false;
      if (!q) return true;
      return (
        project.name.toLowerCase().includes(q) ||
        project.members.some((m) => m.toLowerCase().includes(q))
      );
    });
  }, [rows, query, filter, judgedIds]);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest" });
  }, [activeProjectId]);

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="space-y-3 pb-3">
        <label className="relative block">
          <span className="sr-only">Search projects</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--text-tertiary)]"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search project or member"
            className="h-10 w-full rounded-xl border border-[var(--bg-gray-dark)] bg-[var(--bg-white)] pl-9 pr-3 text-sm text-[var(--text-body)] placeholder:text-[var(--text-tertiary)] focus-visible:border-[var(--brand-primary)] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[var(--brand-primary)]/20"
          />
        </label>
        <div
          role="tablist"
          aria-label="Filter projects"
          className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-gray)] p-1"
        >
          {(
            [
              ["todo", "To judge"],
              ["done", "Done"],
              ["all", "All"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filter === value}
              onClick={() => setFilter(value)}
              className={cn(
                "rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-primary)]",
                filter === value
                  ? "bg-[var(--bg-white)] text-[var(--brand-secondary)] shadow-sm"
                  : "text-[var(--text-secondary)] hover:text-[var(--brand-secondary)]",
              )}
            >
              {label} <span className="tabular-nums opacity-60">{counts[value]}</span>
            </button>
          ))}
        </div>
        {scheduleApproximate ? (
          <p className="text-xs leading-snug text-[var(--text-secondary)]">
            Times are approximate. Go by the order of this list.
          </p>
        ) : null}
      </div>

      <ol className="-mx-1 min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-1 pb-2">
        {visible.length === 0 ? (
          <li className="rounded-xl border border-dashed border-[var(--bg-gray-dark)] p-4 text-center text-sm text-[var(--text-secondary)]">
            {query
              ? "No projects match your search."
              : filter === "todo"
                ? "All done. Nice work!"
                : "Nothing here yet."}
          </li>
        ) : (
          visible.map(({ slot, project }) => {
            const active = project.id === activeProjectId;
            const done = judgedIds.has(project.id);
            const skipped = skippedIds.has(project.id);
            const live = slot.status === "live" && !done;
            const room = resolveSlotRoom(slot.room, project.room);
            return (
              <li key={project.id}>
                <button
                  ref={active ? activeRef : undefined}
                  type="button"
                  onClick={() => onSelect(project.id)}
                  aria-current={active ? "true" : undefined}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-primary)]",
                    active
                      ? "border-[color:var(--brand-primary)]/50 bg-[var(--bg-primary-light)]/70"
                      : "border-transparent hover:bg-[var(--bg-white)]",
                  )}
                >
                  <StatusDot done={done} skipped={skipped} live={live} />
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        "block truncate text-sm font-semibold",
                        done ? "text-[var(--text-secondary)]" : "text-[var(--brand-secondary)]",
                      )}
                    >
                      {project.name}
                    </span>
                    <span className="block truncate text-xs text-[var(--text-secondary)]">
                      {live ? (
                        <span className="font-semibold text-[var(--text-danger)]">Live now</span>
                      ) : (
                        formatSlotTime(slot.startTime)
                      )}
                      {isValidRoom(room) ? ` · ${room}` : ""}
                      {skipped ? " · skipped" : ""}
                    </span>
                  </span>
                  {winnerIds.has(project.id) ? (
                    <Trophy className="size-4 shrink-0 text-amber-500" aria-label="Winner pick" />
                  ) : null}
                </button>
              </li>
            );
          })
        )}
      </ol>
    </div>
  );
}

function StatusDot({ done, skipped, live }: { done: boolean; skipped: boolean; live: boolean }) {
  if (done && skipped) {
    return (
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-gray)] text-[var(--text-secondary)]">
        <SkipForward className="size-3.5" aria-hidden />
        <span className="sr-only">Skipped</span>
      </span>
    );
  }
  if (done) {
    return (
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600">
        <Check className="size-3.5" strokeWidth={3} aria-hidden />
        <span className="sr-only">Reviewed</span>
      </span>
    );
  }
  if (live) {
    return (
      <span className="relative flex size-6 shrink-0 items-center justify-center">
        <span className="absolute size-3 animate-ping rounded-full bg-[var(--bg-danger)]/40" />
        <span className="size-2.5 rounded-full bg-[var(--bg-danger)]" />
        <span className="sr-only">Live</span>
      </span>
    );
  }
  return (
    <span className="flex size-6 shrink-0 items-center justify-center">
      <span className="size-2.5 rounded-full border-2 border-[var(--bg-gray-dark)]" />
      <span className="sr-only">To judge</span>
    </span>
  );
}
