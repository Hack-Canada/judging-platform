"use client";

import { Clock, MapPin, UserRound } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Shift } from "@/app/volunteer/data/shifts";
import { formatShiftTime } from "@/app/volunteer/components/format-shift-time";

export function ShiftDetailsDialog({
  shift,
  open,
  onOpenChange,
}: {
  shift: Shift | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-[1.5rem] border-[color:var(--bg-gray-dark)]/70 bg-[var(--bg-white)] [font-family:var(--font-figtree)] text-[var(--text-body)] sm:max-w-lg">
        {shift && (
          <>
            <DialogHeader>
              <p className="[font-family:var(--font-jetbrains-mono)] text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-primary)]">
                {shift.role || "Shift"}
              </p>
              <DialogTitle className="[font-family:var(--font-figtree)] text-2xl font-black text-[var(--brand-secondary)]">
                {shift.title}
              </DialogTitle>
              <DialogDescription className="sr-only">
                Shift time, location and team lead.
              </DialogDescription>
            </DialogHeader>
            <dl className="grid gap-3 rounded-xl bg-[var(--bg-light)] p-4 text-sm">
              <div className="flex items-center gap-2">
                <Clock className="size-4 text-[var(--text-primary)]" aria-hidden="true" />
                <dt className="sr-only">Time</dt>
                <dd>{formatShiftTime(shift.startTime, shift.endTime)}</dd>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="size-4 text-[var(--text-primary)]" aria-hidden="true" />
                <dt className="sr-only">Location</dt>
                <dd>{shift.location}</dd>
              </div>
              <div className="flex items-center gap-2">
                <UserRound className="size-4 text-[var(--text-primary)]" aria-hidden="true" />
                <dt className="text-[var(--text-secondary)]">Team lead</dt>
                <dd className="font-semibold">{shift.teamLead || "TBA"}</dd>
              </div>
            </dl>
            {shift.description ? (
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {shift.description}
              </p>
            ) : null}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
