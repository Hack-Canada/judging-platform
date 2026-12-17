import { CACHE_KEYS, cached } from "@/lib/server-cache";
import { getScheduleSlots } from "@/lib/schedule";

// Public read of the pitch schedule. Powers the live (polling) views on both
// the admin schedule manager and the hacker schedule page, so a change made by
// one admin shows up for everyone within a few seconds. Read-only — all
// mutations still go through /api/admin/schedule.
//
// Every hacker on the schedule page polls this every ~5s, so reads are served
// from a 2s per-instance cache (one DB query per instance per 2s, however many
// viewers) and are CDN-cacheable for 2s. Admins pass ?fresh=1 so their own
// edits never bounce back to a cached copy.
export const dynamic = "force-dynamic";

const TTL_MS = 2_000;

export async function GET(request: Request) {
  const fresh = new URL(request.url).searchParams.get("fresh") === "1";
  try {
    const slots = fresh
      ? await getScheduleSlots()
      : await cached(CACHE_KEYS.schedule, TTL_MS, getScheduleSlots);
    return Response.json(
      { ok: true, slots },
      {
        headers: {
          "Cache-Control": fresh
            ? "no-store"
            : "public, max-age=0, s-maxage=2, stale-while-revalidate=5",
        },
      },
    );
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "5" } },
    );
  }
}
