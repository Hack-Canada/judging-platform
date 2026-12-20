// Every page organizers hand out or jump to, grouped by portal, for the
// /admin/logistics hub. lib/admin/__tests__/shortcuts.test.ts checks that each
// path still maps to an app/**/page.tsx so links can't silently rot.

export type ShortcutGroupId = "hacker" | "judging" | "volunteer" | "sponsor" | "admin";

export type Shortcut = {
  label: string;
  path: string;
  description: string;
};

export type ShortcutGroup = {
  id: ShortcutGroupId;
  title: string;
  audience: string;
  links: Shortcut[];
};

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    id: "hacker",
    title: "Hacker portal",
    audience: "Share with hackers",
    links: [
      { label: "Home", path: "/hacker", description: "Welcome, important links, FAQ." },
      { label: "Schedule", path: "/hacker/schedule", description: "The event program." },
      { label: "Food", path: "/hacker/food", description: "Meal times and menus." },
      { label: "Location", path: "/hacker/location", description: "Venue and rooms." },
      { label: "Submission", path: "/hacker/submission", description: "Submit a project." },
      { label: "Projects", path: "/hacker/projects", description: "Project gallery and judging rooms." },
    ],
  },
  {
    id: "judging",
    title: "Judging",
    audience: "Share with judges",
    links: [
      { label: "Judge desk", path: "/judging", description: "Score projects stream by stream." },
    ],
  },
  {
    id: "volunteer",
    title: "Volunteer portal",
    audience: "Share with volunteers",
    links: [
      { label: "Dashboard", path: "/volunteer", description: "Upcoming shifts at a glance." },
      { label: "Shift schedule", path: "/volunteer/shift-schedule", description: "Every assigned shift." },
      { label: "Event schedule", path: "/volunteer/event-schedule", description: "The public program." },
      { label: "Check-in", path: "/volunteer/check-in", description: "Check in for a shift." },
    ],
  },
  {
    id: "sponsor",
    title: "Sponsor portal",
    audience: "Share with sponsors",
    links: [
      { label: "Dashboard", path: "/sponsor", description: "Booth and schedule items." },
      { label: "Judging", path: "/sponsor/judging", description: "Pick and judge track projects." },
      { label: "Schedule", path: "/sponsor/schedule", description: "Program plus their own items." },
      { label: "Check-in", path: "/sponsor/check-in", description: "Check in on arrival." },
    ],
  },
  {
    id: "admin",
    title: "Admin",
    audience: "Organizers only",
    links: [
      { label: "Stats", path: "/admin/stats", description: "Live submission numbers." },
      { label: "Schedule", path: "/admin/schedule", description: "Pitch slots and delays." },
      { label: "Submissions", path: "/admin/submissions", description: "Edit projects, show/hide the form." },
      { label: "Sponsors", path: "/admin/sponsors", description: "Tracks, sponsors, selection window." },
      { label: "Volunteers", path: "/admin/volunteers", description: "Add or remove volunteers." },
    ],
  },
];

/** Admin pages open in the same tab; portal pages open in a new one. */
export function opensInNewTab(path: string): boolean {
  return !path.startsWith("/admin");
}
