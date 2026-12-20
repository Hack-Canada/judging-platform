import { getProjects } from "@/lib/queries";
import { SubmissionsManager } from "@/components/admin/submissions-manager";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { SubmissionVisibilityToggle } from "@/components/admin/submission-visibility-toggle";
import { getHackerPortalSettings } from "@/lib/portal-settings";

// Admin data must be live; without this the page is prerendered at build time
// and edits look reverted after a reload in production.
export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Submissions" };

export default async function SubmissionsPage() {
  const [projects, portal] = await Promise.all([getProjects(), getHackerPortalSettings()]);

  return (
    <div className="space-y-6">
      <AdminPageHeading
        title="Hacker submissions"
        description="Every project submitted. Edit details or remove a submission — changes write straight to the database."
      />
      <SubmissionVisibilityToggle initialOpen={portal.submissionsOpen} />
      <SubmissionsManager initialProjects={projects} />
    </div>
  );
}
