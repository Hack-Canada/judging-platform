import { getGeneralCoverage, getGeneralPasses, saveGeneralPasses } from "@/lib/judging/general-config";
import { clampPasses } from "@/lib/judging/general-rotation";
import { getProjects } from "@/lib/queries";
import { DEFAULT_ROOMS, rebuildSchedule } from "@/lib/schedule";

export const dynamic = "force-dynamic";

function failure(error: unknown) {
  return Response.json(
    { ok: false, error: error instanceof Error ? error.message : String(error) },
    { status: 500 }
  );
}

/** Current setting and progress toward every team being judged N times. */
export async function GET() {
  try {
    const passes = await getGeneralPasses(DEFAULT_ROOMS.length);
    return Response.json({ ok: true, passes, coverage: await getGeneralCoverage(passes) });
  } catch (error) {
    return failure(error);
  }
}

/**
 * Body: { passes: number }. Saves how many General rooms every team visits
 * and rebuilds the pitch schedule to match (manual moves are replaced).
 */
export async function PUT(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const raw = body?.passes;
    const n = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isInteger(n) || n < 1 || n > DEFAULT_ROOMS.length) {
      return Response.json(
        { ok: false, error: `passes must be a whole number from 1 to ${DEFAULT_ROOMS.length}.` },
        { status: 400 }
      );
    }
    const passes = clampPasses(n, DEFAULT_ROOMS.length);
    await saveGeneralPasses(passes);
    const pitches = await rebuildSchedule(await getProjects(), passes);
    return Response.json({ ok: true, passes, pitches, coverage: await getGeneralCoverage(passes) });
  } catch (error) {
    return failure(error);
  }
}
