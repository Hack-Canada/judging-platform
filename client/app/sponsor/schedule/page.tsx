import { getDemoSponsorSchedule } from "@/db/queries";
import { ScheduleViewSwitcher } from "@/components/schedule/schedule-view-switcher";
import { PortalPage, PortalPageHeader } from "@/components/portal/portal-page-header";

export default async function SchedulePage() {
  const events = await getDemoSponsorSchedule();

  return (
    <PortalPage>
      <PortalPageHeader
        eyebrow="Sponsor"
        accent="sponsor"
        title="Schedule"
        description="Events relevant to sponsors. Your own sessions are highlighted."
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
