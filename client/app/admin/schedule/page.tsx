import { getProjects } from "@/lib/queries";
import {
  seedScheduleIfEmpty,
  scheduleUnscheduledProjects,
  getScheduleSlots,
  DEFAULT_ROOMS,
  DEFAULT_DURATION_MINUTES,
} from "@/lib/schedule";
import { getGeneralCoverage, getGeneralPassesSafe, type GeneralCoverage } from "@/lib/judging/general-config";
import { ScheduleManager } from "@/components/admin/schedule-manager";
import { GeneralJudgingCard } from "@/components/admin/general-judging-card";
import { AdminPageHeading } from "@/components/admin/page-heading";

// Admin data must be live; without this the page is prerendered at build time
// and edits look reverted after a reload in production.
export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Judging" };

export default async function SchedulePage() {
  const projects = await getProjects();
  const passes = await getGeneralPassesSafe(DEFAULT_ROOMS.length);
  // Seed the schedule from the General rotation on first visit, slot in anyone
  // who submitted after it was built, then read it back.
  await seedScheduleIfEmpty(projects, passes);
  await scheduleUnscheduledProjects(passes);
  const slots = await getScheduleSlots();
  let coverage: GeneralCoverage | null = null;
  try {
    coverage = await getGeneralCoverage(passes);
  } catch {
    coverage = null;
  }

  return (
    <div className="space-y-6">
      <AdminPageHeading
        title="Judging"
        description="Choose how often each team is judged in General, then fine-tune the room schedule. Drag a pitch to move it; everyone sees changes right away."
      />
      <GeneralJudgingCard
        initialPasses={passes}
        rooms={DEFAULT_ROOMS}
        teams={projects.length}
        slotMinutes={DEFAULT_DURATION_MINUTES}
        coverage={coverage}
      />
      <ScheduleManager
        // Remount when General judging rebuilds the schedule, so the grid shows
        // the new pitches right away instead of on its next poll.
        key={`general-${passes}-${slots.length}`}
        initialSlots={slots}
        rooms={DEFAULT_ROOMS}
        projects={projects.map((p) => ({
          id: p.id,
          name: p.project_name,
          track: p.tracks[0] ?? "General",
        }))}
      />
    </div>
  );
}
