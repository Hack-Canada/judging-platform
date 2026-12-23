import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Circle,
  FolderGit2,
  Gavel,
  Handshake,
  Scale,
  Tags,
  Users,
  type LucideIcon,
} from "lucide-react";

import { AdminPageHeading } from "@/components/admin/page-heading";
import { CopyLinkButton } from "@/components/admin/copy-link-button";
import { LiveRefresh } from "@/components/admin/live-refresh";
import { TeamSizeChart, TimelineChart, TrackChart } from "@/components/admin/charts";
import { SHARE_AUDIENCES, type ShareAudienceId } from "@/lib/admin/shortcuts";
import { isGeneralTrack } from "@/lib/general-track";
import { getGeneralCoverage, getGeneralPasses } from "@/lib/judging/general-config";
import { getHackerPortalSettings } from "@/lib/portal-settings";
import {
  getSubmissionStats,
  getSubmissionTimeline,
  getTeamSizeDistribution,
  getTrackCounts,
} from "@/lib/queries";
import { countScheduleSlots, countUnscheduledProjects, DEFAULT_ROOMS } from "@/lib/schedule";
import { getSelectionWindow } from "@/lib/sponsor/selection";
import { getSelectionConfig, listSponsorsForAdmin } from "@/lib/sponsor/store";
import { getOrganizerTracks } from "@/lib/tracks";
import { listVolunteersForAdmin } from "@/lib/volunteer/store";
import { cn } from "@/lib/utils";

// Admin data must be live; without this the page is prerendered at build time.
export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Overview" };

/** A read that fails shows "—" instead of breaking the page. */
async function settle<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch {
    return null;
  }
}

const AUDIENCE_ICONS: Record<ShareAudienceId, LucideIcon> = {
  hacker: FolderGit2,
  judging: Gavel,
  volunteer: Users,
  sponsor: Handshake,
};

type Tone = "done" | "todo" | "info";

type Step = {
  title: string;
  detail: string;
  tone: Tone;
  href: string;
  action: string;
};

const TONE_ICON: Record<Tone, { icon: LucideIcon; className: string; label: string }> = {
  done: { icon: CheckCircle2, className: "text-emerald-600", label: "Done" },
  todo: { icon: AlertCircle, className: "text-amber-600", label: "Needs attention" },
  info: { icon: Circle, className: "text-[var(--text-tertiary)]", label: "Info" },
};

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

function clock(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export default async function OverviewPage() {
  const rooms = DEFAULT_ROOMS.length;
  const [stats, portal, tracks, sponsors, volunteers, selection, passes, pitches, trackCounts, teamSizes, timeline] =
    await Promise.all([
      settle(getSubmissionStats()),
      settle(getHackerPortalSettings()),
      settle(getOrganizerTracks()),
      settle(listSponsorsForAdmin()),
      settle(listVolunteersForAdmin()),
      settle(getSelectionConfig()),
      settle(getGeneralPasses(rooms)),
      settle(countScheduleSlots()),
      settle(getTrackCounts()),
      settle(getTeamSizeDistribution()),
      settle(getSubmissionTimeline()),
    ]);
  const [coverage, unscheduled] = await Promise.all([
    passes ? settle(getGeneralCoverage(passes)) : Promise.resolve(null),
    settle(countUnscheduledProjects()),
  ]);
  const window = selection ? getSelectionWindow(selection, new Date()) : null;
  const sponsorsWithoutTrack = sponsors?.filter((s) => !s.track).length ?? 0;
  const dash = "—";

  const numbers: { label: string; value: string; hint: string; icon: LucideIcon }[] = [
    { label: "Projects", value: stats ? String(stats.totalProjects) : dash, hint: "submitted", icon: FolderGit2 },
    {
      label: "Hackers",
      value: stats ? String(stats.totalHackers) : dash,
      hint: stats ? `about ${stats.avgTeamSize} per team` : "",
      icon: Users,
    },
    { label: "Tracks", value: tracks ? String(tracks.length) : dash, hint: "hackers can enter", icon: Tags },
    {
      label: "Judged in General",
      value: coverage ? `${coverage.complete} / ${coverage.teams}` : dash,
      hint: passes ? `teams judged ${passes}×` : "",
      icon: Scale,
    },
  ];

  const steps: Step[] = [
    tracks === null
      ? { title: "Tracks", detail: "Couldn't load.", tone: "info", href: "/admin/submissions", action: "Open" }
      : tracks.length === 0
        ? {
            title: "Add tracks",
            detail: "Hackers won't see a track picker until you add some.",
            tone: "todo",
            href: "/admin/submissions#tracks",
            action: "Add tracks",
          }
        : {
            title: "Tracks",
            detail: `${plural(tracks.length, "track")} for hackers to pick, plus General for everyone.`,
            tone: "done",
            href: "/admin/submissions#tracks",
            action: "Edit",
          },
    {
      title: "Submission form",
      detail:
        portal === null
          ? "Couldn't load."
          : portal.submissionsOpen
            ? "Open. Hackers can submit projects."
            : "Closed. Hackers can't see the form.",
      tone: portal?.submissionsOpen ? "done" : "info",
      href: "/admin/submissions",
      action: portal?.submissionsOpen ? "Close" : "Open",
    },
    sponsors === null
      ? { title: "Sponsors", detail: "Couldn't load.", tone: "info", href: "/admin/sponsors", action: "Open" }
      : sponsors.length === 0
        ? { title: "Sponsors", detail: "No sponsors yet.", tone: "info", href: "/admin/sponsors", action: "Add" }
        : sponsorsWithoutTrack > 0
          ? {
              title: "Give sponsors a track",
              detail: `${plural(sponsorsWithoutTrack, "sponsor")} can't judge until they have a track.`,
              tone: "todo",
              href: "/admin/sponsors",
              action: "Fix",
            }
          : {
              title: "Sponsors",
              detail: `All ${plural(sponsors.length, "sponsor")} have a judging track.`,
              tone: "done",
              href: "/admin/sponsors",
              action: "View",
            },
    {
      title: "Sponsor picking",
      detail:
        window === null
          ? "Couldn't load."
          : window.phase === "not_open"
            ? "Not open yet. Open it when sponsors are ready to choose projects."
            : window.phase === "open"
              ? `Open now. Closes at ${clock(window.closesAt!)}.`
              : "Closed. Sponsors' picks are final.",
      tone: window?.phase === "closed" ? "done" : "info",
      href: "/admin/sponsors",
      action: window?.phase === "open" ? "Watch" : "Manage",
    },
    {
      title: unscheduled ? "Teams without a pitch slot" : "General judging",
      detail:
        passes === null
          ? "Couldn't load."
          : unscheduled
            ? `${plural(unscheduled, "team")} ${unscheduled === 1 ? "has" : "have"} no pitch slot yet. Opening Judging adds them.`
            : `Each team visits ${plural(passes, "room")} · ${plural(pitches ?? 0, "pitch", "pitches")} scheduled across ${rooms} rooms.`,
      tone: pitches && !unscheduled ? "done" : "todo",
      href: "/admin/schedule",
      action: unscheduled ? "Fix" : "Adjust",
    },
    {
      title: "Volunteers",
      detail: volunteers === null ? "Couldn't load." : `${plural(volunteers.length, "volunteer")} on the roster.`,
      tone: "info",
      href: "/admin/volunteers",
      action: "View",
    },
  ];

  const todo = steps.filter((s) => s.tone === "todo").length;
  const tracksForChart = (trackCounts ?? []).filter((t) => !isGeneralTrack(t.track));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <AdminPageHeading
          title="Overview"
          description={
            todo > 0
              ? `${plural(todo, "thing")} to sort out below. Everything else is set.`
              : "Everything is set up. Numbers update on their own."
          }
        />
        <LiveRefresh intervalMs={10_000} />
      </div>

      {/* Key numbers */}
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {numbers.map(({ label, value, hint, icon: Icon }) => (
          <li key={label} className="rounded-2xl border bg-white/70 p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
              {label}
              <Icon className="size-4" aria-hidden="true" />
            </div>
            <div className="mt-1 text-2xl font-black tabular-nums text-[var(--brand-secondary)]">{value}</div>
            <div className="truncate text-xs text-muted-foreground">{hint}</div>
          </li>
        ))}
      </ul>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        {/* Setup checklist */}
        <section aria-labelledby="setup-heading" className="rounded-2xl border bg-white/70 shadow-sm">
          <h3
            id="setup-heading"
            className="border-b px-4 py-3 [font-family:var(--font-figtree)] font-bold text-[var(--brand-secondary)]"
          >
            Event setup
          </h3>
          <ul className="divide-y">
            {steps.map((step) => {
              const tone = TONE_ICON[step.tone];
              const Icon = tone.icon;
              return (
                <li key={step.title}>
                  <Link
                    href={step.href}
                    className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-primary-light)]/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--brand-primary)]"
                  >
                    <Icon className={cn("size-5 shrink-0", tone.className)} aria-label={tone.label} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-[var(--brand-secondary)]">{step.title}</span>
                      <span className="block text-sm text-muted-foreground">{step.detail}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-0.5 text-xs font-semibold text-[var(--brand-primary)]">
                      {step.action}
                      <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Share links */}
        <section aria-labelledby="share-heading" className="rounded-2xl border bg-white/70 shadow-sm">
          <div className="border-b px-4 py-3">
            <h3 id="share-heading" className="[font-family:var(--font-figtree)] font-bold text-[var(--brand-secondary)]">
              Share links
            </h3>
            <p className="text-xs text-muted-foreground">Copy a link and send it to the right people.</p>
          </div>
          <ul className="divide-y">
            {SHARE_AUDIENCES.map((audience) => {
              const Icon = AUDIENCE_ICONS[audience.id];
              return (
                <li key={audience.id} className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Icon className="size-4 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
                    <a
                      href={audience.main.path}
                      target="_blank"
                      rel="noreferrer"
                      className="min-w-0 flex-1 text-sm font-semibold text-[var(--brand-secondary)] hover:text-[var(--brand-primary)]"
                    >
                      {audience.title}
                      <ArrowUpRight className="ml-0.5 inline size-3.5 align-[-2px]" aria-label="opens in a new tab" />
                    </a>
                    <CopyLinkButton path={audience.main.path} label={audience.main.label} />
                  </div>
                  <p className="mt-0.5 pl-6 text-xs text-muted-foreground">{audience.description}</p>
                  {audience.extras.length ? (
                    <ul className="mt-1 flex flex-wrap gap-x-3 pl-6">
                      {audience.extras.map((link) => (
                        <li key={link.path} className="flex items-center">
                          <a
                            href={link.path}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-medium text-[var(--brand-primary)] hover:underline"
                          >
                            {link.label}
                          </a>
                          <CopyLinkButton path={link.path} label={link.label} />
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {/* Charts, out of the way until someone wants them */}
      <details className="group rounded-2xl border bg-white/70 shadow-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [font-family:var(--font-figtree)] font-bold text-[var(--brand-secondary)] [&::-webkit-details-marker]:hidden">
          More stats
          <span className="flex items-center gap-1 text-xs font-semibold text-[var(--brand-primary)]">
            <span className="group-open:hidden">Show charts</span>
            <span className="hidden group-open:inline">Hide charts</span>
            <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" aria-hidden="true" />
          </span>
        </summary>
        <div className="grid gap-6 border-t p-4 lg:grid-cols-2">
          <div>
            <h4 className="text-sm font-semibold text-[var(--brand-secondary)]">Projects per track</h4>
            <p className="mb-2 text-xs text-muted-foreground">Not counting General, which every project is in.</p>
            <TrackChart data={tracksForChart} />
          </div>
          <div className="space-y-6">
            <div>
              <h4 className="text-sm font-semibold text-[var(--brand-secondary)]">Submissions over time</h4>
              <p className="mb-2 text-xs text-muted-foreground">Running total by hour.</p>
              <TimelineChart data={timeline ?? []} />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-[var(--brand-secondary)]">Team sizes</h4>
              <p className="mb-2 text-xs text-muted-foreground">How many projects have 1, 2, 3… members.</p>
              <TeamSizeChart data={teamSizes ?? []} />
            </div>
          </div>
        </div>
      </details>
    </div>
  );
}
