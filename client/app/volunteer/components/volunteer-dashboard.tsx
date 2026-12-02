"use client";

import { useState } from "react";

import type { Shift } from "@/app/volunteer/data/shifts";
import { CurrentShiftCard } from "@/app/volunteer/components/current-shift-card";
import { UpcomingShiftsList } from "@/app/volunteer/components/upcoming-shifts-list";
import { ShiftDetailsDialog } from "@/app/volunteer/components/shift-details-dialog";
import { ViewToggle, type ScheduleView } from "@/components/schedule/view-toggle";
import { EventCalendar } from "@/components/schedule/event-calendar";
import { PortalPage, PortalPageHeader } from "@/components/portal/portal-page-header";

export function VolunteerDashboard({ shifts }: { shifts: Shift[] }) {
  const [selectedShift, setSelectedShift] = useState<Shift | null>(null);
  const [view, setView] = useState<ScheduleView>("list");

  const currentShift = shifts.find((shift) => shift.status === "current");
  const upcomingShifts = shifts.filter((shift) => shift.status === "upcoming");

  return (
    <PortalPage>
      <PortalPageHeader
        eyebrow="Volunteer"
        title="Dashboard"
        description="Where you need to be and what's coming up. Tap a shift for details."
        actions={<ViewToggle view={view} onChange={setView} appearance="portal" />}
      />

      {view === "list" ? (
        <>
          <CurrentShiftCard shift={currentShift} onSelect={setSelectedShift} />
          <UpcomingShiftsList shifts={upcomingShifts} onSelect={setSelectedShift} />
        </>
      ) : (
        <div className="hacker-card-enter overflow-hidden rounded-[1.5rem] border border-[color:var(--bg-gray-dark)]/65 bg-[var(--bg-white)] p-3 shadow-[0_10px_24px_rgba(15,42,67,0.06)] sm:p-5">
          <EventCalendar
            items={shifts.map((shift) => ({
              id: shift.id,
              title: shift.title,
              location: shift.location,
              startTime: shift.startTime,
              endTime: shift.endTime,
              description: shift.description,
              assignments: [{ name: shift.teamLead || "You", role: shift.role }],
            }))}
          />
        </div>
      )}

      <ShiftDetailsDialog
        shift={selectedShift}
        open={selectedShift !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedShift(null);
        }}
      />
    </PortalPage>
  );
}
