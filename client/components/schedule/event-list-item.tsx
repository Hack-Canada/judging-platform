import { Clock, MapPin, Users } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatEventTime } from "@/components/schedule/format-event-time";
import type { ScheduleAppearance } from "@/components/schedule/view-toggle";

export interface EventAssignee {
  name: string;
  role: string;
}

export function EventListItem({
  title,
  location,
  startTime,
  endTime,
  description,
  assignments = [],
  appearance = "default",
}: {
  title: string;
  location: string;
  startTime: string;
  endTime: string;
  description?: string;
  assignments?: EventAssignee[];
  /** "portal" matches the hacker/volunteer portal styling. */
  appearance?: ScheduleAppearance;
}) {
  const isAssigned = assignments.length > 0;

  if (appearance === "portal") {
    return (
      <article
        className={cn(
          "rounded-[1.25rem] border bg-[var(--bg-white)] p-4 shadow-[0_6px_16px_rgba(15,42,67,0.05)] [font-family:var(--font-figtree)] sm:p-5",
          isAssigned
            ? "border-[color:var(--brand-primary)]/45"
            : "border-[color:var(--bg-gray-dark)]/70",
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="text-base font-bold text-[var(--brand-secondary)]">{title}</h3>
          {isAssigned && (
            <span className="rounded-full bg-[var(--bg-primary-light)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-primary)]">
              {assignments.length > 1 ? `${assignments.length} assigned` : "Assigned"}
            </span>
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-4" aria-hidden="true" />
            {formatEventTime(startTime, endTime)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-4" aria-hidden="true" />
            {location}
          </span>
        </div>
        {description && (
          <p className="mt-3 text-sm leading-relaxed text-[var(--text-body)]">{description}</p>
        )}
        {isAssigned && (
          <ul className="mt-3 flex flex-col gap-1 border-t border-[var(--bg-gray)] pt-3 text-sm text-[var(--text-secondary)]">
            {assignments.map((assignee, index) => (
              <li key={index} className="inline-flex items-center gap-1.5">
                <Users className="size-4" aria-hidden="true" />
                <span className="font-semibold text-[var(--text-body)]">{assignee.name}</span>
                <span>· {assignee.role}</span>
              </li>
            ))}
          </ul>
        )}
      </article>
    );
  }

  return (
    <Card
      size="sm"
      className={cn(
        "rounded-md border border-foreground/15 bg-card shadow-sm transition-colors hover:bg-muted/40",
        isAssigned && "ring-primary/40"
      )}
    >
      <CardHeader>
        <div className="flex items-center gap-2">
          <CardTitle>{title}</CardTitle>
          {isAssigned && (
            <Badge>{assignments.length > 1 ? `${assignments.length} assigned` : "Assigned"}</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-1 text-sm text-muted-foreground">
        <span>{formatEventTime(startTime, endTime)}</span>
        <span>{location}</span>
        {description && <p className="text-foreground">{description}</p>}
        {isAssigned && (
          <ul className="mt-1 flex flex-col gap-0.5">
            {assignments.map((assignee, index) => (
              <li key={index}>
                {assignee.name} — {assignee.role}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
