// Links organizers hand out, one card per audience on the admin Overview.
// Each audience gets its main page plus a few pages worth sending directly;
// everything else is one click away inside that portal.
// lib/admin/__tests__/shortcuts.test.ts checks every path maps to an
// app/**/page.tsx so links can't silently rot.

export type ShareAudienceId = "hacker" | "judging" | "volunteer" | "sponsor";

export type ShareLink = {
  label: string;
  path: string;
};

export type ShareAudience = {
  id: ShareAudienceId;
  title: string;
  /** One plain sentence: who gets this link and what they do there. */
  description: string;
  main: ShareLink;
  extras: ShareLink[];
};

export const SHARE_AUDIENCES: ShareAudience[] = [
  {
    id: "hacker",
    title: "Hackers",
    description: "Schedule, food, venue info, and where they submit their project.",
    main: { label: "Hacker portal", path: "/hacker" },
    extras: [
      { label: "Submit a project", path: "/hacker/submission" },
      { label: "Project gallery", path: "/hacker/projects" },
    ],
  },
  {
    id: "judging",
    title: "Judges",
    description: "The judging desk. Each room's own link is on the Judging page.",
    main: { label: "Judging desk", path: "/judging" },
    extras: [],
  },
  {
    id: "volunteer",
    title: "Volunteers",
    description: "Their shifts and the event schedule.",
    main: { label: "Volunteer portal", path: "/volunteer" },
    extras: [{ label: "Shift check-in", path: "/volunteer/check-in" }],
  },
  {
    id: "sponsor",
    title: "Sponsors",
    description: "Send each sponsor their own link (copy it from their row on the Sponsors page).",
    main: { label: "Sponsor portal", path: "/sponsor" },
    extras: [{ label: "Sponsor judging", path: "/sponsor/judging" }],
  },
];

/** Admin pages open in the same tab; portal pages open in a new one. */
export function opensInNewTab(path: string): boolean {
  return !path.startsWith("/admin");
}
