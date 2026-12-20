import { getOrganizerTracks, MAX_TRACKS, saveOrganizerTracks } from "@/lib/tracks";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json({ ok: true, tracks: await getOrganizerTracks() });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}

/** Replace the organizer track list. Body: { tracks: string[] } */
export async function PUT(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || !Array.isArray(body.tracks)) {
      return Response.json({ ok: false, error: "tracks must be a list of names." }, { status: 400 });
    }
    if (body.tracks.length > MAX_TRACKS) {
      return Response.json(
        { ok: false, error: `Keep it to ${MAX_TRACKS} tracks or fewer.` },
        { status: 400 }
      );
    }
    const tracks = await saveOrganizerTracks(body.tracks);
    return Response.json({ ok: true, tracks });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
