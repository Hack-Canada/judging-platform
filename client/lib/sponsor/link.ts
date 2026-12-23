// Pure helpers for sponsors' personal portal links (safe in client components).

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A sponsor id from a link or cookie, or null if it isn't a UUID. */
export function parseSponsorId(raw: string | null | undefined): string | null {
  const value = raw?.trim();
  return value && UUID.test(value) ? value.toLowerCase() : null;
}

/** Path organizers send to a sponsor; it signs them in to their portal. */
export function sponsorLinkPath(sponsorId: string): string {
  return `/sponsor/start?s=${encodeURIComponent(sponsorId)}`;
}
