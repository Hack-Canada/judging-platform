import {
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  LayoutDashboard,
} from "lucide-react";

import type { PortalLink } from "@/components/portal/portal-sidebar";

export const volunteerNavItems: PortalLink[] = [
  { label: "Dashboard", href: "/volunteer", icon: LayoutDashboard },
  { label: "My shifts", href: "/volunteer/shift-schedule", icon: CalendarClock },
  { label: "Schedule", href: "/volunteer/event-schedule", icon: CalendarDays },
  { label: "Check-in", href: "/volunteer/check-in", icon: ClipboardCheck },
];
