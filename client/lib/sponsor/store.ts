import { getSql } from "@/lib/db";
import { cached, invalidate } from "@/lib/server-cache";
import { ensureJudgingTables } from "@/lib/judging/db-setup";
import { loadProjectRows } from "@/lib/judging/get-data";
import type { JudgingProject } from "@/lib/judging/types";
import { DEMO_SPONSOR_EMAIL } from "@/db/queries";
import type { NewSponsorInput } from "@/lib/people/validate";
import { getOrganizerTracksSafe } from "@/lib/tracks";
import {
  effectiveConfig,
  normalizeSelectionConfig,
  projectInTrack,
  type SelectionConfig,
  type SponsorOverrides,
} from "./selection";

// Server-side reads/writes for sponsor project selection. The window config
// lives in judging_event_config (key 'sponsor_selection'); picks live in
// sponsor_project_picks (db/migrations/0001_sponsor_track_picks.sql).

const CONFIG_KEY = "sponsor_selection";

const CONFIG_CACHE_KEY = "sponsor-selection-config";

/** Read by every sponsor poll and the admin page; cached 2s per instance. */
export function getSelectionConfig(options: { fresh?: boolean } = {}): Promise<SelectionConfig> {
  if (options.fresh) invalidate(CONFIG_CACHE_KEY);
  return cached(CONFIG_CACHE_KEY, 2_000, async () => {
    await ensureJudgingTables();
    const sql = getSql();
    const rows = await sql`
      SELECT value FROM judging_event_config WHERE key = ${CONFIG_KEY}
    `;
    return normalizeSelectionConfig(rows[0]?.value);
  });
}

export async function saveSelectionConfig(config: SelectionConfig): Promise<SelectionConfig> {
  await ensureJudgingTables();
  const next = normalizeSelectionConfig(config);
  const payload = JSON.stringify(next);
  const sql = getSql();
  await sql`
    INSERT INTO judging_event_config (key, value, updated_at)
    VALUES (${CONFIG_KEY}, ${payload}::jsonb, now())
    ON CONFLICT (key) DO UPDATE
    SET value = ${payload}::jsonb, updated_at = now()
  `;
  invalidate(CONFIG_CACHE_KEY);
  return next;
}

export type SponsorAccount = {
  id: string;
  companyName: string;
  track: string | null;
  /** ISO time the sponsor locked in their picks; null = still editable. */
  picksLockedAt: string | null;
} & SponsorOverrides;

type SponsorRow = Record<string, unknown>;

function toAccount(row: SponsorRow): SponsorAccount {
  const maxPicks = row.max_picks === null || row.max_picks === undefined ? null : Number(row.max_picks);
  return {
    id: String(row.id),
    companyName: String(row.company_name),
    track: cleanTrack(row.track),
    picksLockedAt: row.picks_locked_at ? new Date(String(row.picks_locked_at)).toISOString() : null,
    maxPicks: Number.isFinite(maxPicks) ? maxPicks : null,
    extraMinutes: Number(row.extra_minutes ?? 0) || 0,
  };
}

/** Global config with this sponsor's own limit and deadline applied. */
export async function getSponsorConfig(sponsor: SponsorOverrides): Promise<SelectionConfig> {
  return effectiveConfig(await getSelectionConfig(), sponsor);
}

function cleanTrack(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Demo stand-in for "the logged-in sponsor" until real auth exists. */
export async function getDemoSponsor(): Promise<SponsorAccount | null> {
  const sql = getSql();
  // to_jsonb keeps this working (nulls) before the migration adds the columns.
  const rows = await sql`
    SELECT id, company_name,
           to_jsonb(s) ->> 'track' AS track,
           to_jsonb(s) ->> 'picks_locked_at' AS picks_locked_at,
           to_jsonb(s) ->> 'max_picks' AS max_picks,
           to_jsonb(s) ->> 'extra_minutes' AS extra_minutes
    FROM sponsors s
    WHERE contact_email = ${DEMO_SPONSOR_EMAIL}
  `;
  return rows[0] ? toAccount(rows[0]) : null;
}

export async function getSponsorById(sponsorId: string): Promise<SponsorAccount | null> {
  const sql = getSql();
  const rows = await sql`
    SELECT id, company_name, track, picks_locked_at, max_picks, extra_minutes
    FROM sponsors
    WHERE id::text = ${sponsorId}
  `;
  return rows[0] ? toAccount(rows[0]) : null;
}

/** Projects that applied to the given track. */
export async function getTrackProjects(track: string): Promise<JudgingProject[]> {
  const projects = await loadProjectRows();
  return projects.filter((p) => projectInTrack(p.tracks, track));
}

export async function getProjectTracks(projectId: string): Promise<string[] | null> {
  const sql = getSql();
  const rows = await sql`SELECT tracks FROM projects WHERE id::text = ${projectId}`;
  if (!rows[0]) return null;
  return (rows[0].tracks as string[] | null) ?? [];
}

export async function getPickIds(sponsorId: string): Promise<string[]> {
  const sql = getSql();
  const rows = await sql`
    SELECT project_id FROM sponsor_project_picks
    WHERE sponsor_id = ${sponsorId}
    ORDER BY created_at ASC
  `;
  return rows.map((r) => String(r.project_id));
}

/**
 * Add a pick. The count check lives in the INSERT itself so a double-click
 * can't slip past the limit between the read and the write.
 */
export async function addPick(
  sponsorId: string,
  projectId: string,
  maxPicks: number
): Promise<void> {
  const sql = getSql();
  await sql`
    INSERT INTO sponsor_project_picks (sponsor_id, project_id)
    SELECT ${sponsorId}, ${projectId}::uuid
    WHERE (SELECT count(*) FROM sponsor_project_picks WHERE sponsor_id = ${sponsorId}) < ${maxPicks}
    ON CONFLICT DO NOTHING
  `;
}

export async function removePick(sponsorId: string, projectId: string): Promise<void> {
  const sql = getSql();
  await sql`
    DELETE FROM sponsor_project_picks
    WHERE sponsor_id = ${sponsorId} AND project_id::text = ${projectId}
  `;
}

export async function lockPicks(sponsorId: string): Promise<string> {
  const sql = getSql();
  const rows = await sql`
    UPDATE sponsors
    SET picks_locked_at = COALESCE(picks_locked_at, now())
    WHERE id = ${sponsorId}
    RETURNING picks_locked_at
  `;
  return new Date(rows[0].picks_locked_at).toISOString();
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export type AdminSponsorRow = SponsorAccount & {
  contactName: string;
  contactEmail: string;
  pickCount: number;
};

export async function listSponsorsForAdmin(): Promise<AdminSponsorRow[]> {
  const sql = getSql();
  const rows = await sql`
    SELECT s.id, s.company_name, s.contact_name, s.contact_email, s.track,
           s.picks_locked_at, s.max_picks, s.extra_minutes,
           (SELECT count(*)::int FROM sponsor_project_picks p WHERE p.sponsor_id = s.id)
             AS pick_count
    FROM sponsors s
    ORDER BY s.company_name ASC
  `;
  return rows.map((r) => ({
    ...toAccount(r),
    contactName: r.contact_name,
    contactEmail: r.contact_email,
    pickCount: r.pick_count,
  }));
}

/**
 * Tracks a sponsor can be given: the organizer list (in their order) plus any
 * other track already on a submission, each with how many projects entered it.
 */
export async function getTrackOptions(): Promise<{ track: string; count: number }[]> {
  const sql = getSql();
  const [rows, organizerTracks] = await Promise.all([
    sql`
      SELECT t AS track, count(*)::int AS count
      FROM projects, unnest(tracks) AS t
      GROUP BY t
      ORDER BY t ASC
    `,
    getOrganizerTracksSafe(),
  ]);
  const counts = new Map<string, number>(rows.map((r) => [String(r.track), Number(r.count)]));
  const listed = new Set(organizerTracks);
  return [
    ...organizerTracks.map((track) => ({ track, count: counts.get(track) ?? 0 })),
    ...[...counts]
      .filter(([track]) => !listed.has(track))
      .map(([track, count]) => ({ track, count })),
  ];
}

/**
 * Change a sponsor's track. Picks only make sense within one track, so a
 * track change clears existing picks and the lock.
 */
export async function setSponsorTrack(
  sponsorId: string,
  track: string | null
): Promise<boolean> {
  const sql = getSql();
  const rows = await sql`
    UPDATE sponsors SET track = ${track}, picks_locked_at = NULL
    WHERE id::text = ${sponsorId}
    RETURNING id
  `;
  if (!rows.length) return false;
  await sql`DELETE FROM sponsor_project_picks WHERE sponsor_id::text = ${sponsorId}`;
  return true;
}

export async function unlockPicks(sponsorId: string): Promise<boolean> {
  const sql = getSql();
  const rows = await sql`
    UPDATE sponsors SET picks_locked_at = NULL WHERE id::text = ${sponsorId} RETURNING id
  `;
  return rows.length > 0;
}

/** Organizer overrides for one sponsor (limit and/or extra minutes). */
export async function setSponsorOverrides(
  sponsorId: string,
  overrides: Partial<SponsorOverrides>
): Promise<boolean> {
  const sql = getSql();
  const setLimit = overrides.maxPicks !== undefined;
  const setExtra = overrides.extraMinutes !== undefined;
  const rows = await sql`
    UPDATE sponsors SET
      max_picks     = CASE WHEN ${setLimit} THEN ${overrides.maxPicks ?? null}::int ELSE max_picks END,
      extra_minutes = CASE WHEN ${setExtra} THEN ${overrides.extraMinutes ?? 0}::int ELSE extra_minutes END
    WHERE id::text = ${sponsorId}
    RETURNING id
  `;
  return rows.length > 0;
}

/** Insert a sponsor added by an organizer; null when that email is already taken. */
export async function createSponsor(input: NewSponsorInput): Promise<string | null> {
  const sql = getSql();
  const rows = await sql`
    INSERT INTO sponsors (company_name, contact_name, contact_email, track)
    SELECT ${input.companyName}, ${input.contactName}, ${input.contactEmail}, ${input.track}
    WHERE NOT EXISTS (SELECT 1 FROM sponsors WHERE lower(contact_email) = ${input.contactEmail})
    RETURNING id
  `;
  return rows[0] ? String(rows[0].id) : null;
}

/** Remove a sponsor; their picks and schedule assignments cascade. */
export async function deleteSponsor(sponsorId: string): Promise<boolean> {
  const sql = getSql();
  const rows = await sql`DELETE FROM sponsors WHERE id::text = ${sponsorId} RETURNING id`;
  return rows.length > 0;
}
