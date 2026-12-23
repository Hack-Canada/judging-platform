// Organizer setting: how many times every team is judged in General (each time
// in a different room). Stored in judging_event_config under key
// 'general_judging' as { passes: number }. Read by Admin → Schedule.

import { getSql } from "@/lib/db";
import { cached, invalidate } from "@/lib/server-cache";

import { ensureJudgingTables } from "./db-setup";
import { clampPasses } from "./general-rotation";

const CONFIG_KEY = "general_judging";
const CACHE_KEY = "general-judging-passes";

export async function getGeneralPasses(roomCount: number): Promise<number> {
  const raw = await cached(CACHE_KEY, 2_000, async () => {
    await ensureJudgingTables();
    const sql = getSql();
    const rows = await sql`SELECT value FROM judging_event_config WHERE key = ${CONFIG_KEY}`;
    return (rows[0]?.value as { passes?: unknown } | undefined)?.passes ?? 1;
  });
  return clampPasses(raw, roomCount);
}

/** Like getGeneralPasses, but a database error yields 1. */
export async function getGeneralPassesSafe(roomCount: number): Promise<number> {
  try {
    return await getGeneralPasses(roomCount);
  } catch {
    return 1;
  }
}

export async function saveGeneralPasses(passes: number): Promise<void> {
  await ensureJudgingTables();
  const sql = getSql();
  const payload = JSON.stringify({ passes });
  await sql`
    INSERT INTO judging_event_config (key, value, updated_at)
    VALUES (${CONFIG_KEY}, ${payload}::jsonb, now())
    ON CONFLICT (key) DO UPDATE SET value = ${payload}::jsonb, updated_at = now()
  `;
  invalidate(CACHE_KEY);
}

export type GeneralCoverage = {
  teams: number;
  /** Teams reviewed in General by at least `passes` different judges. */
  complete: number;
  /** Teams with some General reviews, but fewer than `passes`. */
  partial: number;
  notStarted: number;
};

/**
 * Progress toward "every team judged N times in General", counting
 * "reviewed" marks on the General stream from distinct judge codes.
 */
export async function getGeneralCoverage(passes: number): Promise<GeneralCoverage> {
  await ensureJudgingTables();
  const sql = getSql();
  const rows = await sql`
    SELECT
      count(*)::int AS teams,
      count(*) FILTER (WHERE coalesce(j.n, 0) >= ${passes})::int AS complete,
      count(*) FILTER (WHERE coalesce(j.n, 0) BETWEEN 1 AND ${passes} - 1)::int AS partial
    FROM projects p
    LEFT JOIN (
      SELECT project_id, count(DISTINCT judge_id)::int AS n
      FROM judgments
      WHERE stream_id = 'general' AND action = 'reviewed'
      GROUP BY project_id
    ) j ON j.project_id = p.id::text
  `;
  const r = rows[0] ?? { teams: 0, complete: 0, partial: 0 };
  const teams = Number(r.teams);
  const complete = Number(r.complete);
  const partial = Number(r.partial);
  return { teams, complete, partial, notStarted: teams - complete - partial };
}
