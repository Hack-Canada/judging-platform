import { getSql } from "@/lib/db";
import { ensureJudgingTables } from "@/lib/judging/db-setup";
import { cached, invalidate } from "@/lib/server-cache";

// Organizer-managed list of judging tracks (sponsor challenges, prizes...).
// Hackers pick any number of these on the submission form; sponsors are
// assigned one of them on /admin/sponsors. Stored in judging_event_config
// under key 'tracks' as { tracks: string[] }.

const CONFIG_KEY = "tracks";
const CACHE_KEY = "organizer-tracks";
export const MAX_TRACK_LENGTH = 80;
export const MAX_TRACKS = 100;

/** Trim, drop empties/overlong, dedupe case-insensitively, keep first-seen order. */
export function normalizeTrackList(raw: unknown): string[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object" && Array.isArray((raw as { tracks?: unknown }).tracks)
      ? (raw as { tracks: unknown[] }).tracks
      : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    if (typeof item !== "string") continue;
    const name = item.trim().replace(/\s+/g, " ");
    if (!name || name.length > MAX_TRACK_LENGTH) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
    if (out.length >= MAX_TRACKS) break;
  }
  return out;
}

/**
 * The tracks a hacker picked, limited to the organizer list and spelled the
 * way the organizer wrote them. Unknown names are dropped.
 */
export function pickAllowedTracks(picked: unknown[], allowed: string[]): string[] {
  const byKey = new Map(allowed.map((t) => [t.toLowerCase(), t]));
  const out: string[] = [];
  for (const item of picked) {
    if (typeof item !== "string") continue;
    const match = byKey.get(item.trim().replace(/\s+/g, " ").toLowerCase());
    if (match && !out.includes(match)) out.push(match);
  }
  return out;
}

/** Read by the submission page and admin; cached 2s per instance. */
export function getOrganizerTracks(): Promise<string[]> {
  return cached(CACHE_KEY, 2_000, async () => {
    await ensureJudgingTables();
    const sql = getSql();
    const rows = await sql`SELECT value FROM judging_event_config WHERE key = ${CONFIG_KEY}`;
    return normalizeTrackList(rows[0]?.value);
  });
}

/** Like getOrganizerTracks, but a database error yields an empty list. */
export async function getOrganizerTracksSafe(): Promise<string[]> {
  try {
    return await getOrganizerTracks();
  } catch {
    return [];
  }
}

export async function saveOrganizerTracks(tracks: unknown): Promise<string[]> {
  await ensureJudgingTables();
  const next = normalizeTrackList(tracks);
  const payload = JSON.stringify({ tracks: next });
  const sql = getSql();
  await sql`
    INSERT INTO judging_event_config (key, value, updated_at)
    VALUES (${CONFIG_KEY}, ${payload}::jsonb, now())
    ON CONFLICT (key) DO UPDATE
    SET value = ${payload}::jsonb, updated_at = now()
  `;
  invalidate(CACHE_KEY);
  return next;
}
