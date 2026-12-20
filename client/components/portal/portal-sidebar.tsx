"use client";

import { Menu, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  portalAccentClasses,
  type PortalAccent,
} from "@/components/portal/portal-accent";

// Shared HackCanada portal navigation: a soft gradient rail on desktop and a
// top bar + slide-over sheet on mobile. Originally the hacker sidebar; other
// portals (volunteer, sponsor, …) reuse it so every portal looks like one
// product; `accent` and `roleLabel` give each portal a light identity.

export type PortalLink = {
  label: string;
  href: string;
  icon: LucideIcon;
};

type PortalSidebarProps = {
  /** Portal root, e.g. "/hacker". Matched exactly; other links match by prefix. */
  homeHref: string;
  /** Used for the nav landmark labels, e.g. "Hacker portal". */
  portalName: string;
  /** One-liner under the brand in the mobile sheet. */
  tagline: string;
  links: PortalLink[];
  /** Short role pill shown beside the wordmark, e.g. "Sponsor". */
  roleLabel?: string;
  /** Accent that sets this portal apart. Defaults to the shared blue. */
  accent?: PortalAccent;
};

function isRouteActive(pathname: string, href: string, homeHref: string) {
  return href === homeHref
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}

function navigationLinkClassName(isActive: boolean) {
  return `group relative flex min-h-[54px] items-center gap-4 rounded-xl px-4 py-3 transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)] ${
    isActive
      ? "bg-white text-[var(--brand-secondary)] shadow-[0_10px_24px_rgba(15,42,67,0.1)]"
      : "text-[var(--text-secondary)] hover:bg-white/55 hover:text-[var(--brand-secondary)]"
  }`;
}

function NavigationLinkContent({
  link,
  isActive,
  accent,
}: {
  link: PortalLink;
  isActive: boolean;
  accent: PortalAccent;
}) {
  const Icon = link.icon;

  return (
    <>
      <span className="flex size-6 shrink-0 items-center justify-center">
        <Icon className="size-[21px]" strokeWidth={1.9} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 [font-family:var(--font-figtree)] text-[15px] font-semibold leading-5">
        {link.label}
      </span>
      {isActive && (
        <span
          aria-hidden="true"
          className={`size-1.5 shrink-0 rounded-full ${portalAccentClasses[accent].activeDot}`}
        />
      )}
    </>
  );
}

function BrandStripe({
  accent,
  className = "",
}: {
  accent: PortalAccent;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`flex h-1 overflow-hidden rounded-full ${className}`}
    >
      <span className={`flex-[2] ${portalAccentClasses[accent].stripe}`} />
    </div>
  );
}

function RolePill({
  label,
  accent,
  className = "",
}: {
  label: string;
  accent: PortalAccent;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 [font-family:var(--font-jetbrains-mono)] text-[11px] font-semibold uppercase leading-4 tracking-[0.12em] ${portalAccentClasses[accent].pill} ${className}`}
    >
      {label}
    </span>
  );
}

export function PortalSidebar({
  homeHref,
  portalName,
  tagline,
  links,
  roleLabel,
  accent = "primary",
}: PortalSidebarProps) {
  const pathname = usePathname();
  const accentClasses = portalAccentClasses[accent];

  return (
    <>
      <header className="z-40 flex h-16 shrink-0 items-center justify-between border-b border-[color:var(--bg-gray-dark)]/55 bg-white px-4 lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href={homeHref}
            className="[font-family:var(--font-fredoka)] text-xl font-semibold tracking-[-0.02em] text-[var(--brand-secondary)]"
          >
            Hack<span className="text-[var(--text-primary)]">Canada</span>
          </Link>
          {roleLabel ? <RolePill label={roleLabel} accent={accent} /> : null}
        </div>

        <Sheet>
          <SheetTrigger asChild>
            <button
              type="button"
              className="inline-flex size-10 items-center justify-center rounded-full border border-[var(--bg-gray-dark)] bg-[var(--bg-light)] text-[var(--brand-secondary)] transition-colors hover:bg-[var(--bg-primary-light)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
              aria-label={`Open ${portalName.toLowerCase()} navigation`}
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
          </SheetTrigger>
          <SheetContent
            side="right"
            className={`border-[color:var(--brand-primary)]/18 ${accentClasses.rail} p-0 text-[var(--text-body)] [&_[data-slot=sheet-close]]:text-[var(--brand-secondary)] [&_[data-slot=sheet-close]]:hover:bg-white/60`}
          >
            <SheetHeader className="border-b border-[color:var(--brand-primary)]/15 px-6 pb-6 pt-7">
              <SheetTitle className="[font-family:var(--font-fredoka)] text-2xl font-semibold tracking-[-0.03em] text-[var(--brand-secondary)]">
                Hack
                <span className="text-[var(--text-primary)]">Canada</span>
              </SheetTitle>
              {roleLabel ? (
                <RolePill label={roleLabel} accent={accent} className="w-fit" />
              ) : null}
              <SheetDescription className="[font-family:var(--font-figtree)] text-[var(--text-secondary)]">
                {tagline}
              </SheetDescription>
            </SheetHeader>
            <nav
              aria-label={portalName}
              className="mx-4 mt-5 flex flex-col gap-1 p-1"
            >
              {links.map((link) => {
                const isActive = isRouteActive(pathname, link.href, homeHref);

                return (
                  <SheetClose asChild key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={isActive ? "page" : undefined}
                      className={navigationLinkClassName(isActive)}
                    >
                      <NavigationLinkContent
                        link={link}
                        isActive={isActive}
                        accent={accent}
                      />
                    </Link>
                  </SheetClose>
                );
              })}
            </nav>
            <BrandStripe accent={accent} className="mx-6 mt-6 opacity-90" />
          </SheetContent>
        </Sheet>
      </header>

      <aside className="hidden h-dvh w-[270px] shrink-0 bg-[var(--bg-light)] p-4 lg:block">
        <div
          className={`relative flex h-full flex-col overflow-hidden rounded-[2rem] border border-white/80 ${accentClasses.rail} px-5 pb-5 pt-7 shadow-[0_18px_42px_rgba(77,163,255,0.12)]`}
        >
          <div className="relative px-3 pb-6">
            <Link
              href={homeHref}
              className="[font-family:var(--font-fredoka)] text-[1.65rem] font-semibold tracking-[-0.03em] text-[var(--brand-secondary)]"
            >
              HackCanada
            </Link>
            {roleLabel ? (
              <div className="mt-2">
                <RolePill label={roleLabel} accent={accent} />
              </div>
            ) : null}
            <BrandStripe accent={accent} className="mt-5 max-w-[112px]" />
          </div>

          <nav aria-label={portalName} className="relative mt-5 flex flex-col gap-1">
            {links.map((link) => {
              const isActive = isRouteActive(pathname, link.href, homeHref);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={isActive ? "page" : undefined}
                  className={navigationLinkClassName(isActive)}
                >
                  <NavigationLinkContent
                    link={link}
                    isActive={isActive}
                    accent={accent}
                  />
                </Link>
              );
            })}
          </nav>

          <div className="relative mt-auto px-3 pb-1">
            <span
              aria-hidden="true"
              className={`block size-2 rounded-full ${accentClasses.footerDot}`}
            />
          </div>
        </div>
      </aside>
    </>
  );
}
