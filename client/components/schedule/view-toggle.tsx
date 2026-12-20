"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { ListViewIcon, Calendar01Icon } from "@hugeicons/core-free-icons";

import { Button } from "@/components/ui/button";

export type ScheduleView = "list" | "calendar";

const options: { value: ScheduleView; icon: typeof ListViewIcon }[] = [
  { value: "list", icon: ListViewIcon },
  { value: "calendar", icon: Calendar01Icon },
];

export type ScheduleAppearance = "default" | "portal";

export function ViewToggle({
  view,
  onChange,
  appearance = "default",
}: {
  view: ScheduleView;
  onChange: (view: ScheduleView) => void;
  /** "portal" matches the hacker/volunteer portal styling. */
  appearance?: ScheduleAppearance;
}) {
  if (appearance === "portal") {
    return (
      <div
        role="group"
        aria-label="Schedule view"
        className="inline-flex items-center gap-1 rounded-full border border-[color:var(--bg-gray-dark)]/70 bg-[var(--bg-white)] p-1 shadow-[0_4px_12px_rgba(15,42,67,0.05)]"
      >
        {options.map((option) => {
          const active = view === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.value)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 [font-family:var(--font-figtree)] text-sm font-semibold capitalize transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)] ${
                active
                  ? "bg-[var(--brand-secondary)] text-white"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-primary-light)] hover:text-[var(--brand-secondary)]"
              }`}
            >
              <HugeiconsIcon icon={option.icon} size={16} strokeWidth={2} />
              {option.value}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-1 rounded-lg border bg-muted p-1">
      {options.map((option) => (
        <Button
          key={option.value}
          type="button"
          size="default"
          variant={view === option.value ? "default" : "outline"}
          className={
            view === option.value
              ? "capitalize"
              : "capitalize border-transparent text-blue-700 hover:text-blue-700"
          }
          onClick={() => onChange(option.value)}
        >
          <HugeiconsIcon icon={option.icon} size={16} strokeWidth={2} />
          {option.value}
        </Button>
      ))}
    </div>
  );
}
