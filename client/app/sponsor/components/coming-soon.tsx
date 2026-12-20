import { Sparkles } from "lucide-react";

import { PortalPage, PortalPageHeader } from "@/components/portal/portal-page-header";

export function ComingSoon({ title }: { title: string }) {
  return (
    <PortalPage>
      <PortalPageHeader eyebrow="Sponsor" title={title} accent="sponsor" />
      <div
        className="hacker-card-enter flex flex-col items-center gap-3 rounded-[1.5rem] border border-dashed border-[var(--bg-gray-dark)] bg-[var(--bg-white)] px-6 py-16 text-center [font-family:var(--font-figtree)]"
        style={{ animationDelay: "100ms" }}
      >
        <span className="flex size-12 items-center justify-center rounded-full bg-[var(--bg-primary-light)] text-[var(--text-primary)]">
          <Sparkles className="size-6" aria-hidden="true" />
        </span>
        <p className="text-lg font-bold text-[var(--brand-secondary)]">Coming soon</p>
        <p className="max-w-sm text-sm text-[var(--text-secondary)]">
          This section is on its way. Check back closer to the event.
        </p>
      </div>
    </PortalPage>
  );
}
