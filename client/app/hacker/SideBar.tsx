"use client";

import {
  CalendarDays,
  FolderKanban,
  House,
  Send,
  UtensilsCrossed,
} from "lucide-react";

import {
  PortalSidebar,
  type PortalLink,
} from "@/components/portal/portal-sidebar";

const sidebarLinks: PortalLink[] = [
  { label: "Home", href: "/hacker", icon: House },
  { label: "Schedule", href: "/hacker/schedule", icon: CalendarDays },
  { label: "Food", href: "/hacker/food", icon: UtensilsCrossed },
  { label: "Submission", href: "/hacker/submission", icon: Send },
  { label: "Projects", href: "/hacker/projects", icon: FolderKanban },
];

export function SideBar() {
  return (
    <PortalSidebar
      homeHref="/hacker"
      portalName="Hacker portal"
      tagline="Navigate your hacking weekend."
      links={sidebarLinks}
    />
  );
}
