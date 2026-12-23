// Which sponsor is using the sponsor portal.
//
// Each sponsor gets a personal link from Admin → Sponsors:
//   /sponsor/start?s=<sponsor id>
// app/sponsor/start/route.ts checks the id and stores it in a cookie, and
// every sponsor page and API reads it from there. There's no password yet (same
// model as judge desk codes); the id is an unguessable UUID.
//
// Without the cookie we fall back to the seeded demo sponsor so local dev with
// scripts/seed.mjs still works; on a real event that row doesn't exist and the
// portal asks the sponsor to open their link.

import { cookies } from "next/headers";

import { parseSponsorId } from "./link";
import { getDemoSponsor, getSponsorById, type SponsorAccount } from "./store";

export { parseSponsorId, sponsorLinkPath } from "./link";

export const SPONSOR_COOKIE = "hc_sponsor";

export async function getCurrentSponsor(): Promise<SponsorAccount | null> {
  const id = parseSponsorId((await cookies()).get(SPONSOR_COOKIE)?.value);
  if (id) return getSponsorById(id);
  return getDemoSponsor();
}
