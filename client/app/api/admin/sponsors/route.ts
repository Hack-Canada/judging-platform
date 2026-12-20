import { getSelectionWindow } from "@/lib/sponsor/selection";
import {
  getSelectionConfig,
  getTrackOptions,
  listSponsorsForAdmin,
} from "@/lib/sponsor/store";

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
