"use client";

import { PortalSidebar } from "@/components/portal/portal-sidebar";
import { sponsorNavItems } from "@/app/sponsor/components/nav-items";

// Client wrapper: nav items carry icon components, which can't be passed as
// props from the (server) layout.
export function SponsorSidebar() {
  return (
    <PortalSidebar
      homeHref="/sponsor"
      portalName="Sponsor portal"
      tagline="Your booth, sessions and the event, in one place."
      links={sponsorNavItems}
      roleLabel="Sponsor"
      accent="sponsor"
    />
  );
}
