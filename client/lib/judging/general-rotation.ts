// General judging rotation: every team pitches in General N times, each time
// in a different room. Pure (no DB) so the admin preview, the schedule rebuild
// and scripts/populate-test-event.mjs all agree on one layout.
//
// Layout: rounds run back to back. In round k (0-based) team i goes to room
// (i + k) mod R, at position floor(i / R) within the round. That means:
//   - no two teams share a room at the same time,
//   - a team is never in two places at once (rounds don't overlap),
//   - a team never visits the same room twice (k < R).

/** schedule_slots.track for General pitches: "General · Round 2". */
export const GENERAL_ROUND_PREFIX = "General · Round ";

export function generalRoundLabel(round: number): string {
  return `${GENERAL_ROUND_PREFIX}${round}`;
}

/** 2 for "General · Round 2", null for anything else. */
export function parseGeneralRound(track: string | null | undefined): number | null {
  if (!track?.startsWith(GENERAL_ROUND_PREFIX)) return null;
  const n = Number(track.slice(GENERAL_ROUND_PREFIX.length));
  return Number.isInteger(n) && n >= 1 ? n : null;
}

/** How many General visits each team makes: a whole number from 1 to the room count. */
export function clampPasses(raw: unknown, roomCount: number): number {
  const n = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
  const max = Math.max(1, roomCount);
  if (typeof n !== "number" || !Number.isFinite(n)) return 1;
  return Math.min(max, Math.max(1, Math.round(n)));
}

/** 10:00 local on the day of the earliest submission (or today). */
export function defaultScheduleStart(
  submittedAt: (string | Date | null | undefined)[],
  now: Date = new Date(),
): Date {
  const times = submittedAt
    .map((v) => (v ? new Date(v).getTime() : NaN))
    .filter((t) => Number.isFinite(t));
  const base = new Date(times.length ? Math.min(...times) : now.getTime());
  base.setHours(10, 0, 0, 0);
  return base;
}

export type RotationSlot = {
  projectId: string;
  /** 1-based. */
  round: number;
  room: string;
  scheduledAt: string;
  durationMinutes: number;
};

export function buildGeneralRotation(
  projectIds: string[],
  rooms: string[],
  passes: number,
  start: Date,
  slotMinutes: number,
): RotationSlot[] {
  if (projectIds.length === 0 || rooms.length === 0) return [];
  const R = rooms.length;
  const rounds = clampPasses(passes, R);
  const perRound = Math.ceil(projectIds.length / R);
  const slotMs = slotMinutes * 60_000;

  const slots: RotationSlot[] = [];
  for (let k = 0; k < rounds; k++) {
    projectIds.forEach((projectId, i) => {
      const position = k * perRound + Math.floor(i / R);
      slots.push({
        projectId,
        round: k + 1,
        room: rooms[(i + k) % R],
        scheduledAt: new Date(start.getTime() + position * slotMs).toISOString(),
        durationMinutes: slotMinutes,
      });
    });
  }
  return slots;
}

export type RotationSummary = {
  teams: number;
  rooms: number;
  passes: number;
  pitches: number;
  /** Pitches each room hosts per round (the busiest room). */
  perRoomPerRound: number;
  roundMinutes: number;
  totalMinutes: number;
};

export function summarizeRotation(
  teams: number,
  rooms: number,
  passes: number,
  slotMinutes: number,
): RotationSummary {
  const p = clampPasses(passes, rooms);
  const perRoomPerRound = rooms > 0 ? Math.ceil(teams / rooms) : 0;
  const roundMinutes = perRoomPerRound * slotMinutes;
  return {
    teams,
    rooms,
    passes: p,
    pitches: teams * p,
    perRoomPerRound,
    roundMinutes,
    totalMinutes: roundMinutes * p,
  };
}
