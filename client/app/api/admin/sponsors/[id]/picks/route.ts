import { checkAdminPick } from "@/lib/sponsor/selection";
import {
  addPick,
  getPickIds,
  getProjectTracks,
  getSponsorById,
  getSponsorConfig,
  getTrackProjects,
  removePick,
} from "@/lib/sponsor/store";

export const dynamic = "force-dynamic";

function fail(error: unknown, status = 500) {
  return Response.json(
    { ok: false, error: error instanceof Error ? error.message : String(error) },
    { status }
  );
}

/** A sponsor's track projects and current picks, for the admin "Manage picks" dialog. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const sponsor = await getSponsorById(id);
    if (!sponsor) return fail("Sponsor not found.", 404);
    const [config, pickIds, projects] = await Promise.all([
      getSponsorConfig(sponsor),
      getPickIds(sponsor.id),
      sponsor.track ? getTrackProjects(sponsor.track) : Promise.resolve([]),
    ]);
    return Response.json({
      ok: true,
      sponsor,
      maxPicks: config.maxPicks,
      pickIds,
      projects: projects.map((p) => ({ id: p.id, name: p.name, team: p.team, room: p.room })),
    });
  } catch (error) {
    return fail(error);
  }
}

/**
 * Organizer adds/removes a pick for a sponsor. Body: { projectId, picked }.
 * Works outside the window and on locked sponsors; still checks track + limit.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const projectId = typeof body.projectId === "string" ? body.projectId.trim() : "";
    if (!projectId || typeof body.picked !== "boolean") {
      return fail("projectId (string) and picked (boolean) are required.", 400);
    }
    const picked = body.picked;

    const sponsor = await getSponsorById(id);
    if (!sponsor) return fail("Sponsor not found.", 404);

    const [config, currentPickIds, projectTracks] = await Promise.all([
      getSponsorConfig(sponsor),
      getPickIds(sponsor.id),
      picked ? getProjectTracks(projectId) : Promise.resolve([]),
    ]);
    const check = checkAdminPick({
      maxPicks: config.maxPicks,
      sponsorTrack: sponsor.track,
      projectTracks,
      currentPickIds,
      projectId,
      picked,
    });
    if (!check.ok) return fail(check.error, check.status);

    if (picked) await addPick(sponsor.id, projectId, config.maxPicks);
    else await removePick(sponsor.id, projectId);

    const pickIds = await getPickIds(sponsor.id);
    if (picked && !pickIds.includes(projectId)) {
      return fail(`This sponsor is at their limit of ${config.maxPicks}.`, 409);
    }
    return Response.json({ ok: true, pickIds });
  } catch (error) {
    return fail(error);
  }
}
