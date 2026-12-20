import { checkLock, getSelectionWindow } from "@/lib/sponsor/selection";
import { getDemoSponsor, getPickIds, getSponsorConfig, lockPicks } from "@/lib/sponsor/store";

/** Sponsor locks in their picks early so they can start judging right away. */
export async function POST() {
  try {
    const sponsor = await getDemoSponsor();
    if (!sponsor) {
      return Response.json({ ok: false, error: "Sponsor account not found." }, { status: 404 });
    }
    const [config, pickIds] = await Promise.all([getSponsorConfig(sponsor), getPickIds(sponsor.id)]);
    const check = checkLock({
      window: getSelectionWindow(config, new Date()),
      locked: Boolean(sponsor.picksLockedAt),
      pickCount: pickIds.length,
    });
    if (!check.ok) {
      return Response.json({ ok: false, error: check.error }, { status: check.status });
    }
    const picksLockedAt = await lockPicks(sponsor.id);
    return Response.json({ ok: true, picksLockedAt, pickIds });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
