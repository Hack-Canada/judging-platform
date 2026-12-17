// Tiny per-process cache for hot read paths (schedule polls, project lists).
//
// - Fresh values are served for `ttlMs` without touching the database.
// - Concurrent misses share one in-flight load, so 500 simultaneous polls
//   become one query instead of 500.
// - If a reload fails and we still have an older value, serve it (stale) rather
//   than turning a brief database hiccup into errors for every viewer.
//
// It's per server instance: on a multi-instance deploy each instance caches
// separately, and `invalidate` only clears the instance that handled the write.
// Keep TTLs short so other instances converge quickly.

type Entry<T> = { value: T; expiresAt: number };

const values = new Map<string, Entry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

export async function cached<T>(
  key: string,
  ttlMs: number,
  load: () => Promise<T>,
  now: () => number = Date.now
): Promise<T> {
  const hit = values.get(key) as Entry<T> | undefined;
  if (hit && hit.expiresAt > now()) return hit.value;

  const pending = inflight.get(key) as Promise<T> | undefined;
  if (pending) return pending;

  const promise = (async () => {
    try {
      const value = await load();
      values.set(key, { value, expiresAt: now() + ttlMs });
      return value;
    } catch (error) {
      if (hit) return hit.value; // serve stale on failure
      throw error;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, promise);
  return promise;
}

/** Drop a cached value (call after a write so this instance re-reads next time). */
export function invalidate(...keys: string[]) {
  for (const key of keys) values.delete(key);
}

export const CACHE_KEYS = {
  schedule: "schedule-slots",
  judgingOffset: "judging-schedule-offset",
  projectRows: "judging-project-rows",
  hackerProjects: "hacker-projects",
  projectScheduleSlots: "project-schedule-slots",
  dbTables: "db-tables",
} as const;
