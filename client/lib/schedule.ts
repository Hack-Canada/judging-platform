import type { Project } from "@/lib/queries";
import { getSql } from "@/lib/db";
import {
  buildGeneralRotation,
  defaultScheduleStart,
  GENERAL_ROUND_PREFIX,
  generalRoundLabel,
} from "@/lib/judging/general-rotation";
import { CACHE_KEYS, invalidate } from "@/lib/server-cache";

// Draft schedule generation. Until the real `schedule_slots` table exists
// (see db/schedule-schema.sql), we derive a plausible schedule from the
// submissions so the Admin schedule manager has something to show and edit.

export type ScheduleSlot = {
  id: string; // project id
  projectName: string;
  track: string;
  room: string;
  scheduledAt: string; // ISO
  durationMinutes: number;
};

// Eight judging rooms; scripts/populate-test-event.mjs uses the same names.
export const DEFAULT_ROOMS = [
  "Room 101",
  "Room 102",
  "Room 103",
  "Room 104",
  "Room 105",
  "Room 106",
  "Room 107",
  "Room 108",
];
export const DEFAULT_DURATION_MINUTES = 5;

/**
 * The General judging rotation: every team pitches `passes` times, each in a
 * different room (see lib/judging/general-rotation.ts). Pitches start at
 * 10:00 local on the day of the earliest submission (fallback: today).
 */
export function deriveSchedule(
  projects: Project[],
  rooms: string[] = DEFAULT_ROOMS,
  durationMinutes: number = DEFAULT_DURATION_MINUTES,
  passes = 1,
): ScheduleSlot[] {
  const names = new Map(projects.map((p) => [p.id, p.project_name]));
  const start = defaultScheduleStart(projects.map((p) => p.submitted_at));
  return buildGeneralRotation(
    projects.map((p) => p.id),
    rooms,
    passes,
    start,
    durationMinutes,
  ).map((s) => ({
    id: s.projectId,
    projectName: names.get(s.projectId) ?? "",
    track: generalRoundLabel(s.round),
    room: s.room,
    scheduledAt: s.scheduledAt,
    durationMinutes: s.durationMinutes,
  }));
}

/**
 * Replaces the whole pitch schedule with the General rotation, in one
 * transaction. Manual moves and added pitches are discarded.
 */
export async function rebuildSchedule(projects: Project[], passes: number): Promise<number> {
  const sql = getSql();
  const draft = deriveSchedule(projects, DEFAULT_ROOMS, DEFAULT_DURATION_MINUTES, passes);
  await sql.transaction([
    sql`DELETE FROM schedule_slots`,
    sql`
      INSERT INTO schedule_slots (project_id, room, track, scheduled_at, duration_minutes)
      SELECT * FROM unnest(
        ${draft.map((s) => s.id)}::uuid[], ${draft.map((s) => s.room)}::text[],
        ${draft.map((s) => s.track)}::text[], ${draft.map((s) => s.scheduledAt)}::timestamptz[],
        ${draft.map((s) => s.durationMinutes)}::int[]
      )
    `,
  ]);
  invalidate(CACHE_KEYS.schedule, CACHE_KEYS.projectScheduleSlots);
  return draft.length;
}

// ---------------------------------------------------------------------------
// Persistence. The schedule lives in `schedule_slots` (db/schedule-slots.sql)
// so admin edits — nudges, delays, room/track/time overrides — actually save.
// `id` here is the schedule_slots row id (not the project id).
// ---------------------------------------------------------------------------

// Seed the table once from the derived draft, so there's a schedule to edit.
// No-op if slots already exist. Returns the number of rows inserted.
export async function seedScheduleIfEmpty(
  projects: Project[],
  passes = 1,
): Promise<number> {
  const sql = getSql();
  const existing = await sql`SELECT count(*)::int AS c FROM schedule_slots`;
  if (existing[0].c > 0 || projects.length === 0) return 0;

  const draft = deriveSchedule(projects, DEFAULT_ROOMS, DEFAULT_DURATION_MINUTES, passes);
  const projectIds = draft.map((s) => s.id);
  const rooms = draft.map((s) => s.room);
  const tracks = draft.map((s) => s.track);
  const times = draft.map((s) => s.scheduledAt);
  const durations = draft.map((s) => s.durationMinutes);

  await sql`
    INSERT INTO schedule_slots (project_id, room, track, scheduled_at, duration_minutes)
    SELECT * FROM unnest(
      ${projectIds}::uuid[], ${rooms}::text[], ${tracks}::text[],
      ${times}::timestamptz[], ${durations}::int[]
    )
  `;
  invalidate(CACHE_KEYS.schedule, CACHE_KEYS.projectScheduleSlots);
  return draft.length;
}

// ---------------------------------------------------------------------------
// Late teams. The rotation is built once (first admin visit, or "Rebuild
// schedule"); anyone who submits afterwards is slotted in here instead of
// being left without a pitch.
// ---------------------------------------------------------------------------

/** Serializes concurrent placements so two late teams can't take the same cell. */
const PLACEMENT_LOCK = 724_215;
/** Teams per transaction when catching up many at once. */
const PLACEMENT_CHUNK = 25;

/**
 * One statement = one more General slot for `projectId`, in the earliest free
 * cell on the schedule's 5-minute grid that is:
 *   - not in the past,
 *   - free in that room for the whole slot (overlap check, so nudged pitches count),
 *   - in a room this team hasn't used,
 *   - at a time this team isn't pitching anywhere else.
 * Inserts nothing if the team already has `passes` slots or there's no
 * schedule yet (the first admin visit builds the full rotation instead).
 */
function nextGeneralSlotQuery(sql: ReturnType<typeof getSql>, projectId: string, passes: number) {
  const dur = DEFAULT_DURATION_MINUTES;
  return sql`
    INSERT INTO schedule_slots (project_id, room, track, scheduled_at, duration_minutes)
    SELECT ${projectId}::uuid, c.room,
           ${GENERAL_ROUND_PREFIX} || ((SELECT count(*) FROM schedule_slots WHERE project_id = ${projectId}::uuid) + 1),
           c.at, ${dur}::int
    FROM (
      SELECT r.room, r.ord, g.t, b.base + g.t * make_interval(mins => ${dur}::int) AS at
      FROM (
        SELECT CASE
                 WHEN now() > min(scheduled_at) THEN
                   min(scheduled_at)
                   + ceil(extract(epoch FROM now() - min(scheduled_at)) / (${dur}::int * 60))::float8
                     * make_interval(mins => ${dur}::int)
                 ELSE min(scheduled_at)
               END AS base
        FROM schedule_slots
      ) b,
      unnest(${DEFAULT_ROOMS}::text[]) WITH ORDINALITY AS r(room, ord),
      generate_series(0, 2000) AS g(t)
      WHERE b.base IS NOT NULL
    ) c
    WHERE (SELECT count(*) FROM schedule_slots WHERE project_id = ${projectId}::uuid) < ${passes}
      AND NOT EXISTS (
        SELECT 1 FROM schedule_slots s
        WHERE s.room = c.room
          AND s.scheduled_at < c.at + make_interval(mins => ${dur}::int)
          AND s.scheduled_at + make_interval(mins => s.duration_minutes) > c.at
      )
      AND NOT EXISTS (
        SELECT 1 FROM schedule_slots s
        WHERE s.project_id = ${projectId}::uuid
          AND (
            s.room = c.room
            OR (s.scheduled_at < c.at + make_interval(mins => ${dur}::int)
                AND s.scheduled_at + make_interval(mins => s.duration_minutes) > c.at)
          )
      )
    ORDER BY c.t, c.ord
    LIMIT 1
    RETURNING 1
  `;
}

/** Gives each team its missing General slots. Returns how many slots were added. */
export async function scheduleTeams(projectIds: string[], passes: number): Promise<number> {
  if (!projectIds.length) return 0;
  const sql = getSql();
  let added = 0;
  for (let i = 0; i < projectIds.length; i += PLACEMENT_CHUNK) {
    const chunk = projectIds.slice(i, i + PLACEMENT_CHUNK);
    const results = await sql.transaction([
      sql`SELECT pg_advisory_xact_lock(${PLACEMENT_LOCK})`,
      ...chunk.flatMap((id) => Array.from({ length: passes }, () => nextGeneralSlotQuery(sql, id, passes))),
    ]);
    added += results.slice(1).reduce((n, rows) => n + rows.length, 0);
  }
  if (added) invalidate(CACHE_KEYS.schedule, CACHE_KEYS.projectScheduleSlots);
  return added;
}

/** Teams with no pitch slot at all (only meaningful once a schedule exists). */
export async function countUnscheduledProjects(): Promise<number> {
  const sql = getSql();
  const rows = await sql`
    SELECT CASE WHEN EXISTS (SELECT 1 FROM schedule_slots)
                THEN (SELECT count(*)::int FROM projects p
                      WHERE NOT EXISTS (SELECT 1 FROM schedule_slots s WHERE s.project_id = p.id))
                ELSE 0 END AS n
  `;
  return Number(rows[0]?.n ?? 0);
}

/** Slots in every team that has none yet (e.g. submitted after the rotation was built). */
export async function scheduleUnscheduledProjects(passes: number): Promise<number> {
  const sql = getSql();
  const rows = await sql`
    SELECT p.id FROM projects p
    WHERE EXISTS (SELECT 1 FROM schedule_slots)
      AND NOT EXISTS (SELECT 1 FROM schedule_slots s WHERE s.project_id = p.id)
    ORDER BY p.submitted_at ASC NULLS LAST, p.project_name ASC
  `;
  return scheduleTeams(rows.map((r) => String(r.id)), passes);
}

export async function countScheduleSlots(): Promise<number> {
  const sql = getSql();
  const rows = await sql`SELECT count(*)::int AS c FROM schedule_slots`;
  return Number(rows[0]?.c ?? 0);
}

export async function getScheduleSlots(): Promise<ScheduleSlot[]> {
  const sql = getSql();
  const rows = await sql`
    SELECT s.id, s.room, s.track, s.scheduled_at, s.duration_minutes,
           p.project_name
    FROM schedule_slots s
    JOIN projects p ON p.id = s.project_id
    ORDER BY s.scheduled_at ASC, s.room ASC
  `;
  return rows.map((r) => ({
    id: r.id,
    projectName: r.project_name,
    track: r.track ?? "General",
    room: r.room,
    scheduledAt: new Date(r.scheduled_at).toISOString(),
    durationMinutes: r.duration_minutes,
  }));
}

export type SlotUpdate = {
  room?: string;
  track?: string | null;
  scheduledAt?: string;
  durationMinutes?: number;
};

export async function updateSlot(
  id: string,
  fields: SlotUpdate,
): Promise<ScheduleSlot | null> {
  const sql = getSql();
  const rows = await sql`
    UPDATE schedule_slots s SET
      room             = COALESCE(${fields.room ?? null}, s.room),
      track            = COALESCE(${fields.track ?? null}, s.track),
      scheduled_at     = COALESCE(${fields.scheduledAt ?? null}::timestamptz, s.scheduled_at),
      duration_minutes = COALESCE(${fields.durationMinutes ?? null}, s.duration_minutes),
      updated_at       = now()
    WHERE s.id = ${id}
    RETURNING s.id, s.room, s.track, s.scheduled_at, s.duration_minutes,
              (SELECT project_name FROM projects WHERE id = s.project_id) AS project_name
  `;
  invalidate(CACHE_KEYS.schedule, CACHE_KEYS.projectScheduleSlots);
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    projectName: r.project_name,
    track: r.track ?? "General",
    room: r.room,
    scheduledAt: new Date(r.scheduled_at).toISOString(),
    durationMinutes: r.duration_minutes,
  };
}

export async function deleteSlot(id: string): Promise<boolean> {
  const sql = getSql();
  const rows =
    await sql`DELETE FROM schedule_slots WHERE id = ${id} RETURNING id`;
  invalidate(CACHE_KEYS.schedule, CACHE_KEYS.projectScheduleSlots);
  return rows.length > 0;
}

export async function createSlot(input: {
  projectId: string;
  room: string;
  track: string | null;
  scheduledAt: string;
  durationMinutes: number;
}): Promise<ScheduleSlot | null> {
  const sql = getSql();
  const rows = await sql`
    INSERT INTO schedule_slots (project_id, room, track, scheduled_at, duration_minutes)
    VALUES (${input.projectId}, ${input.room}, ${input.track},
            ${input.scheduledAt}::timestamptz, ${input.durationMinutes})
    RETURNING id, room, track, scheduled_at, duration_minutes,
              (SELECT project_name FROM projects WHERE id = ${input.projectId}) AS project_name
  `;
  invalidate(CACHE_KEYS.schedule, CACHE_KEYS.projectScheduleSlots);
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    projectName: r.project_name,
    track: r.track ?? "General",
    room: r.room,
    scheduledAt: new Date(r.scheduled_at).toISOString(),
    durationMinutes: r.duration_minutes,
  };
}

// Shift every slot by N minutes (global delay). Returns rows affected.
export async function applyGlobalDelay(minutes: number): Promise<number> {
  const sql = getSql();
  const rows = await sql`
    UPDATE schedule_slots
    SET scheduled_at = scheduled_at + (${minutes} * interval '1 minute'),
        updated_at = now()
    RETURNING id
  `;
  invalidate(CACHE_KEYS.schedule, CACHE_KEYS.projectScheduleSlots);
  return rows.length;
}
