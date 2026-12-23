import { getCurrentSponsor } from "@/lib/sponsor/identity";
import { checkPick, getSelectionWindow } from "@/lib/sponsor/selection";
import {
  addPick,
  getPickIds,
  getProjectTracks,
  getSponsorConfig,
  removePick,
} from "@/lib/sponsor/store";

export const dynamic = "force-dynamic";

function errorResponse(error: unknown, status = 500) {
  return Response.json(
    { ok: false, error: error instanceof Error ? error.message : String(error) },
    { status }
  );
}

/** Selection window state + the demo sponsor's current picks. */
export async function GET() {
  try {
    const sponsor = await getCurrentSponsor();
    if (!sponsor) return errorResponse("We don't know which sponsor you are yet. Open the sponsor link your organizer sent you.", 404);
    // The sponsor's own limit and deadline (organizer overrides applied).
    const [config, pickIds] = await Promise.all([getSponsorConfig(sponsor), getPickIds(sponsor.id)]);
    return Response.json({
      ok: true,
      config,
      window: getSelectionWindow(config, new Date()),
      pickIds,
      picksLockedAt: sponsor.picksLockedAt,
      serverNow: new Date().toISOString(),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

/**
 * Pick or un-pick a project. Body: { projectId: string, picked: boolean }.
 * Window, track and pick-limit rules are enforced here, not just in the UI.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const projectId = typeof body.projectId === "string" ? body.projectId.trim() : "";
    if (!projectId || typeof body.picked !== "boolean") {
      return errorResponse("projectId (string) and picked (boolean) are required.", 400);
    }
    const picked = body.picked;

    const sponsor = await getCurrentSponsor();
    if (!sponsor) return errorResponse("We don't know which sponsor you are yet. Open the sponsor link your organizer sent you.", 404);

    const [config, currentPickIds, projectTracks] = await Promise.all([
      getSponsorConfig(sponsor),
      getPickIds(sponsor.id),
      picked ? getProjectTracks(projectId) : Promise.resolve([]),
    ]);

    const check = checkPick({
      window: getSelectionWindow(config, new Date()),
      maxPicks: config.maxPicks,
      locked: Boolean(sponsor.picksLockedAt),
      sponsorTrack: sponsor.track,
      projectTracks,
      currentPickIds,
      projectId,
      picked,
    });
    if (!check.ok) return errorResponse(check.error, check.status);

    if (picked) {
      await addPick(sponsor.id, projectId, config.maxPicks);
    } else {
      await removePick(sponsor.id, projectId);
    }

    const pickIds = await getPickIds(sponsor.id);
    if (picked && !pickIds.includes(projectId)) {
      return errorResponse(
        `You've already picked ${config.maxPicks} ${config.maxPicks === 1 ? "project" : "projects"}. Remove one to pick another.`,
        409
      );
    }
    return Response.json({ ok: true, pickIds });
  } catch (error) {
    return errorResponse(error);
  }
}
