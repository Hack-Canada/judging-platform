import Link from "next/link";

import { AdminPageHeading } from "@/components/admin/page-heading";
import { SponsorSelectionControl } from "@/components/admin/sponsor-selection-control";
import { SponsorsManager } from "@/components/admin/sponsors-manager";
import {
  getSelectionConfig,
  getTrackOptions,
  listSponsorsForAdmin,
} from "@/lib/sponsor/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Sponsors" };

export default async function SponsorsPage() {
  const [sponsors, tracks, config] = await Promise.all([
    listSponsorsForAdmin(),
    getTrackOptions(),
    getSelectionConfig(),
  ]);
  const serverNow = new Date().toISOString();

  return (
    <div className="space-y-6">
      <AdminPageHeading
        title="Sponsors"
        description="Give each sponsor a track, then open picking. Sponsors choose which projects in their track to judge, and judge only those."
      />
      <SponsorSelectionControl
        key={`${config.opensAt}-${config.maxPicks}-${config.durationMinutes}`}
        initialConfig={config}
        serverNow={serverNow}
      />
      <SponsorsManager sponsors={sponsors} tracks={tracks} config={config} serverNow={serverNow} />
      <p className="text-xs text-muted-foreground">
        Need another track for a sponsor?{" "}
        <Link href="/admin/submissions#tracks" className="font-medium text-[var(--brand-primary)] hover:underline">
          Add it on the Projects page
        </Link>
        .
      </p>
    </div>
  );
}
