import { getDemoVolunteerShifts } from "@/db/queries";
import { ScheduleViewSwitcher } from "@/components/schedule/schedule-view-switcher";
import { PortalPage, PortalPageHeader } from "@/components/portal/portal-page-header";

export default async function ShiftSchedulePage() {
  const shifts = await getDemoVolunteerShifts();

  return (
    <PortalPage>
      <PortalPageHeader
        eyebrow="Volunteer"
        title="My shifts"
        description="Every shift you're assigned to, as a list or on the calendar."
      />
      <div className="hacker-card-enter" style={{ animationDelay: "100ms" }}>
        <ScheduleViewSwitcher
          appearance="portal"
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
    </PortalPage>
  );
}
