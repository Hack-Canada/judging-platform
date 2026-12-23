"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Scale } from "lucide-react";

import { CopyLinkButton } from "@/components/admin/copy-link-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { GeneralCoverage } from "@/lib/judging/general-config";
import { clampPasses, summarizeRotation } from "@/lib/judging/general-rotation";
import { cn } from "@/lib/utils";

const PRESETS = [1, 2, 3];

function minutesLabel(total: number): string {
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Desk link for one room's General judges. */
export function generalRoomDeskPath(room: string): string {
  const code = `general-${room.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return `/judging?code=${code}&stream=general&room=${encodeURIComponent(room)}`;
}

export function GeneralJudgingCard({
  initialPasses,
  rooms,
  teams,
  slotMinutes,
  coverage,
}: {
  initialPasses: number;
  rooms: string[];
  teams: number;
  slotMinutes: number;
  coverage: GeneralCoverage | null;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(initialPasses);
  const [passes, setPasses] = useState(initialPasses);
  const [custom, setCustom] = useState(!PRESETS.includes(initialPasses));
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const max = rooms.length;
  const summary = summarizeRotation(teams, max, passes, slotMinutes);
  const changed = passes !== saved;
  const donePct = coverage && coverage.teams ? Math.round((coverage.complete / coverage.teams) * 100) : 0;

  async function apply() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/general-judging", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passes }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Couldn't update General judging.");
      setSaved(data.passes);
      setConfirming(false);
      toast.success(
        `Every team now visits ${data.passes} General ${data.passes === 1 ? "room" : "rooms"} · ${data.pitches} pitches scheduled`,
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't update General judging.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="general-judging-title"
      className="rounded-2xl border bg-white/70 p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--bg-primary-light)] text-[var(--brand-primary)]">
            <Scale className="size-4" />
          </span>
          <div>
            <h3
              id="general-judging-title"
              className="[font-family:var(--font-figtree)] font-bold text-[var(--brand-secondary)]"
            >
              General judging
            </h3>
            <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
              Every team is judged in General. Choose how many different rooms each team visits.
            </p>
          </div>
        </div>
        {coverage ? (
          <div className="min-w-48 text-right text-sm">
            <div>
              <strong>{coverage.complete}</strong> of {coverage.teams} teams judged {saved}×
            </div>
            <div
              className="mt-1 h-1.5 rounded-full bg-muted"
              role="progressbar"
              aria-label="Teams fully judged in General"
              aria-valuemin={0}
              aria-valuemax={coverage.teams}
              aria-valuenow={coverage.complete}
            >
              <div className="h-1.5 rounded-full bg-emerald-500" style={{ width: `${donePct}%` }} />
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {coverage.partial} in progress · {coverage.notStarted} not started
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">Each team visits</span>
        <div role="group" aria-label="General rooms per team" className="flex flex-wrap items-center gap-1.5">
          {PRESETS.filter((n) => n <= max).map((n) => (
            <Button
              key={n}
              type="button"
              size="sm"
              variant={!custom && passes === n ? "default" : "outline"}
              aria-pressed={!custom && passes === n}
              onClick={() => {
                setCustom(false);
                setPasses(n);
              }}
            >
              {n}×
            </Button>
          ))}
          <Button
            type="button"
            size="sm"
            variant={custom ? "default" : "outline"}
            aria-pressed={custom}
            onClick={() => setCustom(true)}
          >
            Custom
          </Button>
          {custom ? (
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              max={max}
              value={passes}
              aria-label={`Rooms per team, 1 to ${max}`}
              onChange={(e) => setPasses(clampPasses(e.target.value, max))}
              className="h-8 w-20"
            />
          ) : null}
        </div>
        <span className="text-sm text-muted-foreground">
          General {passes === 1 ? "room" : "rooms"} (max {max})
        </span>
      </div>

      <p className="mt-3 text-sm text-[var(--text-secondary)]">
        {teams} teams × {summary.passes} = <strong>{summary.pitches} General pitches</strong> across{" "}
        {max} rooms · {summary.perRoomPerRound} per room per round · {minutesLabel(summary.roundMinutes)} a
        round · about <strong>{minutesLabel(summary.totalMinutes)}</strong> in total.
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant={changed ? "default" : "outline"}
          disabled={busy || teams === 0}
          onClick={() => setConfirming(true)}
        >
          {changed ? "Apply to schedule" : "Rebuild schedule"}
        </Button>
        <span className="text-xs text-muted-foreground">
          {changed
            ? `Currently ${saved}×. Applying rebuilds the grid below.`
            : "Teams who submit late are added automatically. Rebuild only to start the rotation over."}
        </span>
      </div>

      <details className="mt-4 rounded-xl border bg-white/60 px-3 py-2 text-sm">
        <summary className="cursor-pointer font-medium text-[var(--brand-secondary)]">
          General judge desk links, one per room
        </summary>
        <p className="mt-2 text-xs text-muted-foreground">
          Each desk shows only the teams pitching in that room, in schedule order.
        </p>
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">
          {rooms.map((room) => (
            <li key={room} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-muted/60">
              <a
                href={generalRoomDeskPath(room)}
                target="_blank"
                rel="noreferrer"
                className={cn("truncate font-mono text-xs text-[var(--brand-secondary)] hover:underline")}
              >
                {room}
              </a>
              <CopyLinkButton path={generalRoomDeskPath(room)} label={`${room} General desk`} />
            </li>
          ))}
        </ul>
      </details>

      <AlertDialog open={confirming} onOpenChange={(o) => !busy && setConfirming(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Judge every team {passes}× in General?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {`This rebuilds the whole pitch schedule: ${summary.pitches} pitches, ${
                passes === 1 ? "each team in one room" : `each team in ${passes} different rooms`
              }. Manual moves and pitches you added are replaced.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Keep current</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(e) => {
                e.preventDefault();
                void apply();
              }}
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              Rebuild schedule
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
