"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ScheduleSlot } from "@/lib/schedule";

const POLL_MS = 5000;
const MAX_BACKOFF_MS = 60_000;

/** ±20% so a thousand open tabs don't all poll on the same tick. */
function withJitter(ms: number) {
  return ms * (0.8 + Math.random() * 0.4);
}

/**
 * Live pitch schedule via polling. Neon has no native realtime, so every
 * viewer polls `GET /api/schedule` on an interval and updates in place — this
 * is what makes an admin's edit appear for other admins and for hackers within
 * a few seconds.
 *
 * Polling pauses while a local mutation is in flight (so a poll can't clobber
 * an optimistic edit with stale data) and while the tab is hidden. After a
 * failed poll it backs off (5s → 10s → … → 60s) so a struggling server isn't
 * hammered harder.
 *
 * `fresh` (admin views) bypasses the server/CDN cache so an admin never sees
 * their own edit bounce back to a cached copy.
 */
export function useLiveSchedule(
  initialSlots: ScheduleSlot[],
  options: { fresh?: boolean } = {},
) {
  const { fresh = false } = options;
  const [slots, setSlots] = useState<ScheduleSlot[]>(initialSlots);
  const [lastSync, setLastSync] = useState<number>(() => Date.now());
  const [loaded, setLoaded] = useState(initialSlots.length > 0);
  const pausedRef = useRef(false);
  const failuresRef = useRef(0);

  const setPaused = useCallback((paused: boolean) => {
    pausedRef.current = paused;
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(fresh ? "/api/schedule?fresh=1" : "/api/schedule", {
        cache: "no-store",
      });
      const data = await res.json();
      if (data?.ok && Array.isArray(data.slots)) {
        setSlots(data.slots as ScheduleSlot[]);
        setLastSync(Date.now());
        setLoaded(true);
        failuresRef.current = 0;
      } else {
        failuresRef.current += 1;
      }
    } catch {
      // Transient network error — keep current state and back off.
      failuresRef.current += 1;
    }
  }, [fresh]);

  // Confirm against the server once on mount (also seeds views that start
  // empty, like the hacker schedule), then keep polling.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const schedule = () => {
      const backoff = Math.min(MAX_BACKOFF_MS, POLL_MS * 2 ** failuresRef.current);
      timer = setTimeout(tick, withJitter(backoff));
    };
    const tick = async () => {
      const hidden = typeof document !== "undefined" && document.hidden;
      if (!pausedRef.current && !hidden) await refresh();
      if (!cancelled) schedule();
    };

    timer = setTimeout(tick, 0); // first check right away, then on the poll cadence
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [refresh]);

  return { slots, setSlots, refresh, setPaused, lastSync, loaded };
}
