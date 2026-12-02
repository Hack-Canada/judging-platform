"use client";

import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Github,
  Globe,
  MapPin,
  Play,
  Users,
  type LucideIcon,
} from "lucide-react";

import {
  deriveSlotStatus,
  formatRelativeUntil,
  formatSlotRange,
  formatTeamLabel,
  getDisplayDescription,
  getTimeRemaining,
  isValidRoom,
  resolveSlotRoom,
} from "@/lib/judging/format";
import type {
  JudgingProject,
  JudgingProjectLinkKind,
  SkipReason,
} from "@/lib/judging/types";
import { cn } from "@/lib/utils";

const SKIP_LABELS: Record<SkipReason, string> = {
  absent: "absent",
  not_ready: "not ready",
  wrong_track: "wrong track",
};

type ProjectPanelProps = {
  project: JudgingProject;
  slotStartTime?: string;
  slotEndTime?: string;
  slotRoom?: string | null;
  isJudged: boolean;
  isSkipped: boolean;
  skipReason?: SkipReason;
  notScheduled: boolean;
  multipleSlots: boolean;
  nowMs: number;
  position: number;
  total: number;
  onPrev?: () => void;
  onNext?: () => void;
};

type Status = { label: string; tone: "live" | "next" | "done" | "skipped" | "late" | "muted" };

function statusFor(props: ProjectPanelProps): Status {
  const { isJudged, isSkipped, skipReason, notScheduled, slotStartTime, slotEndTime, nowMs } = props;
  if (isJudged && isSkipped) {
    return { label: skipReason ? `Skipped · ${SKIP_LABELS[skipReason]}` : "Skipped", tone: "skipped" };
  }
  if (isJudged) return { label: "Reviewed", tone: "done" };
  if (notScheduled || !slotStartTime || !slotEndTime) return { label: "Not scheduled", tone: "muted" };

  const phase = deriveSlotStatus(slotStartTime, slotEndTime, nowMs);
  if (phase === "live") {
    const left = getTimeRemaining(slotEndTime, nowMs);
    return { label: `Live now · ${left.label} left`, tone: "live" };
  }
  if (phase === "upcoming") {
    return { label: `Up next · starts ${formatRelativeUntil(slotStartTime, nowMs)}`, tone: "next" };
  }
  return { label: "Slot ended · not reviewed yet", tone: "late" };
}

const TONES: Record<Status["tone"], string> = {
  live: "border-[color:var(--bg-danger)]/35 bg-[var(--bg-danger-light)] text-[var(--text-danger)]",
  next: "border-[color:var(--brand-primary)]/35 bg-[var(--bg-primary-light)] text-[var(--text-primary)]",
  done: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700",
  skipped: "border-[var(--bg-gray-dark)] bg-[var(--bg-gray)] text-[var(--text-secondary)]",
  late: "border-amber-500/35 bg-amber-500/10 text-amber-700",
  muted: "border-[var(--bg-gray-dark)] bg-[var(--bg-gray)] text-[var(--text-secondary)]",
};

const LINK_META: Record<JudgingProjectLinkKind, { label: string; icon: LucideIcon }> = {
  devpost: { label: "Devpost", icon: ExternalLink },
  github: { label: "GitHub", icon: Github },
  demo: { label: "Live demo", icon: Globe },
  video: { label: "Video", icon: Play },
};

/** The project being judged: who, when, where, and what it is. */
export function ProjectPanel(props: ProjectPanelProps) {
  const { project, slotStartTime, slotEndTime, slotRoom, multipleSlots, position, total, onPrev, onNext } =
    props;
  const status = statusFor(props);
  const room = resolveSlotRoom(slotRoom ?? null, project.room);
  const description = getDisplayDescription(project);

  return (
    <section
      aria-labelledby="judging-project-title"
      className="rounded-[1.5rem] border border-[color:var(--bg-gray-dark)]/65 bg-[var(--bg-white)] p-5 shadow-[0_10px_24px_rgba(15,42,67,0.06)] sm:p-7"
    >
      <div className="flex items-center justify-between gap-3">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
            TONES[status.tone],
          )}
        >
          {status.tone === "live" ? (
            <span className="size-1.5 animate-pulse rounded-full bg-[var(--bg-danger)]" aria-hidden />
          ) : null}
          {status.label}
        </span>
        <nav aria-label="Browse projects" className="flex items-center gap-1">
          <span className="mr-1 text-xs tabular-nums text-[var(--text-secondary)]">
            {position} / {total}
          </span>
          <NavButton label="Previous project" onClick={onPrev}>
            <ChevronLeft className="size-4" aria-hidden />
          </NavButton>
          <NavButton label="Next project" onClick={onNext}>
            <ChevronRight className="size-4" aria-hidden />
          </NavButton>
        </nav>
      </div>

      <h1
        id="judging-project-title"
        className="mt-4 break-words [font-family:var(--font-figtree)] text-3xl font-black leading-tight text-[var(--brand-secondary)] sm:text-4xl"
      >
        {project.name}
      </h1>

      <dl className="mt-4 grid gap-2 text-sm text-[var(--text-secondary)] sm:grid-cols-2">
        <Meta icon={<Users className="size-4" aria-hidden />} label="Team">
          {formatTeamLabel(project)}
        </Meta>
        <Meta icon={<Clock className="size-4" aria-hidden />} label="Time">
          {slotStartTime && slotEndTime ? formatSlotRange(slotStartTime, slotEndTime) : "Not scheduled"}
          {multipleSlots ? " · has more than one slot" : ""}
        </Meta>
        <Meta icon={<MapPin className="size-4" aria-hidden />} label="Location">
          {isValidRoom(room) ? room : "Table not assigned yet"}
        </Meta>
      </dl>

      {project.tracks.length > 0 ? (
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Tracks">
          {project.tracks.map((track) => (
            <li
              key={track}
              className="rounded-full bg-[var(--bg-light)] px-2.5 py-1 text-xs font-medium text-[var(--text-body)] ring-1 ring-[var(--bg-gray-dark)]/70"
            >
              {track}
            </li>
          ))}
        </ul>
      ) : null}

      {project.links.length > 0 ? (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Project links">
          {project.links.map((link) => {
            const { label, icon: Icon } = LINK_META[link.kind];
            return (
              <li key={link.kind}>
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--bg-gray-dark)] bg-[var(--bg-white)] px-3.5 text-sm font-semibold text-[var(--brand-secondary)] transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-primary-light)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
                >
                  <Icon className="size-4 text-[var(--text-primary)]" aria-hidden />
                  {label}
                  <ArrowUpRight className="size-3.5 text-[var(--text-secondary)]" aria-hidden />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
            );
          })}
        </ul>
      ) : null}

      {description ? (
        <p className="mt-5 whitespace-pre-line border-t border-[var(--bg-gray)] pt-5 text-[15px] leading-relaxed text-[var(--text-body)]">
          {description}
        </p>
      ) : null}
    </section>
  );
}

function Meta({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <span className="mt-0.5 text-[var(--text-primary)]">{icon}</span>
      <dt className="sr-only">{label}</dt>
      <dd className="min-w-0 break-words text-[var(--text-body)]">{children}</dd>
    </div>
  );
}

function NavButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={!onClick}
      onClick={onClick}
      className="flex size-9 items-center justify-center rounded-full border border-[var(--bg-gray-dark)] text-[var(--brand-secondary)] transition-colors hover:bg-[var(--bg-primary-light)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}
