import { SponsorJudging } from "@/app/sponsor/components/sponsor-judging";
import { PortalPage, PortalPageHeader } from "@/components/portal/portal-page-header";
import { getCurrentSponsor } from "@/lib/sponsor/identity";

import {
  getPickIds,
  getSponsorConfig,
  getTrackProjects,
} from "@/lib/sponsor/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sponsor · Judging" };

export default async function SponsorJudgingPage() {
  let loadError: string | null = null;
  let data: Awaited<ReturnType<typeof load>> | null = null;
  try {
    data = await load();
  } catch (error) {
    loadError = error instanceof Error ? error.message : String(error);
  }

  if (!data) {
    return (
      <PortalPage>
        <PortalPageHeader eyebrow="Sponsor" accent="sponsor" title="Judging" />
        <p
          role="alert"
          className="rounded-[1.25rem] border border-dashed border-[var(--bg-gray-dark)] bg-[var(--bg-white)] p-5 [font-family:var(--font-figtree)] text-sm text-[var(--text-secondary)]"
        >
          {loadError ?? "We don't know which sponsor you are yet. Open the sponsor link your organizer sent you."}
        </p>
      </PortalPage>
    );
  }

  return <SponsorJudging {...data} />;
}

async function load() {
  const sponsor = await getCurrentSponsor();
  if (!sponsor) return null;
  const [config, pickIds, projects] = await Promise.all([
    getSponsorConfig(sponsor),
    // Picks table may not exist before the migration; treat that as "no track yet".
    sponsor.track ? getPickIds(sponsor.id) : Promise.resolve([]),
    sponsor.track ? getTrackProjects(sponsor.track) : Promise.resolve([]),
  ]);
  return {
    sponsor,
    projects,
    initialConfig: config,
    initialPickIds: pickIds,
    serverNow: new Date().toISOString(),
  };
}
