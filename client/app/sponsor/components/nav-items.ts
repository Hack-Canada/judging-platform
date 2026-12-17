import { CalendarDays, ClipboardCheck, Gavel, LayoutDashboard } from "lucide-react";

import type { PortalLink } from "@/components/portal/portal-sidebar";

export const sponsorNavItems: PortalLink[] = [
  { label: "Dashboard", href: "/sponsor", icon: LayoutDashboard },
  { label: "Judging", href: "/sponsor/judging", icon: Gavel },
  { label: "Schedule", href: "/sponsor/schedule", icon: CalendarDays },
  { label: "Check-in", href: "/sponsor/check-in", icon: ClipboardCheck },
];
