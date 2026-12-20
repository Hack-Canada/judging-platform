"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Play, RotateCcw, Timer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getSelectionWindow,
  type SelectionConfig,
} from "@/lib/sponsor/selection";

function formatClock(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** Server renders in its own timezone; the browser re-renders in the viewer's. */
function ClockTime({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {formatClock(iso)}
    </time>
  );
}

// Organizer control for the sponsor project-selection window: sponsors get
// `durationMinutes` from "Open" to pick up to `maxPicks` projects in their track.
export function SponsorSelectionControl({
  initialConfig,
  serverNow,
}: {
  initialConfig: SelectionConfig;
  serverNow: string;
}) {
  const [config, setConfig] = useState(initialConfig);
  const [maxPicks, setMaxPicks] = useState(initialConfig.maxPicks);
  const [duration, setDuration] = useState(initialConfig.durationMinutes);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const [now, setNow] = useState(() => new Date(serverNow).getTime());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);

  const selection = getSelectionWindow(config, new Date(now));
  const dirty = maxPicks !== config.maxPicks || duration !== config.durationMinutes;

  async function patch(body: Record<string, unknown>, success: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/sponsor-selection", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Update failed");
      setConfig(data.config);
      setMaxPicks(data.config.maxPicks);
      setDuration(data.config.durationMinutes);
      setNow(Date.now());
      toast.success(success);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  const status =
    selection.phase === "not_open" ? (
      "Not open yet"
    ) : selection.phase === "open" ? (
      <>
        Open · closes <ClockTime iso={selection.closesAt!} />
      </>
    ) : (
      <>
        Closed at <ClockTime iso={selection.closesAt!} /> · picks locked
      </>
    );

  return (
    <section className="rounded-2xl border bg-white/70 p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 [font-family:var(--font-figtree)] text-base font-bold text-[var(--brand-secondary)]">
            <Timer className="size-4" aria-hidden="true" />
            Sponsor project selection
          </h3>
          <p className="mt-0.5 text-sm text-muted-foreground">
            When you open it, every sponsor with a track gets {duration} minutes to pick up to{" "}
            {maxPicks} projects. They can lock in early; when time runs out, picks lock
            automatically.
          </p>
          <p className="mt-1 text-sm font-medium text-foreground" aria-live="polite">
            {status}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1">
            <Label htmlFor="sponsor-max-picks" className="text-xs">
              Max picks
            </Label>
            <Input
              id="sponsor-max-picks"
              type="number"
              min={1}
              value={maxPicks}
              onChange={(e) => setMaxPicks(Number(e.target.value) || 1)}
              className="h-8 w-20"
            />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="sponsor-duration" className="text-xs">
              Minutes
            </Label>
            <Input
              id="sponsor-duration"
              type="number"
              min={1}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value) || 1)}
              className="h-8 w-20"
            />
          </div>
          {dirty ? (
            <Button
              size="sm"
              variant="outline"
              className="h-8"
              disabled={busy}
              onClick={() => patch({ maxPicks, durationMinutes: duration }, "Selection settings saved")}
            >
              Save
            </Button>
          ) : null}
          <Button
            size="sm"
            className="h-8"
            disabled={busy || selection.phase === "open"}
            onClick={() =>
              patch(
                { action: "open", maxPicks, durationMinutes: duration },
                `Selection open for ${duration} min`
              )
            }
          >
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
            {selection.phase === "closed" ? "Reopen selection" : "Open selection"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-8"
            disabled={busy || !config.opensAt}
            onClick={() => patch({ action: "reset" }, "Selection reset. Sponsors' picks are kept.")}
            title="Close selection and go back to not-open. Picks are kept."
          >
            <RotateCcw className="size-3.5" />
            Reset
          </Button>
        </div>
      </div>
    </section>
  );
}
