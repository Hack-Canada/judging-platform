"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Plus, Tags, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const MAX_LENGTH = 80;

/** Organizer-managed track list: hackers pick from it, sponsors get one of it. */
export function TracksManager({
  initialTracks,
  embedded = false,
}: {
  initialTracks: string[];
  /** Drop the card border when it sits inside another card. */
  embedded?: boolean;
}) {
  const router = useRouter();
  const [tracks, setTracks] = useState(initialTracks);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(next: string[], success: string) {
    const previous = tracks;
    setTracks(next); // optimistic
    setSaving(true);
    try {
      const res = await fetch("/api/admin/tracks", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tracks: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Couldn't save tracks.");
      setTracks(data.tracks);
      toast.success(success);
      router.refresh();
      return true;
    } catch (err) {
      setTracks(previous);
      toast.error(err instanceof Error ? err.message : "Couldn't save tracks.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = draft.trim().replace(/\s+/g, " ");
    if (!name) return;
    if (tracks.some((t) => t.toLowerCase() === name.toLowerCase())) {
      toast.error(`“${name}” is already a track.`);
      return;
    }
    if (await save([...tracks, name], `Added “${name}”`)) setDraft("");
  }

  return (
    <section id="tracks" className={embedded ? "scroll-mt-24" : "rounded-2xl border bg-white/70 p-4 shadow-sm"}>
      <div className="flex items-start gap-3">
        <Tags className="mt-0.5 size-4 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
        <div>
          <h3 className="font-semibold text-[var(--brand-secondary)]">Tracks hackers can pick</h3>
          <p className="text-sm text-muted-foreground">
            Every project is also in General automatically. Removing a track doesn&apos;t change
            projects that already entered it.
          </p>
        </div>
      </div>

      <form onSubmit={add} className="mt-3 flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="e.g. Cloudinary Challenge"
          aria-label="New track name"
          maxLength={MAX_LENGTH}
          disabled={saving}
          className="max-w-sm"
        />
        <Button type="submit" disabled={saving || !draft.trim()}>
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
          Add track
        </Button>
      </form>

      {tracks.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          No tracks yet. Hackers won&apos;t see a track picker until you add one.
        </p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Tracks">
          {tracks.map((track) => (
            <li
              key={track}
              className="inline-flex items-center gap-1 rounded-full border bg-[var(--bg-light)] py-1 pr-1 pl-3 text-sm font-medium text-[var(--brand-secondary)]"
            >
              {track}
              <button
                type="button"
                disabled={saving}
                onClick={() => void save(tracks.filter((t) => t !== track), `Removed “${track}”`)}
                className="grid size-6 place-items-center rounded-full text-muted-foreground hover:bg-white hover:text-destructive disabled:opacity-50"
                aria-label={`Remove ${track}`}
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
