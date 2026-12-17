import { getSelectionWindow } from "@/lib/sponsor/selection";
import { getSelectionConfig, saveSelectionConfig } from "@/lib/sponsor/store";

export const dynamic = "force-dynamic";

function snapshot(config: Awaited<ReturnType<typeof getSelectionConfig>>) {
  return {
    ok: true,
    config,
    window: getSelectionWindow(config, new Date()),
    serverNow: new Date().toISOString(),
  };
}

export async function GET() {
  try {
    return Response.json(snapshot(await getSelectionConfig()));
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}

/**
 * Organizer control for the sponsor selection window.
 * Body: { action?: "open" | "reset", maxPicks?: number, durationMinutes?: number }
 * - "open" starts the window now; "reset" clears it (existing picks are kept).
 */
export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const current = await getSelectionConfig({ fresh: true }); // read-modify-write
    const next = { ...current };

    if (body.maxPicks !== undefined) {
      if (typeof body.maxPicks !== "number" || !Number.isFinite(body.maxPicks) || body.maxPicks < 1) {
        return Response.json({ ok: false, error: "maxPicks must be at least 1." }, { status: 400 });
      }
      next.maxPicks = body.maxPicks;
    }
    if (body.durationMinutes !== undefined) {
      if (
        typeof body.durationMinutes !== "number" ||
        !Number.isFinite(body.durationMinutes) ||
        body.durationMinutes < 1
      ) {
        return Response.json(
          { ok: false, error: "durationMinutes must be at least 1." },
          { status: 400 }
        );
      }
      next.durationMinutes = body.durationMinutes;
    }
    if (body.action === "open") next.opensAt = new Date().toISOString();
    else if (body.action === "reset") next.opensAt = null;
    else if (body.action !== undefined) {
      return Response.json(
        { ok: false, error: 'action must be "open" or "reset".' },
        { status: 400 }
      );
    }

    return Response.json(snapshot(await saveSelectionConfig(next)));
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
