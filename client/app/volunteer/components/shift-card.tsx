"use client";

import { ChevronRight, Clock, MapPin } from "lucide-react";

import { cn } from "@/lib/utils";
import type { Shift } from "@/app/volunteer/data/shifts";
import { formatShiftTime } from "@/app/volunteer/components/format-shift-time";

export function ShiftCard({
  shift,
  current = false,
  onClick,
}: {
  shift: Shift;
  current?: boolean;
  onClick: (shift: Shift) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onClick(shift)}
      className={cn(
        "group flex w-full items-center gap-4 rounded-[1.25rem] border p-4 text-left [font-family:var(--font-figtree)] shadow-[0_6px_16px_rgba(15,42,67,0.05)] transition-all hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(15,42,67,0.1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)] sm:p-5",
        current
          ? "border-[color:var(--brand-primary)]/45 bg-[var(--bg-primary-light)]/55"
          : "border-[color:var(--bg-gray-dark)]/70 bg-[var(--bg-white)]",
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-bold text-[var(--brand-secondary)]">
            {shift.title}
          </h3>
          {current && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
              Now
            </span>
          )}
        </div>
        {shift.role ? (
          <p className="mt-0.5 text-sm font-medium text-[var(--text-primary)]">
            {shift.role}
          </p>
        ) : null}
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-4" aria-hidden="true" />
            {formatShiftTime(shift.startTime, shift.endTime)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-4" aria-hidden="true" />
            {shift.location}
          </span>
        </div>
      </div>
      <ChevronRight
        className="size-5 shrink-0 text-[var(--text-tertiary)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--brand-secondary)]"
        aria-hidden="true"
      />
    </button>
  );
}
