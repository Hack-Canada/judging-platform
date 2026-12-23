import { SponsorDashboard } from "@/app/sponsor/components/sponsor-dashboard";
import { getSponsorOwnItems } from "@/db/queries";
import { getCurrentSponsor } from "@/lib/sponsor/identity";

// Per sponsor (cookie from their personal link), so never prerendered.
export const dynamic = "force-dynamic";

export default async function SponsorPage() {
  const sponsor = await getCurrentSponsor().catch(() => null);
  const events = await getSponsorOwnItems(sponsor?.id);
  return <SponsorDashboard events={events} />;
}
