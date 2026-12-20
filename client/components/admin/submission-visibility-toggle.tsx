"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Send } from "lucide-react";

import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/** Admin switch that shows or hides the hacker portal's Submission tab. */
export function SubmissionVisibilityToggle({ initialOpen }: { initialOpen: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(initialOpen);
  const [saving, setSaving] = useState(false);

  async function toggle(next: boolean) {
    setOpen(next); // optimistic
    setSaving(true);
    try {
      const res = await fetch("/api/admin/hacker-portal", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionsOpen: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Couldn't save the setting.");
      toast.success(
        next ? "Submission tab is now visible to hackers" : "Submission tab is now hidden from hackers"
      );
      router.refresh();
    } catch (err) {
      setOpen(!next);
      toast.error(err instanceof Error ? err.message : "Couldn't save the setting.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex items-center gap-4 rounded-2xl border bg-white/70 p-4 shadow-sm">
      <span
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-xl",
          open ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
        )}
      >
        <Send className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <label
          htmlFor="submission-visibility"
          className="block font-semibold text-[var(--brand-secondary)]"
        >
          Show Submission in the hacker portal
        </label>
        <p className="text-sm text-muted-foreground">
          {open
            ? "Hackers can see the Submission tab and submit projects."
            : "Hidden. Hackers don't see the tab, and new submissions are blocked."}
        </p>
      </div>
      <Switch
        id="submission-visibility"
        checked={open}
        disabled={saving}
        onCheckedChange={(checked) => void toggle(checked)}
      />
    </div>
  );
}
