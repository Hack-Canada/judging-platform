import { normalizeOverrides } from "@/lib/sponsor/selection";
import {
  deleteSponsor,
  getTrackOptions,
  setSponsorOverrides,
  setSponsorTrack,
  unlockPicks,
} from "@/lib/sponsor/store";

/**
 * Organizer edits to one sponsor.
 * Body: { track: string | null } (clears that sponsor's picks + lock)
 *    or { unlock: true } (lets the sponsor change their picks again)
 *    or { maxPicks?: number | null, extraMinutes?: number } (per-sponsor overrides;
 *       maxPicks null = use the global limit).
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const body = (await request.json()) as Record<string, unknown>;

    if (body.unlock === true) {
      const ok = await unlockPicks(id);
      if (!ok) return Response.json({ ok: false, error: "Sponsor not found." }, { status: 404 });
      return Response.json({ ok: true });
    }

    if ("track" in body) {
      const raw = body.track;
      if (raw !== null && typeof raw !== "string") {
        return Response.json({ ok: false, error: "track must be a string or null." }, { status: 400 });
      }
      const track = typeof raw === "string" && raw.trim() ? raw.trim() : null;
      if (track) {
        const known = await getTrackOptions();
        if (!known.some((t) => t.track === track)) {
          return Response.json(
            { ok: false, error: `“${track}” isn't in the track list. Add it under Tracks first.` },
            { status: 400 }
          );
        }
      }
      const ok = await setSponsorTrack(id, track);
      if (!ok) return Response.json({ ok: false, error: "Sponsor not found." }, { status: 404 });
      return Response.json({ ok: true, track });
    }

    if ("maxPicks" in body || "extraMinutes" in body) {
      const parsed = normalizeOverrides({ maxPicks: body.maxPicks, extraMinutes: body.extraMinutes });
      if (!parsed.ok) return Response.json({ ok: false, error: parsed.error }, { status: 400 });
      const ok = await setSponsorOverrides(id, parsed.value);
      if (!ok) return Response.json({ ok: false, error: "Sponsor not found." }, { status: 404 });
      return Response.json({ ok: true, ...parsed.value });
    }

    return Response.json(
      { ok: false, error: "Provide { track }, { unlock: true }, or { maxPicks / extraMinutes }." },
      { status: 400 }
    );
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}

/** Organizer removes a sponsor; their picks and schedule assignments cascade. */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const ok = await deleteSponsor(id);
    if (!ok) return Response.json({ ok: false, error: "Sponsor not found." }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
