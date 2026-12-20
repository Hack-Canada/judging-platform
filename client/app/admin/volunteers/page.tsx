import { AdminPageHeading } from "@/components/admin/page-heading";
import { VolunteersManager } from "@/components/admin/volunteers-manager";
import { listVolunteersForAdmin } from "@/lib/volunteer/store";

// Admin data must be live; without this the page is prerendered at build time
// and edits look reverted after a reload in production.
export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Volunteers" };

export default async function VolunteersPage() {
  const volunteers = await listVolunteersForAdmin();

  return (
    <div className="space-y-6">
      <AdminPageHeading
        title="Volunteers"
        description="Add or remove volunteers by hand. Removing someone also removes their shift assignments."
      />
      <VolunteersManager volunteers={volunteers} />
    </div>
  );
}
