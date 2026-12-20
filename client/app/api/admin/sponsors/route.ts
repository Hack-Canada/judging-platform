import { isUniqueViolation, validateNewSponsor } from "@/lib/people/validate";
import { getSelectionWindow } from "@/lib/sponsor/selection";
import {
  createSponsor,
  getSelectionConfig,
  getTrackOptions,
  listSponsorsForAdmin,
} from "@/lib/sponsor/store";

const DUPLICATE = "A sponsor with that email already exists.";

/** Organizer adds a sponsor by hand. Body: { companyName, contactName, contactEmail, track? } */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") {
      return Response.json({ ok: false, error: "Send a JSON body." }, { status: 400 });
    }
    const parsed = validateNewSponsor(body);
    if (!parsed.ok) return Response.json({ ok: false, error: parsed.error }, { status: 400 });

    const { track } = parsed.value;
    if (track) {
      const known = await getTrackOptions();
      if (!known.some((t) => t.track === track)) {
        return Response.json(
          { ok: false, error: `“${track}” isn't in the track list. Add it under Tracks first.` },
          { status: 400 }
        );
      }
    }

    const id = await createSponsor(parsed.value);
    if (!id) return Response.json({ ok: false, error: DUPLICATE }, { status: 409 });
    return Response.json({ ok: true, id }, { status: 201 });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return Response.json({ ok: false, error: DUPLICATE }, { status: 409 });
    }
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}

export const dynamic = "force-dynamic";

/** Sponsors with their track, pick count and lock state, plus the window. */
export async function GET() {
  try {
    const [sponsors, tracks, config] = await Promise.all([
      listSponsorsForAdmin(),
      getTrackOptions(),
      getSelectionConfig(),
    ]);
    return Response.json({
      ok: true,
      sponsors,
      tracks,
      config,
      window: getSelectionWindow(config, new Date()),
      serverNow: new Date().toISOString(),
    });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
