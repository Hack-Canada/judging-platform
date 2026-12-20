import Link from "next/link";

import { getHackerPortalSettingsSafe } from "@/lib/portal-settings";
import { getOrganizerTracksSafe } from "@/lib/tracks";

import { SubmissionWizard } from "./SubmissionWizard";

export const dynamic = "force-dynamic";

export default async function SubmissionPage() {
  const [{ submissionsOpen }, trackOptions] = await Promise.all([
    getHackerPortalSettingsSafe(),
    getOrganizerTracksSafe(),
  ]);
  if (!submissionsOpen) return <SubmissionsClosed />;
  return <SubmissionWizard trackOptions={trackOptions} />;
}

function SubmissionsClosed() {
  return (
    <main className="grid h-full w-full place-items-center overflow-y-auto px-6 py-16">
      <div className="max-w-md rounded-3xl border bg-white/80 p-8 text-center shadow-sm">
        <p className="[font-family:var(--font-jetbrains-mono)] text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-primary)]">
          Project submission
        </p>
        <h1 className="mt-2 [font-family:var(--font-fredoka)] text-3xl font-semibold tracking-[-0.035em] text-[var(--brand-secondary)]">
          Submissions aren&apos;t open
        </h1>
        <p className="mt-3 [font-family:var(--font-figtree)] text-sm leading-6 text-[var(--text-secondary)]">
          Organizers will open project submissions when it&apos;s time. Check announcements on
          Discord for updates.
        </p>
        <Link
          href="/hacker"
          className="mt-6 inline-flex min-h-11 items-center rounded-full bg-[var(--brand-secondary)] px-5 py-2.5 [font-family:var(--font-figtree)] text-sm font-semibold text-white"
        >
          Back to home
        </Link>
      </div>
    </main>
  );
}
