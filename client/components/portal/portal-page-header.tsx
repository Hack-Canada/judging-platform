import type { ReactNode } from "react";

import {
  portalAccentClasses,
  type PortalAccent,
} from "@/components/portal/portal-accent";

// Page title block used across portal pages: mono eyebrow, bold display
// title, short description, and an optional slot for actions on the right.
export function PortalPageHeader({
  eyebrow,
  title,
  description,
  actions,
  accent = "primary",
}: {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  /** Colours the eyebrow to match the portal's sidebar accent. */
  accent?: PortalAccent;
}) {
  return (
    <header
      className="hacker-card-enter mb-5 flex flex-wrap items-end justify-between gap-3"
      style={{ animationDelay: "40ms" }}
    >
      <div>
        <p
          className={`[font-family:var(--font-jetbrains-mono)] text-xs font-semibold uppercase tracking-[0.12em] ${portalAccentClasses[accent].eyebrow}`}
        >
          {eyebrow}
        </p>
        <h1 className="[font-family:var(--font-figtree)] text-3xl font-black text-[var(--brand-secondary)]">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-2xl [font-family:var(--font-figtree)] text-sm text-[var(--text-secondary)]">
            {description}
          </p>
        ) : null}
      </div>
      {actions}
    </header>
  );
}

// Scrollable page body with the portal background and padding.
export function PortalPage({ children }: { children: ReactNode }) {
  return (
    <main className="h-full min-h-0 w-full overflow-y-auto bg-[var(--bg-light)] p-4 text-[var(--text-body)] sm:p-6">
      {children}
    </main>
  );
}
