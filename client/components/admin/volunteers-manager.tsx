"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { AddPersonDialog } from "@/components/admin/add-person-dialog";
import { DeletePersonButton } from "@/components/admin/delete-person-button";
import type { AdminVolunteerRow } from "@/lib/volunteer/store";

export function VolunteersManager({ volunteers }: { volunteers: AdminVolunteerRow[] }) {
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return volunteers;
    return volunteers.filter(
      (v) => v.name.toLowerCase().includes(q) || v.email.toLowerCase().includes(q)
    );
  }, [volunteers, query]);

  const addVolunteer = (
    <AddPersonDialog
      noun="volunteer"
      endpoint="/api/admin/volunteers"
      description="Add a volunteer by hand. They'll be listed here right away."
      successMessage={(v) => `Added ${v.name}`}
      fields={[
        { name: "name", label: "Name", placeholder: "Priya Nair", autoComplete: "name" },
        { name: "email", label: "Email", type: "email", placeholder: "priya@hackcanada.dev", autoComplete: "email" },
      ]}
    />
  );

  if (volunteers.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
        No volunteers yet. Add one to get started.
        {addVolunteer}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name or email"
            aria-label="Search volunteers"
            className="pl-8"
          />
        </div>
        <div className="flex items-center gap-3">
          <p className="text-sm text-muted-foreground">
            {volunteers.length} {volunteers.length === 1 ? "volunteer" : "volunteers"}
          </p>
          {addVolunteer}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">
          No volunteers match “{query.trim()}”.
        </div>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-white/70 shadow-sm">
          {visible.map((v) => (
            <li key={v.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold text-[var(--brand-secondary)]">{v.name}</div>
                <div className="truncate text-xs text-muted-foreground">{v.email}</div>
              </div>
              <div className="hidden text-right text-xs text-muted-foreground sm:block">
                <div>
                  {v.shiftCount} {v.shiftCount === 1 ? "shift" : "shifts"}
                </div>
                <div>
                  Added{" "}
                  <time dateTime={v.createdAt} suppressHydrationWarning>
                    {new Date(v.createdAt).toLocaleDateString([], { month: "short", day: "numeric" })}
                  </time>
                </div>
              </div>
              <DeletePersonButton
                endpoint={`/api/admin/volunteers/${v.id}`}
                name={v.name}
                consequence="their shift assignments"
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
