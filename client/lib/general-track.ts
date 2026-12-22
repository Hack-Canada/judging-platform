// Every project is entered in the General track automatically, on top of
// whatever tracks the team picked. Pure (no DB) so the judge desk, sponsor
// rules, submission form and server writes all share one rule.

export const GENERAL_TRACK = "General";

const key = (track: string) => track.trim().replace(/\s+/g, " ").toLowerCase();

export function isGeneralTrack(track: string): boolean {
  return key(track) === key(GENERAL_TRACK);
}

/**
 * The project's tracks with General added at the end (so the first track, used
 * as the pitch's primary track, stays the team's own pick). Blank entries and
 * case-insensitive duplicates are dropped; any existing "general" spelling is
 * replaced by the canonical one.
 */
export function withGeneralTrack(tracks: readonly string[] | null | undefined): string[] {
  const seen = new Set<string>([key(GENERAL_TRACK)]);
  const out: string[] = [];
  for (const raw of tracks ?? []) {
    if (typeof raw !== "string") continue;
    const name = raw.trim();
    if (!name || seen.has(key(name))) continue;
    seen.add(key(name));
    out.push(name);
  }
  out.push(GENERAL_TRACK);
  return out;
}
