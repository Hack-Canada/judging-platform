import { withGeneralTrack } from "@/lib/general-track";
import { slugify } from "@/lib/judging/streams";

// Sponsor project selection: during a timed window (default 60 min) each
// sponsor picks up to N projects from their track, then judges only those.
// Pure logic lives here so the API route and the page agree, and so it's
// testable without a database.

export type SelectionConfig = {
  /** When an organizer opened the window; null = not opened yet. */
  opensAt: string | null;
  durationMinutes: number;
  maxPicks: number;
};

export const DEFAULT_SELECTION_CONFIG: SelectionConfig = {
  opensAt: null,
  durationMinutes: 60,
  maxPicks: 10,
};

const MAX_DURATION_MINUTES = 24 * 60;
const MAX_PICKS_LIMIT = 500;

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/** Coerce whatever is stored in judging_event_config into a valid config. */
export function normalizeSelectionConfig(raw: unknown): SelectionConfig {
  const value = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const opensAtRaw = typeof value.opensAt === "string" ? value.opensAt : null;
  const opensAt =
    opensAtRaw && !Number.isNaN(new Date(opensAtRaw).getTime()) ? opensAtRaw : null;
  return {
    opensAt,
    durationMinutes: clampInt(
      value.durationMinutes,
      1,
      MAX_DURATION_MINUTES,
      DEFAULT_SELECTION_CONFIG.durationMinutes
    ),
    maxPicks: clampInt(value.maxPicks, 1, MAX_PICKS_LIMIT, DEFAULT_SELECTION_CONFIG.maxPicks),
  };
}

export type SelectionPhase = "not_open" | "open" | "closed";

export type SelectionWindow = {
  phase: SelectionPhase;
  opensAt: string | null;
  closesAt: string | null;
};

export function getSelectionWindow(config: SelectionConfig, now: Date): SelectionWindow {
  if (!config.opensAt) return { phase: "not_open", opensAt: null, closesAt: null };
  const opens = new Date(config.opensAt).getTime();
  const closes = opens + config.durationMinutes * 60_000;
  const at = now.getTime();
  const phase: SelectionPhase = at < opens ? "not_open" : at < closes ? "open" : "closed";
  return {
    phase,
    opensAt: new Date(opens).toISOString(),
    closesAt: new Date(closes).toISOString(),
  };
}

export type SponsorOverrides = {
  /** Organizer-set pick limit for this sponsor; null = use the global limit. */
  maxPicks: number | null;
  /** Organizer-granted minutes on top of the shared window. */
  extraMinutes: number;
};

/** The config as one sponsor experiences it (their limit, their deadline). */
export function effectiveConfig(
  config: SelectionConfig,
  overrides: SponsorOverrides
): SelectionConfig {
  return {
    opensAt: config.opensAt,
    maxPicks: overrides.maxPicks ?? config.maxPicks,
    durationMinutes: config.durationMinutes + Math.max(0, overrides.extraMinutes),
  };
}

/** Validate an organizer-entered override; null clears it. */
export function normalizeOverrides(input: {
  maxPicks?: unknown;
  extraMinutes?: unknown;
}): { ok: true; value: Partial<SponsorOverrides> } | { ok: false; error: string } {
  const value: Partial<SponsorOverrides> = {};
  if (input.maxPicks !== undefined) {
    if (input.maxPicks === null) value.maxPicks = null;
    else if (
      typeof input.maxPicks === "number" &&
      Number.isInteger(input.maxPicks) &&
      input.maxPicks >= 1 &&
      input.maxPicks <= MAX_PICKS_LIMIT
    ) {
      value.maxPicks = input.maxPicks;
    } else {
      return { ok: false, error: `Pick limit must be a whole number from 1 to ${MAX_PICKS_LIMIT}.` };
    }
  }
  if (input.extraMinutes !== undefined) {
    if (
      typeof input.extraMinutes === "number" &&
      Number.isInteger(input.extraMinutes) &&
      input.extraMinutes >= 0 &&
      input.extraMinutes <= MAX_DURATION_MINUTES
    ) {
      value.extraMinutes = input.extraMinutes;
    } else {
      return { ok: false, error: "Extra time must be 0 or more whole minutes." };
    }
  }
  return { ok: true, value };
}

/** Every project is also in "General", same as the judge desk streams. */
export function projectInTrack(projectTracks: string[], track: string): boolean {
  const target = slugify(track);
  if (!target) return false;
  return withGeneralTrack(projectTracks).some((t) => slugify(t) === target);
}

export type PickCheck = { ok: true } | { ok: false; status: number; error: string };

/** Server-side rules for adding or removing a pick. */
export function checkPick(input: {
  window: SelectionWindow;
  maxPicks: number;
  /** Sponsor already locked in their picks. */
  locked: boolean;
  sponsorTrack: string | null;
  projectTracks: string[] | null;
  currentPickIds: string[];
  projectId: string;
  picked: boolean;
}): PickCheck {
  const { window, maxPicks, locked, sponsorTrack, projectTracks, currentPickIds, projectId, picked } =
    input;

  if (!sponsorTrack) {
    return { ok: false, status: 409, error: "Your sponsor account has no track assigned yet." };
  }
  if (locked) {
    return {
      ok: false,
      status: 409,
      error: "You've locked in your picks. Ask an organizer to unlock them if you need a change.",
    };
  }
  if (window.phase === "not_open") {
    return { ok: false, status: 409, error: "Project selection hasn't opened yet." };
  }
  if (window.phase === "closed") {
    return { ok: false, status: 409, error: "Project selection has closed. Your picks are locked." };
  }
  if (!picked) return { ok: true };

  if (!projectTracks) {
    return { ok: false, status: 404, error: "Project not found." };
  }
  if (!projectInTrack(projectTracks, sponsorTrack)) {
    return { ok: false, status: 400, error: "That project didn't apply to your track." };
  }
  if (currentPickIds.includes(projectId)) return { ok: true };
  if (currentPickIds.length >= maxPicks) {
    return {
      ok: false,
      status: 409,
      error: `You've already picked ${maxPicks} ${maxPicks === 1 ? "project" : "projects"}. Remove one to pick another.`,
    };
  }
  return { ok: true };
}

/**
 * Organizer edits to a sponsor's picks. Ignores the window and the lock (that's
 * the point: fixing a sponsor's list), but keeps the track and limit rules.
 */
export function checkAdminPick(input: {
  maxPicks: number;
  sponsorTrack: string | null;
  projectTracks: string[] | null;
  currentPickIds: string[];
  projectId: string;
  picked: boolean;
}): PickCheck {
  const { maxPicks, sponsorTrack, projectTracks, currentPickIds, projectId, picked } = input;
  if (!sponsorTrack) {
    return { ok: false, status: 409, error: "Give this sponsor a track first." };
  }
  if (!picked) return { ok: true };
  if (!projectTracks) return { ok: false, status: 404, error: "Project not found." };
  if (!projectInTrack(projectTracks, sponsorTrack)) {
    return { ok: false, status: 400, error: `That project didn't apply to ${sponsorTrack}.` };
  }
  if (currentPickIds.includes(projectId)) return { ok: true };
  if (currentPickIds.length >= maxPicks) {
    return {
      ok: false,
      status: 409,
      error: `This sponsor is at their limit of ${maxPicks}. Raise their limit or remove a pick first.`,
    };
  }
  return { ok: true };
}

/** Rules for locking in picks early (before the window closes on its own). */
export function checkLock(input: {
  window: SelectionWindow;
  locked: boolean;
  pickCount: number;
}): PickCheck {
  if (input.locked) return { ok: true };
  if (input.window.phase !== "open") {
    return { ok: false, status: 409, error: "Picks can only be locked while selection is open." };
  }
  if (input.pickCount < 1) {
    return { ok: false, status: 400, error: "Pick at least one project before locking in." };
  }
  return { ok: true };
}

/** Can the sponsor start judging yet? */
export function picksFinal(window: SelectionWindow, locked: boolean): boolean {
  return locked || window.phase === "closed";
}

export type SponsorStatus = "no_track" | "waiting" | "picking" | "locked" | "closed";

/** One-word status for the admin sponsors table. */
export function sponsorStatus(input: {
  track: string | null;
  window: SelectionWindow;
  locked: boolean;
}): SponsorStatus {
  if (!input.track) return "no_track";
  if (input.locked) return "locked";
  if (input.window.phase === "closed") return "closed";
  if (input.window.phase === "open") return "picking";
  return "waiting";
}

/** Judge identity stamped on the sponsor's votes in `judgments`. */
export function sponsorJudgeCode(companyName: string): string {
  return `sponsor-${slugify(companyName) || "unknown"}`;
}

/** Judge desk link locked to the sponsor's track and their picked projects. */
export function buildSponsorJudgingHref(input: {
  companyName: string;
  track: string;
  projectIds: string[];
}): string {
  const params = new URLSearchParams({
    code: sponsorJudgeCode(input.companyName),
    stream: slugify(input.track),
    projects: input.projectIds.join(","),
  });
  return `/judging?${params.toString()}`;
}
