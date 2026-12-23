"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, ChevronDown, ListChecks, Loader2, LockOpen, Plus, Search, Timer } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  effectiveConfig,
  getSelectionWindow,
  sponsorStatus,
  type SelectionConfig,
  type SponsorStatus,
} from "@/lib/sponsor/selection";
import type { AdminSponsorRow } from "@/lib/sponsor/store";
import { sponsorLinkPath } from "@/lib/sponsor/link";
import { AddPersonDialog } from "@/components/admin/add-person-dialog";
import { CopyLinkButton } from "@/components/admin/copy-link-button";
import { DeletePersonButton } from "@/components/admin/delete-person-button";
import { cn } from "@/lib/utils";

const REFRESH_MS = 15_000;

const STATUS_META: Record<SponsorStatus, { label: string; className: string; hint: string }> = {
  no_track: {
    label: "Needs a track",
    className: "border-amber-300 bg-amber-50 text-amber-900",
    hint: "Pick a track so this sponsor can choose projects.",
  },
  waiting: {
    label: "Ready",
    className: "border-slate-200 bg-slate-50 text-slate-700",
    hint: "Waiting for you to open picking.",
  },
  picking: {
    label: "Picking",
    className: "border-sky-200 bg-sky-50 text-sky-900",
    hint: "Picking is open; they haven't locked in yet.",
  },
  locked: {
    label: "Locked in",
    className: "border-emerald-200 bg-emerald-50 text-emerald-900",
    hint: "Picks are final. They can start judging.",
  },
  closed: {
    label: "Window closed",
    className: "border-slate-200 bg-slate-100 text-slate-700",
    hint: "Picking has ended; picks are final.",
  },
};

type PendingTrack = { sponsor: AdminSponsorRow; track: string | null };

export function SponsorsManager({
  sponsors,
  tracks,
  config,
  serverNow,
}: {
  sponsors: AdminSponsorRow[];
  tracks: { track: string; count: number }[];
  config: SelectionConfig;
  serverNow: string;
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingTrack, setPendingTrack] = useState<PendingTrack | null>(null);
  const [managing, setManaging] = useState<AdminSponsorRow | null>(null);
  // Per-sponsor settings (limit, extra time, picks) stay folded away until asked for.
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  function toggleExpanded(id: string) {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // Keep pick counts and statuses live while sponsors are choosing.
  useEffect(() => {
    const id = setInterval(() => router.refresh(), REFRESH_MS);
    return () => clearInterval(id);
  }, [router]);

  const trackCount = new Map(tracks.map((t) => [t.track, t.count]));

  async function patch(sponsorId: string, body: Record<string, unknown>, success: string) {
    setBusyId(sponsorId);
    try {
      const res = await fetch(`/api/admin/sponsors/${sponsorId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Update failed");
      toast.success(success);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  function requestTrackChange(sponsor: AdminSponsorRow, value: string) {
    const track = value || null;
    if (track === sponsor.track) return;
    // Changing track throws away picks made in the old one, so confirm first.
    if (sponsor.pickCount > 0 || sponsor.picksLockedAt) {
      setPendingTrack({ sponsor, track });
      return;
    }
    void patch(
      sponsor.id,
      { track },
      track ? `${sponsor.companyName} → ${track}` : `${sponsor.companyName} has no track`
    );
  }

  const addSponsor = (
    <AddPersonDialog
      noun="sponsor"
      endpoint="/api/admin/sponsors"
      description="Add a sponsor by hand. You can give them a judging track now or later."
      successMessage={(v) => `Added ${v.companyName}`}
      fields={[
        { name: "companyName", label: "Company", placeholder: "Northwind Labs", autoComplete: "organization" },
        { name: "contactName", label: "Contact name", placeholder: "Alexa Reyes", autoComplete: "name" },
        { name: "contactEmail", label: "Contact email", type: "email", placeholder: "alexa@northwind.com", autoComplete: "email" },
        {
          name: "track",
          label: "Judging track (optional)",
          options: [
            { value: "", label: "No track (not judging)" },
            ...tracks.map((t) => ({
              value: t.track,
              label: `${t.track} (${t.count} ${t.count === 1 ? "project" : "projects"})`,
            })),
          ],
        },
      ]}
    />
  );

  if (sponsors.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
        No sponsors yet. Add one to get started.
        {addSponsor}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {sponsors.length} {sponsors.length === 1 ? "sponsor" : "sponsors"}
        </p>
        {addSponsor}
      </div>
      <ul className="grid gap-2">
        {sponsors.map((sponsor) => {
          // Each sponsor's own limit and deadline (organizer overrides applied).
          const effective = effectiveConfig(config, sponsor);
          const selection = getSelectionWindow(effective, new Date(serverNow));
          const status = sponsorStatus({
            track: sponsor.track,
            window: selection,
            locked: Boolean(sponsor.picksLockedAt),
          });
          const meta = STATUS_META[status];
          const busy = busyId === sponsor.id;
          const selectId = `track-${sponsor.id}`;
          // Keep a sponsor's current track selectable even if no submission uses it any more.
          const options =
            sponsor.track && !trackCount.has(sponsor.track)
              ? [{ track: sponsor.track, count: 0 }, ...tracks]
              : tracks;

          const expanded = expandedIds.has(sponsor.id);
          const settingsId = `settings-${sponsor.id}`;

          return (
            <li key={sponsor.id} className="rounded-xl border bg-white/70 shadow-sm">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
                <div className="min-w-0 flex-1 basis-56">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[var(--brand-secondary)]">{sponsor.companyName}</span>
                    <Badge variant="outline" className={cn("font-medium", meta.className)} title={meta.hint}>
                      {meta.label}
                    </Badge>
                    {sponsor.extraMinutes > 0 ? (
                      <Badge variant="outline" className="border-sky-200 bg-sky-50 font-medium text-sky-900">
                        +{sponsor.extraMinutes} min
                      </Badge>
                    ) : null}
                    {sponsor.track && sponsor.maxPicks !== null ? (
                      <Badge variant="outline" className="font-medium">
                        Limit {sponsor.maxPicks}
                      </Badge>
                    ) : null}
                  </div>
                  <div className="truncate text-xs text-muted-foreground">
                    {sponsor.contactName} · {sponsor.contactEmail}
                  </div>
                </div>

                <div className="w-full sm:w-60">
                  <label htmlFor={selectId} className="sr-only">
                    Judging track for {sponsor.companyName}
                  </label>
                  <NativeSelect
                    id={selectId}
                    className="w-full"
                    value={sponsor.track ?? ""}
                    disabled={busy}
                    onChange={(e) => requestTrackChange(sponsor, e.target.value)}
                  >
                    <NativeSelectOption value="">No track (not judging)</NativeSelectOption>
                    {options.map((t) => (
                      <NativeSelectOption key={t.track} value={t.track}>
                        {t.track} ({t.count} {t.count === 1 ? "project" : "projects"})
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>

                <div className="flex items-center gap-2">
                {sponsor.track ? (
                  <span className="min-w-16 text-sm tabular-nums" title={`${sponsor.pickCount} of ${effective.maxPicks} projects picked`}>
                    <strong className="text-[var(--brand-secondary)]">{sponsor.pickCount}</strong>
                    <span className="text-muted-foreground"> / {effective.maxPicks} picked</span>
                  </span>
                ) : (
                  <span className="min-w-16 text-xs text-muted-foreground">Not judging</span>
                )}
                {sponsor.picksLockedAt ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8"
                    disabled={busy}
                    onClick={() =>
                      patch(
                        sponsor.id,
                        { unlock: true },
                        `${sponsor.companyName} can change their picks again`
                      )
                    }
                    title="Let this sponsor change their picks again"
                  >
                    {busy ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <LockOpen className="size-3.5" />
                    )}
                    Unlock
                  </Button>
                ) : null}
                {sponsor.track ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 px-2 text-muted-foreground"
                    aria-expanded={expanded}
                    aria-controls={settingsId}
                    onClick={() => toggleExpanded(sponsor.id)}
                    title="Pick limit, extra time and picks"
                  >
                    More
                    <ChevronDown className={cn("size-3.5 transition-transform", expanded && "rotate-180")} />
                  </Button>
                ) : null}
                <CopyLinkButton path={sponsorLinkPath(sponsor.id)} label={`${sponsor.companyName}'s sponsor portal`} />
                <DeletePersonButton
                  endpoint={`/api/admin/sponsors/${sponsor.id}`}
                  name={sponsor.companyName}
                  consequence="their project picks and booth assignments"
                />
                </div>
              </div>

              {sponsor.track && expanded ? (
                <div
                  id={settingsId}
                  className="flex flex-wrap items-end gap-x-5 gap-y-3 border-t bg-[var(--bg-light)]/50 px-4 py-3"
                >
                  <LimitInput
                    key={`${sponsor.id}-${sponsor.maxPicks ?? "default"}`}
                    sponsor={sponsor}
                    globalLimit={config.maxPicks}
                    disabled={busy}
                    onSave={(maxPicks) =>
                      patch(
                        sponsor.id,
                        { maxPicks },
                        maxPicks === null
                          ? `${sponsor.companyName} uses the default limit (${config.maxPicks})`
                          : `${sponsor.companyName} can pick up to ${maxPicks}`
                      )
                    }
                  />
                  <div className="grid gap-1">
                    <span className="text-xs font-medium text-muted-foreground">Extra time</span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          "inline-flex h-8 min-w-16 items-center justify-center gap-1 rounded-md border px-2 text-sm tabular-nums",
                          sponsor.extraMinutes > 0 && "border-sky-200 bg-sky-50 font-semibold text-sky-900"
                        )}
                      >
                        <Timer className="size-3.5" aria-hidden="true" />
                        {sponsor.extraMinutes > 0 ? `+${sponsor.extraMinutes} min` : "None"}
                      </span>
                      {[5, 10, 15].map((m) => (
                        <Button
                          key={m}
                          size="sm"
                          variant="outline"
                          className="h-8 px-2"
                          disabled={busy}
                          onClick={() =>
                            patch(
                              sponsor.id,
                              { extraMinutes: sponsor.extraMinutes + m },
                              `${sponsor.companyName} gets ${sponsor.extraMinutes + m} extra minutes`
                            )
                          }
                          aria-label={`Give ${sponsor.companyName} ${m} more minutes`}
                        >
                          +{m}
                        </Button>
                      ))}
                      {sponsor.extraMinutes > 0 ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 px-2"
                          disabled={busy}
                          onClick={() =>
                            patch(sponsor.id, { extraMinutes: 0 }, `${sponsor.companyName}'s extra time cleared`)
                          }
                        >
                          Clear
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  {selection.closesAt && sponsor.extraMinutes > 0 ? (
                    <p className="pb-1.5 text-xs text-muted-foreground">
                      Their deadline:{" "}
                      <time dateTime={selection.closesAt} suppressHydrationWarning>
                        {new Date(selection.closesAt).toLocaleTimeString([], {
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </time>
                    </p>
                  ) : null}
                  <Button
                    size="sm"
                    variant="outline"
                    className="ml-auto h-8"
                    onClick={() => setManaging(sponsor)}
                  >
                    <ListChecks className="size-3.5" />
                    Manage picks
                  </Button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      <ManagePicksDialog
        sponsor={managing}
        onClose={() => {
          setManaging(null);
          router.refresh();
        }}
      />

      <AlertDialog open={!!pendingTrack} onOpenChange={(o) => !o && setPendingTrack(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change {pendingTrack?.sponsor.companyName}&apos;s track?</AlertDialogTitle>
            <AlertDialogDescription>
              They&apos;ve already picked {pendingTrack?.sponsor.pickCount}{" "}
              {pendingTrack?.sponsor.pickCount === 1 ? "project" : "projects"} from{" "}
              {pendingTrack?.sponsor.track ?? "their current track"}. Switching to{" "}
              {pendingTrack?.track ?? "no track"} clears those picks
              {pendingTrack?.sponsor.picksLockedAt ? " and unlocks them" : ""}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep current track</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!pendingTrack) return;
                const { sponsor, track } = pendingTrack;
                setPendingTrack(null);
                void patch(
                  sponsor.id,
                  { track },
                  track ? `${sponsor.companyName} → ${track}` : `${sponsor.companyName} has no track`
                );
              }}
            >
              Change track &amp; clear picks
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function LimitInput({
  sponsor,
  globalLimit,
  disabled,
  onSave,
}: {
  sponsor: AdminSponsorRow;
  globalLimit: number;
  disabled: boolean;
  onSave: (maxPicks: number | null) => void;
}) {
  const [value, setValue] = useState(sponsor.maxPicks === null ? "" : String(sponsor.maxPicks));
  const id = `limit-${sponsor.id}`;

  function commit() {
    const trimmed = value.trim();
    const next = trimmed === "" ? null : Number(trimmed);
    if (next === sponsor.maxPicks) return;
    if (next !== null && (!Number.isInteger(next) || next < 1)) {
      toast.error("Pick limit must be a whole number of 1 or more. Leave it blank for the default.");
      setValue(sponsor.maxPicks === null ? "" : String(sponsor.maxPicks));
      return;
    }
    onSave(next);
  }

  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        Pick limit
      </label>
      <Input
        id={id}
        type="number"
        min={1}
        inputMode="numeric"
        value={value}
        placeholder={`${globalLimit} (default)`}
        disabled={disabled}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        className="h-8 w-32"
      />
    </div>
  );
}

type ManagedProject = { id: string; name: string; team: string; room: string | null };

function ManagePicksDialog({
  sponsor,
  onClose,
}: {
  sponsor: AdminSponsorRow | null;
  onClose: () => void;
}) {
  const [data, setData] = useState<{
    projects: ManagedProject[];
    pickIds: string[];
    maxPicks: number;
  } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const sponsorId = sponsor?.id ?? null;

  useEffect(() => {
    if (!sponsorId) return;
    let cancelled = false;
    fetch(`/api/admin/sponsors/${sponsorId}/picks`, { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => {
        if (cancelled) return;
        if (!json.ok) throw new Error(json.error ?? "Couldn't load picks");
        setData({ projects: json.projects, pickIds: json.pickIds, maxPicks: json.maxPicks });
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "Couldn't load picks");
      });
    return () => {
      cancelled = true;
    };
  }, [sponsorId]);

  const picked = useMemo(() => new Set(data?.pickIds ?? []), [data]);
  const visible = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    const list = q
      ? data.projects.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.team.toLowerCase().includes(q) ||
            (p.room ?? "").toLowerCase().includes(q)
        )
      : data.projects;
    // Picked projects first so the current list is visible at a glance.
    return [...list].sort((a, b) => Number(picked.has(b.id)) - Number(picked.has(a.id)));
  }, [data, query, picked]);

  async function toggle(projectId: string) {
    if (!sponsorId || !data) return;
    const next = !picked.has(projectId);
    setPending(projectId);
    try {
      const res = await fetch(`/api/admin/sponsors/${sponsorId}/picks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, picked: next }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Update failed");
      setData({ ...data, pickIds: json.pickIds });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setPending(null);
    }
  }

  function close() {
    setData(null);
    setLoadError(null);
    setQuery("");
    onClose();
  }

  const atLimit = data ? data.pickIds.length >= data.maxPicks : false;

  return (
    <Dialog open={!!sponsor} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{sponsor?.companyName}&apos;s picks</DialogTitle>
          <DialogDescription>
            Add or remove projects from {sponsor?.track}. This works even if picking is closed
            or the sponsor has locked in; the sponsor sees changes within a few seconds.
          </DialogDescription>
        </DialogHeader>

        {loadError ? (
          <p role="alert" className="text-sm text-destructive">{loadError}</p>
        ) : !data ? (
          <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Loading projects…
          </div>
        ) : (
          <div className="grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm" aria-live="polite">
                <span className="font-bold tabular-nums">{data.pickIds.length}</span> /{" "}
                {data.maxPicks} picked
                {atLimit ? (
                  <span className="text-muted-foreground"> · at limit (raise it to add more)</span>
                ) : null}
              </p>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search projects"
                  aria-label="Search projects"
                  className="h-8 w-56 pl-8"
                />
              </div>
            </div>
            <ul className="max-h-[50vh] divide-y overflow-y-auto rounded-lg border">
              {visible.length === 0 ? (
                <li className="p-4 text-center text-sm text-muted-foreground">
                  {data.projects.length === 0 ? "No projects in this track." : "No matches."}
                </li>
              ) : (
                visible.map((p) => {
                  const isPicked = picked.has(p.id);
                  return (
                    <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{p.name}</div>
                        <div className="truncate text-xs text-muted-foreground">
                          {p.team}
                          {p.room ? ` · ${p.room}` : ""}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant={isPicked ? "default" : "outline"}
                        className="h-7 shrink-0"
                        disabled={pending === p.id || (!isPicked && atLimit)}
                        aria-pressed={isPicked}
                        aria-label={isPicked ? `Remove ${p.name}` : `Add ${p.name}`}
                        onClick={() => toggle(p.id)}
                      >
                        {pending === p.id ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : isPicked ? (
                          <Check className="size-3.5" />
                        ) : (
                          <Plus className="size-3.5" />
                        )}
                        {isPicked ? "Picked" : "Add"}
                      </Button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={close}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
