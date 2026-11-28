import type { Shift } from "@/app/volunteer/data/shifts";
import { ShiftCard } from "@/app/volunteer/components/shift-card";
import { SectionLabel } from "@/app/volunteer/components/section-label";

export function CurrentShiftCard({
  shift,
  onSelect,
}: {
  shift: Shift | undefined;
  onSelect: (shift: Shift) => void;
}) {
  return (
    <section
      className="hacker-card-enter flex flex-col gap-3"
      style={{ animationDelay: "100ms" }}
    >
      <SectionLabel>Right now</SectionLabel>
      {shift ? (
        <ShiftCard shift={shift} current onClick={onSelect} />
      ) : (
        <p className="rounded-[1.25rem] border border-dashed border-[var(--bg-gray-dark)] bg-[var(--bg-white)] p-5 [font-family:var(--font-figtree)] text-sm text-[var(--text-secondary)]">
          You&apos;re not on shift right now.
        </p>
      )}
    </section>
  );
}
