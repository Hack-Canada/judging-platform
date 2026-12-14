"use client";

import { useState } from "react";

import { EventListItem } from "@/components/schedule/event-list-item";
import { ViewToggle, type ScheduleView } from "@/components/schedule/view-toggle";
import { EventCalendar } from "@/components/schedule/event-calendar";
import { PortalPage, PortalPageHeader } from "@/components/portal/portal-page-header";
import { SectionLabel } from "@/components/portal/section-label";
import type { ScheduleEvent } from "@/db/queries";

export function SponsorDashboard({ events }: { events: ScheduleEvent[] }) {
  const [view, setView] = useState<ScheduleView>("list");

  return (
    <PortalPage>
      <PortalPageHeader
        eyebrow="Sponsor"
        accent="sponsor"
        title="Dashboard"
        description="The sessions and booth slots you're running this weekend."
        actions={<ViewToggle view={view} onChange={setView} appearance="portal" />}
      />

      {view === "list" ? (
        <section
          className="hacker-card-enter flex flex-col gap-3"
          style={{ animationDelay: "100ms" }}
        >
          <SectionLabel>Your events · {events.length}</SectionLabel>
          {events.length === 0 ? (
            <p className="rounded-[1.25rem] border border-dashed border-[var(--bg-gray-dark)] bg-[var(--bg-white)] p-5 [font-family:var(--font-figtree)] text-sm text-[var(--text-secondary)]">
              You have no events assigned yet.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {events.map((event) => (
                <EventListItem key={event.id} {...event} appearance="portal" />
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="hacker-card-enter overflow-hidden rounded-[1.5rem] border border-[color:var(--bg-gray-dark)]/65 bg-[var(--bg-white)] p-3 shadow-[0_10px_24px_rgba(15,42,67,0.06)] sm:p-5">
          <EventCalendar items={events} />
        </div>
      )}
    </PortalPage>
  );
}
