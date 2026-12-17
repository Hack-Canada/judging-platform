"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Clock, ExternalLink, Gavel, Loader2, Lock, MapPin, Plus, Search } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import { PortalPage, PortalPageHeader } from "@/components/portal/portal-page-header";
import { SectionLabel } from "@/components/portal/section-label";
import { formatTeamLabel, isValidRoom } from "@/lib/judging/format";
import type { JudgingProject, JudgingProjectLinkKind } from "@/lib/judging/types";
import {
  buildSponsorJudgingHref,
  getSelectionWindow,
  picksFinal,
  type SelectionConfig,
  type SelectionWindow,
} from "@/lib/sponsor/selection";
import { cn } from "@/lib/utils";

const POLL_MS = 15_000;

const LINK_LABEL: Record<JudgingProjectLinkKind, string> = {
  devpost: "Devpost",
  github: "GitHub",
  demo: "Demo",
  video: "Video",
};

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h ? 2 : 1, "0");
  const ss = String(s).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** Server renders in its own timezone; the browser re-renders in the viewer's. */
function ClockTime({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {formatClock(iso)}
    </time>
  );
}

type Props = {
  sponsor: {
    id: string;
    companyName: string;
    track: string | null;
    picksLockedAt: string | null;
    /** Minutes an organizer added to this sponsor's window. */
    extraMinutes?: number;
  };
  projects: JudgingProject[];
  initialConfig: SelectionConfig;
  initialPickIds: string[];
  serverNow: string;
};

export function SponsorJudging({
  sponsor,
  projects,
  initialConfig,
  initialPickIds,
  serverNow,
}: Props) {
  const [config, setConfig] = useState(initialConfig);
  const [pickIds, setPickIds] = useState(initialPickIds);
  const [query, setQuery] = useState("");
  const [showPickedOnly, setShowPickedOnly] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lockedAt, setLockedAt] = useState(sponsor.picksLockedAt);
  const [confirmLock, setConfirmLock] = useState(false);
  const [locking, setLocking] = useState(false);

  // Server-minus-client offset so the countdown follows the server's clock.
  // First render uses the server's timestamp as-is; the effect measures the offset.
  const offsetRef = useRef(0);
  const [now, setNow] = useState(() => new Date(serverNow).getTime());

  useEffect(() => {
    offsetRef.current = new Date(serverNow).getTime() - Date.now();
    const id = setInterval(() => setNow(Date.now() + offsetRef.current), 1000);
    return () => clearInterval(id);
  }, [serverNow]);

  const selection = useMemo(() => getSelectionWindow(config, new Date(now)), [config, now]);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/sponsor/picks", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.ok) return;
      offsetRef.current = new Date(data.serverNow).getTime() - Date.now();
      setConfig(data.config);
      setPickIds(data.pickIds);
      setLockedAt(data.picksLockedAt ?? null);
    } catch {
      // Offline or transient — keep the last known state.
    }
  }, []);

  // Pick up organizer changes (window opened, limit changed) without a reload.
  useEffect(() => {
    const id = setInterval(refresh, POLL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  // Re-sync as soon as the window flips between phases.
  const lastPhase = useRef(selection.phase);
  useEffect(() => {
    if (lastPhase.current !== selection.phase) {
      lastPhase.current = selection.phase;
      void refresh();
    }
  }, [selection.phase, refresh]);

  const pickedSet = useMemo(() => new Set(pickIds), [pickIds]);
  const atLimit = pickIds.length >= config.maxPicks;
  const locked = Boolean(lockedAt);
  const final = picksFinal(selection, locked);
  const isOpen = selection.phase === "open" && !locked;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const source =
      final || showPickedOnly
        ? projects.filter((p) => pickedSet.has(p.id))
        : projects;
    if (!q) return source;
    return source.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.team.toLowerCase().includes(q) ||
        p.members.some((m) => m.toLowerCase().includes(q)) ||
        (p.room ?? "").toLowerCase().includes(q)
    );
  }, [projects, pickedSet, query, showPickedOnly, final]);

  // Latest picks for the stable toggle below (rows are memoized so the 1s
  // countdown tick doesn't re-render the whole list).
  const pickIdsRef = useRef(pickIds);
  useEffect(() => {
    pickIdsRef.current = pickIds;
  }, [pickIds]);

  const toggle = useCallback(async (projectId: string) => {
    const previous = pickIdsRef.current;
    const picked = !previous.includes(projectId);
    setPending(projectId);
    setError(null);
    setPickIds(picked ? [...previous, projectId] : previous.filter((id) => id !== projectId));
    try {
      const res = await fetch("/api/sponsor/picks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, picked }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Couldn't save your pick.");
      setPickIds(data.pickIds);
    } catch (err) {
      setPickIds(previous);
      setError(err instanceof Error ? err.message : "Couldn't save your pick.");
      void refresh();
    } finally {
      setPending(null);
    }
  }, [refresh]);

  async function lockIn() {
    setLocking(true);
    setError(null);
    try {
      const res = await fetch("/api/sponsor/picks/lock", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Couldn't lock your picks.");
      setLockedAt(data.picksLockedAt);
      setPickIds(data.pickIds);
      setConfirmLock(false);
      setShowPickedOnly(false);
    } catch (err) {
      setConfirmLock(false);
      setError(err instanceof Error ? err.message : "Couldn't lock your picks.");
      void refresh();
    } finally {
      setLocking(false);
    }
  }

  const header = (
    <PortalPageHeader
      eyebrow="Sponsor"
      accent="sponsor"
      title="Judging"
      description={
        !sponsor.track
          ? undefined
          : final
            ? `The ${sponsor.track} projects you're judging.`
            : `Choose which ${sponsor.track} projects you'll judge, then judge only those.`
      }
    />
  );

  if (!sponsor.track) {
    return (
      <PortalPage>
        {header}
        <Notice>
          Your account isn&apos;t linked to a judging track yet. An organizer needs to assign
          one before you can pick projects.
        </Notice>
      </PortalPage>
    );
  }

  const judgeHref = buildSponsorJudgingHref({
    companyName: sponsor.companyName,
    track: sponsor.track,
    projectIds: pickIds,
  });

  return (
    <PortalPage>
      {header}

      {!final ? <HowItWorks maxPicks={config.maxPicks} durationMinutes={config.durationMinutes} /> : null}

      <StatusCard
        window={selection}
        locked={locked}
        now={now}
        picked={pickIds.length}
        maxPicks={config.maxPicks}
        durationMinutes={config.durationMinutes}
        judgeHref={judgeHref}
        extraMinutes={sponsor.extraMinutes ?? 0}
        onLock={() => setConfirmLock(true)}
      />

      <AlertDialog open={confirmLock} onOpenChange={(o) => !locking && setConfirmLock(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Lock in {pickIds.length} {pickIds.length === 1 ? "project" : "projects"}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              You&apos;ll judge only these projects and can start right away. After locking,
              you can&apos;t change your picks unless an organizer unlocks them.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={locking}>Keep picking</AlertDialogCancel>
            <AlertDialogAction
              disabled={locking}
              onClick={(e) => {
                e.preventDefault();
                void lockIn();
              }}
            >
              {locking ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />}
              Lock in picks
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <p aria-live="polite" className="sr-only">
        {`${pickIds.length} of ${config.maxPicks} projects picked`}
      </p>
      {error ? (
        <p
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 [font-family:var(--font-figtree)] text-sm text-red-800"
        >
          {error}
        </p>
      ) : null}

      {projects.length === 0 ? (
        <Notice>No projects have applied to {sponsor.track} yet.</Notice>
      ) : final && pickIds.length === 0 ? (
        <Notice>
          Selection closed before you picked any projects. Ask an organizer if you still need to
          judge.
        </Notice>
      ) : (
        <section className="hacker-card-enter flex flex-col gap-3" style={{ animationDelay: "120ms" }}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SectionLabel>
              {final
                ? `Your projects · ${pickIds.length}`
                : `${sponsor.track} · ${projects.length} projects`}
            </SectionLabel>
            <div className="flex flex-wrap items-center gap-2 [font-family:var(--font-figtree)]">
              {!final ? (
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={showPickedOnly}
                    onChange={(e) => setShowPickedOnly(e.target.checked)}
                    className="size-4 accent-[var(--bg-warning)]"
                  />
                  Picked only
                </label>
              ) : null}
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--text-secondary)]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search projects, teams, rooms"
                  aria-label="Search projects"
                  className="h-9 w-64 max-w-full rounded-full border border-[color:var(--bg-gray-dark)] bg-[var(--bg-white)] pl-9 pr-3 text-sm text-[var(--brand-secondary)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--bg-warning)]"
                />
              </div>
            </div>
          </div>

          {visible.length === 0 ? (
            <Notice>{query ? `No projects match “${query}”.` : "You haven't picked any projects yet."}</Notice>
          ) : (
            <ul className="flex flex-col gap-3">
              {visible.map((project) => (
                <ProjectRow
                  key={project.id}
                  project={project}
                  picked={pickedSet.has(project.id)}
                  canToggle={isOpen && (pickedSet.has(project.id) || !atLimit)}
                  showToggle={!final}
                  busy={pending === project.id}
                  onToggle={toggle}
                />
              ))}
            </ul>
          )}
        </section>
      )}
    </PortalPage>
  );
}

function HowItWorks({ maxPicks, durationMinutes }: { maxPicks: number; durationMinutes: number }) {
  const steps = [
    ["Pick", `Choose up to ${maxPicks} projects from your track. You have ${durationMinutes} minutes once selection opens.`],
    ["Lock in", "Happy with your list? Lock it in early. Otherwise it locks when time runs out."],
    ["Judge", "Visit only your picked projects on the judging desk."],
  ];
  return (
    <ol
      aria-label="How sponsor judging works"
      className="hacker-card-enter mb-4 grid gap-2 [font-family:var(--font-figtree)] sm:grid-cols-3"
      style={{ animationDelay: "60ms" }}
    >
      {steps.map(([title, body], i) => (
        <li
          key={title}
          className="flex gap-3 rounded-[1.25rem] border border-[color:var(--bg-gray-dark)]/60 bg-[var(--bg-white)] p-3 text-sm text-[var(--text-secondary)]"
        >
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--bg-warning-light)] text-xs font-black text-[#7a4f00]">
            {i + 1}
          </span>
          <span>
            <span className="block font-bold text-[var(--brand-secondary)]">{title}</span>
            {body}
          </span>
        </li>
      ))}
    </ol>
  );
}

function StatusCard({
  window,
  locked,
  now,
  picked,
  maxPicks,
  durationMinutes,
  judgeHref,
  extraMinutes,
  onLock,
}: {
  extraMinutes: number;
  window: SelectionWindow;
  locked: boolean;
  onLock: () => void;
  now: number;
  picked: number;
  maxPicks: number;
  durationMinutes: number;
  judgeHref: string;
}) {
  const base =
    "hacker-card-enter mb-5 flex flex-wrap items-center justify-between gap-4 rounded-[1.5rem] border p-4 shadow-[0_10px_24px_rgba(15,42,67,0.06)] [font-family:var(--font-figtree)] sm:p-5";

  if (window.phase === "not_open" && !locked) {
    return (
      <div className={cn(base, "border-[color:var(--bg-gray-dark)]/70 bg-[var(--bg-white)]")} style={{ animationDelay: "80ms" }}>
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-[var(--bg-warning-light)] text-[#7a4f00]">
            <Clock className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-bold text-[var(--brand-secondary)]">
              {window.opensAt ? (
                <>
                  Selection opens at <ClockTime iso={window.opensAt} />
                </>
              ) : (
                "Selection opens soon"
              )}
            </p>
            <p className="text-sm text-[var(--text-secondary)]">
              You&apos;ll have {durationMinutes} minutes to pick up to {maxPicks} projects. Browse
              the list below in the meantime.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (window.phase === "open" && !locked) {
    const remaining = new Date(window.closesAt!).getTime() - now;
    const urgent = remaining < 5 * 60_000;
    return (
      <div
        className={cn(base, "border-[color:var(--bg-warning)]/60 bg-[var(--bg-warning-light)]")}
        style={{ animationDelay: "80ms" }}
      >
        <div>
          <p className="[font-family:var(--font-jetbrains-mono)] text-xs font-semibold uppercase tracking-[0.12em] text-[#8a5a00]">
            Selection open · closes <ClockTime iso={window.closesAt!} />
            {extraMinutes > 0 ? ` · includes +${extraMinutes} min from organizers` : ""}
          </p>
          <p
            className={cn(
              "text-3xl font-black tabular-nums",
              urgent ? "text-red-700" : "text-[var(--brand-secondary)]"
            )}
            aria-label={`${formatCountdown(remaining)} left to pick`}
          >
            {formatCountdown(remaining)} <span className="text-base font-semibold">left</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <PickMeter picked={picked} maxPicks={maxPicks} />
          <button
            type="button"
            onClick={onLock}
            disabled={picked === 0}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--brand-secondary)] px-5 text-sm font-bold text-white transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--bg-warning)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Lock className="size-4" aria-hidden="true" />
            Lock in picks
          </button>
        </div>
        {urgent ? (
          <p className="basis-full text-sm font-semibold text-red-800" role="status">
            {picked === 0
              ? "Almost out of time. Pick at least one project or you won't have anything to judge."
              : "Almost out of time. Your picks lock automatically when the timer hits zero."}
          </p>
        ) : picked === 0 ? (
          <p className="basis-full text-sm text-[#7a4f00]">
            Tap <strong>Pick</strong> on any project below to add it to your list.
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={cn(base, "border-[color:var(--bg-gray-dark)]/70 bg-[var(--bg-white)]")}
      style={{ animationDelay: "80ms" }}
    >
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-[var(--bg-primary-light)] text-[var(--text-primary)]">
          <Lock className="size-5" aria-hidden="true" />
        </span>
        <div>
          <p className="font-bold text-[var(--brand-secondary)]">
            {locked ? "Picks locked in" : picked > 0 ? "Selection closed · picks locked" : "Selection closed"}
          </p>
          <p className="text-sm text-[var(--text-secondary)]">
            {picked > 0
              ? `You're judging ${picked} ${picked === 1 ? "project" : "projects"}. Need a change? Ask an organizer to unlock your picks.`
              : "You didn't pick any projects in time."}
          </p>
        </div>
      </div>
      {picked > 0 ? (
        <a
          href={judgeHref}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--brand-secondary)] px-5 text-sm font-bold text-white transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--bg-warning)] focus-visible:ring-offset-2"
        >
          <Gavel className="size-4" aria-hidden="true" />
          Start judging
        </a>
      ) : null}
    </div>
  );
}

function PickMeter({ picked, maxPicks }: { picked: number; maxPicks: number }) {
  const pct = Math.min(100, Math.round((picked / maxPicks) * 100));
  return (
    <div className="min-w-44">
      <p className="text-sm font-semibold text-[var(--brand-secondary)]">
        <span className="text-2xl font-black tabular-nums">{picked}</span> / {maxPicks} picked
      </p>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/70" aria-hidden="true">
        <div className="h-full rounded-full bg-[var(--bg-warning)] transition-[width]" style={{ width: `${pct}%` }} />
      </div>
      {picked >= maxPicks ? (
        <p className="mt-1 text-xs text-[#7a4f00]">Limit reached. Remove one to swap.</p>
      ) : null}
    </div>
  );
}

const ProjectRow = memo(function ProjectRow({
  project,
  picked,
  canToggle,
  showToggle,
  busy,
  onToggle,
}: {
  project: JudgingProject;
  picked: boolean;
  canToggle: boolean;
  showToggle: boolean;
  busy: boolean;
  onToggle: (projectId: string) => void;
}) {
  return (
    <li
      className={cn(
        "flex flex-wrap items-start justify-between gap-3 rounded-[1.25rem] border bg-[var(--bg-white)] p-4 shadow-[0_6px_16px_rgba(15,42,67,0.05)] [font-family:var(--font-figtree)] sm:p-5",
        picked ? "border-[color:var(--bg-warning)]" : "border-[color:var(--bg-gray-dark)]/70"
      )}
    >
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-bold text-[var(--brand-secondary)]">{project.name}</h3>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--text-secondary)]">
          <span>{formatTeamLabel(project)}</span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-4" aria-hidden="true" />
            {isValidRoom(project.room) ? project.room : "Room not assigned yet"}
          </span>
        </div>
        {project.links.length > 0 ? (
          <ul className="mt-2 flex flex-wrap gap-2" aria-label={`${project.name} links`}>
            {project.links.map((link) => (
              <li key={link.kind}>
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-[color:var(--bg-gray-dark)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-secondary)] hover:bg-[var(--bg-light)]"
                >
                  {LINK_LABEL[link.kind]}
                  <ExternalLink className="size-3" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {showToggle ? (
        <button
          type="button"
          onClick={() => onToggle(project.id)}
          disabled={!canToggle || busy}
          aria-pressed={picked}
          aria-label={picked ? `Remove ${project.name} from your picks` : `Pick ${project.name}`}
          className={cn(
            "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--bg-warning)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45",
            picked
              ? "bg-[var(--bg-warning)] text-[#3d2800] hover:opacity-90"
              : "border border-[color:var(--bg-gray-dark)] bg-[var(--bg-white)] text-[var(--brand-secondary)] hover:bg-[var(--bg-light)]"
          )}
        >
          {picked ? <Check className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
          {picked ? "Picked" : "Pick"}
        </button>
      ) : null}
    </li>
  );
});

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-[1.25rem] border border-dashed border-[var(--bg-gray-dark)] bg-[var(--bg-white)] p-5 [font-family:var(--font-figtree)] text-sm text-[var(--text-secondary)]">
      {children}
    </p>
  );
}
