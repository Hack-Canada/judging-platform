import Link from "next/link";
import {
  ArrowUpRight,
  ClipboardList,
  FolderGit2,
  Gavel,
  Handshake,
  Send,
  Tags,
  Timer,
  Users,
  type LucideIcon,
} from "lucide-react";

import { AdminPageHeading } from "@/components/admin/page-heading";
import { CopyLinkButton } from "@/components/admin/copy-link-button";
import { opensInNewTab, SHORTCUT_GROUPS, type ShortcutGroupId } from "@/lib/admin/shortcuts";
import { getHackerPortalSettings } from "@/lib/portal-settings";
import { getSubmissionStats } from "@/lib/queries";
import { getSelectionWindow } from "@/lib/sponsor/selection";
import { getSelectionConfig, listSponsorsForAdmin } from "@/lib/sponsor/store";
import { getOrganizerTracks } from "@/lib/tracks";
import { listVolunteersForAdmin } from "@/lib/volunteer/store";
import { cn } from "@/lib/utils";

// Admin data must be live; without this the page is prerendered at build time.
export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Logistics" };

const GROUP_ICONS: Record<ShortcutGroupId, LucideIcon> = {
  hacker: FolderGit2,
  judging: Gavel,
  volunteer: Users,
  sponsor: Handshake,
  admin: ClipboardList,
};

/** A status read that fails shows "—" instead of breaking the hub. */
async function settle<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch {
    return null;
  }
}

type Status = {
  label: string;
  value: string;
  hint: string;
  href: string;
  icon: LucideIcon;
  tone?: "good" | "warn" | "neutral";
};

const PHASE_TEXT = { not_open: "Not open", open: "Open now", closed: "Closed" } as const;

async function loadStatuses(): Promise<Status[]> {
  const [stats, portal, tracks, sponsors, volunteers, selection] = await Promise.all([
    settle(getSubmissionStats()),
    settle(getHackerPortalSettings()),
    settle(getOrganizerTracks()),
    settle(listSponsorsForAdmin()),
    settle(listVolunteersForAdmin()),
    settle(getSelectionConfig()),
  ]);
  const withTrack = sponsors?.filter((s) => s.track).length ?? 0;
  const window = selection ? getSelectionWindow(selection, new Date()) : null;
  const dash = "—";

  return [
    {
      label: "Projects",
      value: stats ? String(stats.totalProjects) : dash,
      hint: "submitted so far",
      href: "/admin/submissions",
      icon: FolderGit2,
    },
    {
      label: "Submission tab",
      value: portal ? (portal.submissionsOpen ? "Shown" : "Hidden") : dash,
      hint: portal?.submissionsOpen === false ? "hackers can't submit" : "visible to hackers",
      href: "/admin/submissions",
      icon: Send,
      tone: portal ? (portal.submissionsOpen ? "good" : "warn") : "neutral",
    },
    {
      label: "Tracks",
      value: tracks ? String(tracks.length) : dash,
      hint: tracks?.length === 0 ? "add some so hackers can pick" : "hackers can pick from these",
      href: "/admin/sponsors",
      icon: Tags,
      tone: tracks?.length === 0 ? "warn" : "neutral",
    },
    {
      label: "Sponsors",
      value: sponsors ? String(sponsors.length) : dash,
      hint: sponsors ? `${withTrack} with a judging track` : "couldn't load",
      href: "/admin/sponsors",
      icon: Handshake,
    },
    {
      label: "Volunteers",
      value: volunteers ? String(volunteers.length) : dash,
      hint: "on the roster",
      href: "/admin/volunteers",
      icon: Users,
    },
    {
      label: "Sponsor selection",
      value: window ? PHASE_TEXT[window.phase] : dash,
      hint: "project-picking window",
      href: "/admin/sponsors",
      icon: Timer,
      tone: window?.phase === "open" ? "good" : "neutral",
    },
  ];
}

export default async function LogisticsPage() {
  const statuses = await loadStatuses();

  return (
    <div className="space-y-8">
      <AdminPageHeading
        title="Logistics"
        description="Event setup at a glance, and a link to every page. Copy a link to send it to hackers, judges, volunteers, or sponsors."
      />

      <section aria-labelledby="glance-heading" className="space-y-3">
        <h3
          id="glance-heading"
          className="[font-family:var(--font-figtree)] text-sm font-bold uppercase tracking-wide text-[var(--text-secondary)]"
        >
          At a glance
        </h3>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {statuses.map(({ label, value, hint, href, icon: Icon, tone = "neutral" }) => (
            <li key={label} className="min-w-0">
              <Link
                href={href}
                className="group flex h-full items-center gap-3 rounded-2xl border bg-white/70 p-4 shadow-sm transition-colors hover:border-[var(--brand-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
              >
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-xl",
                    tone === "good" && "bg-emerald-50 text-emerald-700",
                    tone === "warn" && "bg-amber-50 text-amber-700",
                    tone === "neutral" && "bg-[var(--bg-primary-light)] text-[var(--brand-primary)]"
                  )}
                >
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium text-muted-foreground">{label}</span>
                  <span className="block text-xl font-black tabular-nums text-[var(--brand-secondary)]">
                    {value}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">{hint}</span>
                </span>
                <ArrowUpRight
                  className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="shortcuts-heading" className="space-y-3">
        <h3
          id="shortcuts-heading"
          className="[font-family:var(--font-figtree)] text-sm font-bold uppercase tracking-wide text-[var(--text-secondary)]"
        >
          Shortcuts
        </h3>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {SHORTCUT_GROUPS.map((group) => {
            const GroupIcon = GROUP_ICONS[group.id];
            return (
              <section
                key={group.id}
                aria-labelledby={`group-${group.id}`}
                className="min-w-0 rounded-2xl border bg-white/70 p-4 shadow-sm"
              >
                <div className="flex items-center gap-2">
                  <GroupIcon className="size-4 text-[var(--brand-primary)]" aria-hidden="true" />
                  <h4 id={`group-${group.id}`} className="font-semibold text-[var(--brand-secondary)]">
                    {group.title}
                  </h4>
                  <span className="ml-auto text-xs text-muted-foreground">{group.audience}</span>
                </div>
                <ul className="mt-3 divide-y">
                  {group.links.map((link) => {
                    const newTab = opensInNewTab(link.path);
                    return (
                      <li key={link.path} className="flex items-center gap-2 py-2">
                        <Link
                          href={link.path}
                          target={newTab ? "_blank" : undefined}
                          rel={newTab ? "noreferrer" : undefined}
                          className="group min-w-0 flex-1 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
                        >
                          <span className="flex items-center gap-1 text-sm font-semibold text-[var(--brand-secondary)] group-hover:text-[var(--brand-primary)]">
                            {link.label}
                            {newTab ? (
                              <ArrowUpRight className="size-3.5" aria-label="opens in a new tab" />
                            ) : null}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {link.description}{" "}
                            <code className="text-[11px] text-[var(--text-tertiary)]">{link.path}</code>
                          </span>
                        </Link>
                        <CopyLinkButton path={link.path} label={`${group.title} ${link.label}`} />
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </section>
    </div>
  );
}
