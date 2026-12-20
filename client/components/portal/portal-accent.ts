// Per-portal accent. Every portal shares the same shell; the accent is the
// small touch that tells them apart (stripe, active dot, eyebrow, role pill).
// Class strings are written out in full so Tailwind can see them.

export type PortalAccent = "primary" | "sponsor";

export const portalAccentClasses: Record<
  PortalAccent,
  {
    /** Brand stripe under the wordmark. */
    stripe: string;
    /** Active nav link dot. */
    activeDot: string;
    /** Dot at the foot of the desktop rail. */
    footerDot: string;
    /** Desktop rail and mobile sheet background. */
    rail: string;
    /** Role pill next to the wordmark. */
    pill: string;
    /** Page header eyebrow text. */
    eyebrow: string;
  }
> = {
  primary: {
    stripe: "bg-[var(--brand-primary)]",
    activeDot:
      "bg-[var(--brand-accent)] shadow-[0_0_0_4px_rgba(0,208,192,0.1)]",
    footerDot: "bg-[var(--brand-accent)]",
    rail: "bg-[linear-gradient(180deg,#eef7ff_0%,#dcebfb_58%,#cfe5fb_100%)]",
    pill: "border-[color:var(--brand-primary)]/30 bg-[var(--bg-primary-light)] text-[var(--brand-secondary)]",
    eyebrow: "text-[var(--text-primary)]",
  },
  sponsor: {
    stripe: "bg-[var(--bg-warning)]",
    activeDot:
      "bg-[var(--bg-warning)] shadow-[0_0_0_4px_rgba(242,178,76,0.18)]",
    footerDot: "bg-[var(--bg-warning)]",
    rail: "bg-[radial-gradient(130%_42%_at_50%_100%,rgba(242,178,76,0.26)_0%,rgba(242,178,76,0)_72%),linear-gradient(180deg,#eef7ff_0%,#dcebfb_58%,#cfe5fb_100%)]",
    pill: "border-[color:var(--bg-warning)]/60 bg-[var(--bg-warning-light)] text-[#7a4f00]",
    eyebrow: "text-[#8a5a00]",
  },
};
