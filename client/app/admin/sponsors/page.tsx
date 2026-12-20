import { AdminPageHeading } from "@/components/admin/page-heading";
import { SponsorSelectionControl } from "@/components/admin/sponsor-selection-control";
import { SponsorsManager } from "@/components/admin/sponsors-manager";
import { TracksManager } from "@/components/admin/tracks-manager";
import { getOrganizerTracks } from "@/lib/tracks";
import {
  getSelectionConfig,
  getTrackOptions,
  listSponsorsForAdmin,
} from "@/lib/sponsor/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Sponsors" };

export default async function SponsorsPage() {
  const [sponsors, tracks, config, organizerTracks] = await Promise.all([
    listSponsorsForAdmin(),
    getTrackOptions(),
    getSelectionConfig(),
    getOrganizerTracks(),
  ]);
  const serverNow = new Date().toISOString();

  return (
    <div className="space-y-6">
      <AdminPageHeading
        title="Sponsor judging"
        description="Give each sponsor a track, then open selection. Sponsors pick which projects in their track they'll judge, lock in, and judge only those."
      />
      <ol className="grid gap-2 text-sm text-[var(--text-secondary)] sm:grid-cols-3">
        {[
          ["1", "Assign tracks", "Choose the track each sponsor judges below."],
          ["2", "Open selection", "Sponsors get a timed window to pick their projects."],
          ["3", "Sponsors judge", "Once they lock in (or time runs out), they judge their picks."],
        ].map(([n, title, body]) => (
          <li key={n} className="flex gap-3 rounded-xl border bg-white/60 p-3">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--brand-primary)] text-xs font-bold text-white">
              {n}
            </span>
            <span>
              <span className="block font-semibold text-[var(--brand-secondary)]">{title}</span>
              {body}
            </span>
          </li>
        ))}
      </ol>
      <TracksManager key={organizerTracks.join("\n")} initialTracks={organizerTracks} />
      <SponsorSelectionControl
        key={`${config.opensAt}-${config.maxPicks}-${config.durationMinutes}`}
        initialConfig={config}
        serverNow={serverNow}
      />
      <SponsorsManager sponsors={sponsors} tracks={tracks} config={config} serverNow={serverNow} />
    </div>
  );
}
