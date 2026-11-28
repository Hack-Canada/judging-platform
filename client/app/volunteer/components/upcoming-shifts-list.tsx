import type { Shift } from "@/app/volunteer/data/shifts";
import { ShiftCard } from "@/app/volunteer/components/shift-card";
import { SectionLabel } from "@/app/volunteer/components/section-label";

export function UpcomingShiftsList({
  shifts,
  onSelect,
}: {
  shifts: Shift[];
  onSelect: (shift: Shift) => void;
}) {
  return (
    <section
      className="hacker-card-enter mt-7 flex flex-col gap-3"
      style={{ animationDelay: "160ms" }}
    >
      <SectionLabel>Up next · {shifts.length}</SectionLabel>
      {shifts.length === 0 ? (
        <p className="rounded-[1.25rem] border border-dashed border-[var(--bg-gray-dark)] bg-[var(--bg-white)] p-5 [font-family:var(--font-figtree)] text-sm text-[var(--text-secondary)]">
          No more shifts scheduled. Thanks for helping out!
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {shifts.map((shift) => (
            <ShiftCard key={shift.id} shift={shift} onClick={onSelect} />
          ))}
        </div>
      )}
    </section>
  );
}
