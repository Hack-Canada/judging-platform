import { getPublicEvents } from "@/db/queries";
import { ScheduleViewSwitcher } from "@/components/schedule/schedule-view-switcher";
import { PortalPage, PortalPageHeader } from "@/components/portal/portal-page-header";

export default async function EventSchedulePage() {
  const events = await getPublicEvents();

  return (
    <PortalPage>
      <PortalPageHeader
        eyebrow="Volunteer"
        title="Event schedule"
        description="Everything happening during the event."
      />
      <div className="hacker-card-enter" style={{ animationDelay: "100ms" }}>
        <ScheduleViewSwitcher
          appearance="portal"
          items={events.map((event) => ({
            id: event.id,
            title: event.title,
            location: event.location,
            startTime: event.startTime,
            endTime: event.endTime,
            description: event.description,
            assignments: event.assignments,
          }))}
        />
      </div>
    </PortalPage>
  );
}
