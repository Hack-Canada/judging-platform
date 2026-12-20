import { getHackerPortalSettings, saveHackerPortalSettings } from "@/lib/portal-settings";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json({ ok: true, settings: await getHackerPortalSettings() });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}

/** Organizer toggles. Body: { submissionsOpen: boolean } */
export async function PATCH(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body.submissionsOpen !== "boolean") {
      return Response.json(
        { ok: false, error: "submissionsOpen must be true or false." },
        { status: 400 }
      );
    }
    const settings = await saveHackerPortalSettings({ submissionsOpen: body.submissionsOpen });
    return Response.json({ ok: true, settings });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
