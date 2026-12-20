import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type Tone = "live" | "info" | "warning" | "success";

const TONES: Record<Tone, string> = {
  live: "border-[color:var(--bg-danger)]/30 bg-[var(--bg-danger-light)]/70",
  info: "border-[color:var(--brand-primary)]/30 bg-[var(--bg-primary-light)]/60",
  warning: "border-amber-500/30 bg-amber-500/10",
  success: "border-emerald-500/30 bg-emerald-500/10",
};

/**
 * One-line notice above the project: "a team is live elsewhere", "break until
 * …", "stream complete", etc. Optional actions sit on the right.
 */
export function DeskNotice({
  tone,
  icon,
  title,
  children,
  actions,
}: {
  tone: Tone;
  icon?: ReactNode;
  title: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex flex-col gap-3 rounded-2xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
        TONES[tone],
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        {icon ? <span className="mt-0.5 shrink-0">{icon}</span> : null}
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[var(--brand-secondary)]">{title}</p>
          {children ? <div className="mt-0.5 text-sm text-[var(--text-secondary)]">{children}</div> : null}
        </div>
      </div>
      {actions ? <div className="flex shrink-0 gap-2">{actions}</div> : null}
    </div>
  );
}

export function NoticeButton({
  onClick,
  children,
  variant = "primary",
}: {
  onClick: () => void;
  children: ReactNode;
  variant?: "primary" | "secondary";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex min-h-9 items-center justify-center rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]",
        variant === "primary"
          ? "bg-[var(--brand-secondary)] text-white hover:bg-[#0a1f33]"
          : "border border-[var(--bg-gray-dark)] bg-[var(--bg-white)] text-[var(--brand-secondary)] hover:bg-[var(--bg-light)]",
      )}
    >
      {children}
    </button>
  );
}
