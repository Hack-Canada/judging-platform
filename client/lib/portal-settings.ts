import { getSql } from "@/lib/db";
import { ensureJudgingTables } from "@/lib/judging/db-setup";
import { cached, invalidate } from "@/lib/server-cache";

// Organizer switches for the hacker portal, stored in judging_event_config
// (key 'hacker_portal'). Missing or malformed config means everything is shown.

const CONFIG_KEY = "hacker_portal";
const CACHE_KEY = "hacker-portal-settings";

export type HackerPortalSettings = {
  /** Show the Submission tab/links and accept new submissions. */
  submissionsOpen: boolean;
};

export const DEFAULT_HACKER_PORTAL_SETTINGS: HackerPortalSettings = { submissionsOpen: true };

export function normalizeHackerPortalSettings(raw: unknown): HackerPortalSettings {
  const value = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    submissionsOpen:
      typeof value.submissionsOpen === "boolean"
        ? value.submissionsOpen
        : DEFAULT_HACKER_PORTAL_SETTINGS.submissionsOpen,
  };
}

/** Read on every hacker page render; cached 2s per instance. */
export function getHackerPortalSettings(): Promise<HackerPortalSettings> {
  return cached(CACHE_KEY, 2_000, async () => {
    await ensureJudgingTables();
    const sql = getSql();
    const rows = await sql`SELECT value FROM judging_event_config WHERE key = ${CONFIG_KEY}`;
    return normalizeHackerPortalSettings(rows[0]?.value);
  });
}

/** Like getHackerPortalSettings, but a database error falls back to the defaults. */
export async function getHackerPortalSettingsSafe(): Promise<HackerPortalSettings> {
  try {
    return await getHackerPortalSettings();
  } catch {
    return DEFAULT_HACKER_PORTAL_SETTINGS;
  }
}

export async function saveHackerPortalSettings(
  patch: Partial<HackerPortalSettings>
): Promise<HackerPortalSettings> {
  const current = await getHackerPortalSettings();
  const next = normalizeHackerPortalSettings({ ...current, ...patch });
  const payload = JSON.stringify(next);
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
