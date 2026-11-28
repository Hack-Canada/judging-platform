"use client";

import { PortalSidebar } from "@/components/portal/portal-sidebar";
import { volunteerNavItems } from "@/app/volunteer/components/nav-items";

// Client wrapper: nav items carry icon components, which can't be passed as
// props from the (server) layout.
export function VolunteerSidebar() {
  return (
    <PortalSidebar
      homeHref="/volunteer"
      portalName="Volunteer portal"
      tagline="Your shifts and the event, in one place."
      links={volunteerNavItems}
    />
  );
}
