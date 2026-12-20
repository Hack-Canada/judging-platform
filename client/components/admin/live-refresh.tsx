"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

/**
 * Keeps a server-rendered admin page live: re-fetches it every `intervalMs`
 * while the tab is visible, and immediately when the tab comes back.
 * Shows a small "Live · updated Ns ago" badge.
 */
export function LiveRefresh({ intervalMs = 5_000 }: { intervalMs?: number }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const refresh = () => {
      startTransition(() => router.refresh());
      setLastUpdated(Date.now());
    };

    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (timer) return;
      timer = setInterval(refresh, intervalMs);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        setPaused(false);
        refresh();
        start();
      } else {
        setPaused(true);
        stop();
      }
    };

    // Timestamp the server render we're showing; subscriptions set state
    // from their callbacks, not synchronously in the effect body.
    const initial = setTimeout(() => setLastUpdated(Date.now()), 0);
    const tick = setInterval(() => setNow(Date.now()), 1_000);
    document.addEventListener("visibilitychange", onVisibility);
    if (document.visibilityState === "visible") start();

    return () => {
      clearTimeout(initial);
      clearInterval(tick);
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [intervalMs, router]);

  const secondsAgo =
    lastUpdated !== null && now !== null ? Math.max(0, Math.round((now - lastUpdated) / 1000)) : 0;

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700"
      aria-live="off"
      title="This page updates itself every few seconds"
    >
      <span className="relative flex size-2">
        {!paused ? (
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60 motion-reduce:hidden" />
        ) : null}
        <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
      </span>
      {paused ? "Paused" : "Live"}
      {lastUpdated !== null && !paused ? ` · updated ${secondsAgo}s ago` : null}
    </span>
  );
}
