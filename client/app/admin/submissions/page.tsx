import { getProjects } from "@/lib/queries";
import { SubmissionsManager } from "@/components/admin/submissions-manager";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { SubmissionVisibilityToggle } from "@/components/admin/submission-visibility-toggle";
import { TracksManager } from "@/components/admin/tracks-manager";
import { getHackerPortalSettings } from "@/lib/portal-settings";
import { getOrganizerTracks } from "@/lib/tracks";

// Admin data must be live; without this the page is prerendered at build time
// and edits look reverted after a reload in production.
export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Projects" };

export default async function SubmissionsPage() {
  const [projects, portal, tracks] = await Promise.all([
    getProjects(),
    getHackerPortalSettings(),
    getOrganizerTracks(),
  ]);

  return (
    <div className="space-y-6">
      <AdminPageHeading
        title="Projects"
        description="Open or close the submission form, choose the tracks hackers can enter, and edit or remove projects."
      />
      <section
        aria-label="Submission form"
        className="divide-y rounded-2xl border bg-white/70 shadow-sm [&>*]:p-4"
      >
        <SubmissionVisibilityToggle initialOpen={portal.submissionsOpen} embedded />
        <TracksManager key={tracks.join("\n")} initialTracks={tracks} embedded />
      </section>
      <SubmissionsManager initialProjects={projects} />
    </div>
  );
}
