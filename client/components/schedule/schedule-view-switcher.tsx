"use client";

import { useState } from "react";

import {
  ViewToggle,
  type ScheduleAppearance,
  type ScheduleView,
} from "@/components/schedule/view-toggle";
import { EventCalendar, type CalendarItem } from "@/components/schedule/event-calendar";
import { EventListItem } from "@/components/schedule/event-list-item";

export function ScheduleViewSwitcher({
  items,
  appearance = "default",
}: {
  items: CalendarItem[];
  /** "portal" matches the hacker/volunteer portal styling. */
  appearance?: ScheduleAppearance;
}) {
  const [view, setView] = useState<ScheduleView>("list");
  const portal = appearance === "portal";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <ViewToggle view={view} onChange={setView} appearance={appearance} />
      </div>
      {view === "list" ? (
        items.length === 0 ? (
          <p
            className={
              portal
                ? "rounded-[1.5rem] border border-dashed border-[var(--bg-gray-dark)] bg-[var(--bg-white)] p-8 text-center [font-family:var(--font-figtree)] text-sm text-[var(--text-secondary)]"
                : "text-sm text-muted-foreground"
            }
          >
            No events yet.
          </p>
        ) : (
          <div className={portal ? "flex flex-col gap-3" : "flex flex-col gap-2"}>
            {items.map((item) => (
              <EventListItem key={item.id} {...item} appearance={appearance} />
            ))}
          </div>
        )
      ) : portal ? (
        <div className="overflow-hidden rounded-[1.5rem] border border-[color:var(--bg-gray-dark)]/65 bg-[var(--bg-white)] p-3 shadow-[0_10px_24px_rgba(15,42,67,0.06)] sm:p-5">
          <EventCalendar items={items} />
        </div>
      ) : (
        <EventCalendar items={items} />
      )}
    </div>
  );
}
