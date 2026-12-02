"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Coffee, ListChecks, PartyPopper, Radio } from "lucide-react";
import { ActionFeedback } from "@/components/judging/action-feedback";
import { DecisionBar } from "@/components/judging/decision-bar";
import { DelayControl } from "@/components/judging/delay-control";
import { DeskHeader } from "@/components/judging/desk-header";
import { DeskNotice, NoticeButton } from "@/components/judging/desk-notice";
import { JudgeNotesPanel } from "@/components/judging/judge-notes-panel";
import { LoadingShell } from "@/components/judging/loading-shell";
import { ProjectPanel } from "@/components/judging/project-panel";
import { ProjectQueue } from "@/components/judging/project-queue";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  loadJudgeCode,
  normalizeJudgeCode,
  resolveJudgeId,
  saveJudgeCode,
} from "@/lib/judging/judge-identity";
import { mergeStorageWithServer, serverRowsToStorage } from "@/lib/judging/hydrate-judgments";
import {
  enqueueJudgment,
  fetchJudgingConfig,
  fetchJudgmentsFromServer,
  syncNotesNow,
  syncRatingNow,
  syncWinnerNow,
  type JudgmentAction,
} from "@/lib/judging/offline-queue";
import {
  findBreakState,
  findLiveSlot,
  getAdjacentProjectIds,
  getNextUnjudgedProjectId,
  pickPrimarySlot,
  slotsForProject,
  slotsForStream,
  streamProgress,
  withDerivedStatus,
} from "@/lib/judging/slots";
import {
  applyScheduleOffset,
  formatOffsetLabel,
  loadLocalScheduleOffset,
  saveLocalScheduleOffset,
} from "@/lib/judging/schedule-offset";
import {
  clearJudgingStorage,
  loadJudgingStorage,
  saveJudgingStorage,
} from "@/lib/judging/storage";
import { useJudgingSync } from "@/lib/judging/use-judging-sync";
import type {
  JudgeNotes,
  JudgingProject,
  JudgingSlot,
  JudgingStream,
  SkipReason,
} from "@/lib/judging/types";

const JUDGING_ROUND = 1;

type JudgingPortalProps = {
  projects: JudgingProject[];
  slots: JudgingSlot[];
  streams: JudgingStream[];
  initialStreamId?: string;
  initialScheduleOffset?: number;
  initialJudgeCode?: string;
  scheduleApproximate?: boolean;
  /** When set via ?stream=, judge cannot switch to other tracks. */
  streamLocked?: boolean;
};

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: "smooth" });
}

type FeedbackState = {
  message: string;
  detail?: string;
  actionLabel?: string;
  onAction?: () => void;
} | null;

function applyStorage(
  streamId: string,
  setters: {
    setJudgedIds: (v: Set<string>) => void;
    setSkippedIds: (v: Set<string>) => void;
    setSkipReasons: (v: Record<string, SkipReason>) => void;
    setNotes: (v: JudgeNotes) => void;
    setEarlyMarkedIds: (v: Set<string>) => void;
    setWinnerIds: (v: Set<string>) => void;
    setRatings: (v: Record<string, number>) => void;
  }
) {
  const stored = loadJudgingStorage(streamId, JUDGING_ROUND);
  setters.setJudgedIds(new Set(stored.judgedIds));
  setters.setSkippedIds(new Set(stored.skippedIds));
  setters.setSkipReasons(stored.skipReasons);
  setters.setNotes(stored.notes);
  setters.setEarlyMarkedIds(new Set(stored.earlyMarkedIds));
  setters.setWinnerIds(new Set(stored.winnerIds));
  setters.setRatings(stored.ratings);
}

export function JudgingPortal({
  projects,
  slots,
  streams,
  initialStreamId,
  initialScheduleOffset = 0,
  initialJudgeCode,
  scheduleApproximate = false,
  streamLocked = false,
}: JudgingPortalProps) {
  const [now, setNow] = useState(() => Date.now());
  const [clientServerDeltaMs, setClientServerDeltaMs] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [judgeCode, setJudgeCode] = useState<string | null>(null);
  const [scheduleOffsetMinutes, setScheduleOffsetMinutes] = useState(
    () => initialScheduleOffset || loadLocalScheduleOffset()
  );
  const [activeStreamId, setActiveStreamId] = useState(
    () => initialStreamId ?? streams[0]?.id ?? ""
  );
  const [activeProjectId, setActiveProjectId] = useState<string>("");
  const [judgedIds, setJudgedIds] = useState<Set<string>>(new Set());
  const [skippedIds, setSkippedIds] = useState<Set<string>>(new Set());
  const [skipReasons, setSkipReasons] = useState<Record<string, SkipReason>>({});
  const [earlyMarkedIds, setEarlyMarkedIds] = useState<Set<string>>(new Set());
  const [winnerIds, setWinnerIds] = useState<Set<string>>(new Set());
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<JudgeNotes>({});
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [skipPickerProjectId, setSkipPickerProjectId] = useState<string | null>(null);
  const [pendingSkipReason, setPendingSkipReason] = useState<SkipReason | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const notesDebounceRef = useRef<number | null>(null);

  const judgeId = resolveJudgeId(judgeCode);
  const adjustedNow = now + clientServerDeltaMs;

  useEffect(() => {
    const fromUrl = normalizeJudgeCode(initialJudgeCode);
    if (fromUrl) {
      saveJudgeCode(fromUrl);
      setJudgeCode(fromUrl);
    } else {
      setJudgeCode(loadJudgeCode());
    }
  }, [initialJudgeCode]);

  useEffect(() => {
    void fetchJudgingConfig().then(({ scheduleOffsetMinutes: minutes, serverNow }) => {
      setScheduleOffsetMinutes(minutes);
      saveLocalScheduleOffset(minutes);
      if (serverNow) {
        setClientServerDeltaMs(new Date(serverNow).getTime() - Date.now());
      }
    });
  }, []);

  const handleOffsetChange = useCallback((minutes: number) => {
    setScheduleOffsetMinutes(minutes);
    saveLocalScheduleOffset(minutes);
  }, []);

  const { status: syncStatus, pendingCount, pendingSummary, syncNow, refreshPending } =
    useJudgingSync(handleOffsetChange);

  const offsetSlots = useMemo(
    () => applyScheduleOffset(slots, scheduleOffsetMinutes),
    [slots, scheduleOffsetMinutes]
  );

  useEffect(() => {
    if (!feedback || feedback.actionLabel) return;
    const id = window.setTimeout(() => setFeedback(null), 4000);
    return () => window.clearTimeout(id);
  }, [feedback]);

  const derivedSlots = useMemo(
    () => withDerivedStatus(offsetSlots, adjustedNow),
    [offsetSlots, adjustedNow]
  );
  const streamSlots = useMemo(
    () => slotsForStream(derivedSlots, activeStreamId),
    [derivedSlots, activeStreamId]
  );

  const progressByStream = useMemo(() => {
    const map: Record<string, { judged: number; skipped: number; total: number }> = {};
    for (const stream of streams) {
      const streamOnly = slots.filter((s) => s.streamId === stream.id);
      if (stream.id === activeStreamId) {
        map[stream.id] = streamProgress(streamOnly, judgedIds, skippedIds);
      } else if (hydrated) {
        const stored = loadJudgingStorage(stream.id, JUDGING_ROUND);
        map[stream.id] = streamProgress(
          streamOnly,
          new Set(stored.judgedIds),
          new Set(stored.skippedIds)
        );
      } else {
        map[stream.id] = streamProgress(streamOnly, new Set(), new Set());
      }
    }
    return map;
  }, [streams, slots, hydrated, judgedIds, skippedIds, activeStreamId]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!activeStreamId && streams[0]) {
      setActiveStreamId(streams[0].id);
      return;
    }
    applyStorage(activeStreamId, {
      setJudgedIds,
      setSkippedIds,
      setSkipReasons,
      setNotes,
      setEarlyMarkedIds,
      setWinnerIds,
      setRatings,
    });
    setHydrated(true);
  }, [activeStreamId, streams]);

  useEffect(() => {
    if (!hydrated || !activeStreamId || !judgeId) return;
    void fetchJudgmentsFromServer({
      judgeId,
      streamId: activeStreamId,
      round: JUDGING_ROUND,
    }).then((rows) => {
      if (!rows.length) return;
      const local = loadJudgingStorage(activeStreamId, JUDGING_ROUND);
      const merged = mergeStorageWithServer(local, serverRowsToStorage(rows));
      setJudgedIds(new Set(merged.judgedIds));
      setSkippedIds(new Set(merged.skippedIds));
      setSkipReasons(merged.skipReasons);
      setNotes(merged.notes);
      setWinnerIds(new Set(merged.winnerIds));
      setRatings(merged.ratings);
    });
  }, [hydrated, activeStreamId, judgeId]);

  useEffect(() => {
    if (!hydrated || streamSlots.length === 0) return;
    const live = findLiveSlot(streamSlots, judgedIds);
    const firstUnjudged =
      streamSlots.find((s) => !judgedIds.has(s.projectId))?.projectId ??
      streamSlots[0]?.projectId ??
      "";
    const preferred = live?.projectId ?? firstUnjudged;
    setActiveProjectId((prev) => {
      const stillInStream = streamSlots.some((s) => s.projectId === prev);
      return stillInStream && prev ? prev : preferred;
    });
  }, [hydrated, streamSlots, activeStreamId]);

  useEffect(() => {
    if (!hydrated || !activeStreamId) return;
    saveJudgingStorage(
      activeStreamId,
      {
        judgedIds: [...judgedIds],
        skippedIds: [...skippedIds],
        skipReasons,
        notes,
        earlyMarkedIds: [...earlyMarkedIds],
        winnerIds: [...winnerIds],
        ratings,
      },
      JUDGING_ROUND
    );
  }, [
    hydrated,
    activeStreamId,
    judgedIds,
    skippedIds,
    skipReasons,
    notes,
    earlyMarkedIds,
    winnerIds,
    ratings,
  ]);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];
  const projectSlots = useMemo(
    () => (activeProject ? slotsForProject(streamSlots, activeProject.id) : []),
    [streamSlots, activeProject]
  );
  const activeSlot = useMemo(
    () => pickPrimarySlot(projectSlots, adjustedNow),
    [projectSlots, adjustedNow]
  );
  const notScheduled = projectSlots.length === 0;
  const multipleSlots = projectSlots.length > 1;

  const liveSlot = findLiveSlot(streamSlots, judgedIds);
  const liveProject = liveSlot
    ? projects.find((p) => p.id === liveSlot.projectId)
    : undefined;

  const isJudged = judgedIds.has(activeProject?.id ?? "");
  const isSkipped = skippedIds.has(activeProject?.id ?? "");
  const { judged: judgedCount, skipped: skippedCount, total: totalCount, remaining } =
    streamProgress(streamSlots, judgedIds, skippedIds);
  const streamAllDone = totalCount > 0 && remaining === 0;
  const judgedEarly = earlyMarkedIds.has(activeProject?.id ?? "");
  const activeStream = streams.find((s) => s.id === activeStreamId);
  const scheduleOffsetLabel = formatOffsetLabel(scheduleOffsetMinutes);

  const queueJudgment = useCallback(
    (
      projectId: string,
      action: JudgmentAction,
      extras?: { skipReason?: SkipReason | null; notes?: string; streamId?: string }
    ) => {
      enqueueJudgment({
        judgeId,
        streamId: extras?.streamId ?? activeStreamId,
        projectId,
        round: JUDGING_ROUND,
        action,
        notes: extras?.notes ?? notes[projectId],
        skipReason: extras?.skipReason,
      });
      refreshPending();
      void syncNow();
    },
    [judgeId, activeStreamId, notes, refreshPending, syncNow]
  );

  const showLiveRibbon =
    liveSlot &&
    liveProject &&
    activeProjectId !== liveSlot.projectId &&
    !isJudged;

  const breakState = findBreakState(streamSlots, judgedIds, adjustedNow);
  const breakNextProject = breakState
    ? projects.find((p) => p.id === breakState.nextProjectId)
    : undefined;

  const persistAndSwitchStream = useCallback(
    (nextStreamId: string) => {
      if (!activeStreamId) return;
      saveJudgingStorage(
        activeStreamId,
        {
          judgedIds: [...judgedIds],
          skippedIds: [...skippedIds],
          skipReasons,
          notes,
          earlyMarkedIds: [...earlyMarkedIds],
          winnerIds: [...winnerIds],
          ratings,
        },
        JUDGING_ROUND
      );
      setActiveStreamId(nextStreamId);
      applyStorage(nextStreamId, {
        setJudgedIds,
        setSkippedIds,
        setSkipReasons,
        setNotes,
        setEarlyMarkedIds,
        setWinnerIds,
        setRatings,
      });
      setSkipPickerProjectId(null);
      scrollToTop();
    },
    [activeStreamId, judgedIds, skippedIds, skipReasons, notes, earlyMarkedIds, winnerIds, ratings]
  );

  const unmarkJudging = useCallback((projectId: string) => {
    setJudgedIds((prev) => {
      const next = new Set(prev);
      next.delete(projectId);
      return next;
    });
    setSkippedIds((prev) => {
      const next = new Set(prev);
      next.delete(projectId);
      return next;
    });
    setSkipReasons((prev) => {
      const next = { ...prev };
      delete next[projectId];
      return next;
    });
    setEarlyMarkedIds((prev) => {
      const next = new Set(prev);
      next.delete(projectId);
      return next;
    });
  }, []);

  const finishDecision = useCallback(
    (
      projectId: string,
      feedbackMessage: string,
      syncAction: JudgmentAction,
      extras?: { skipReason?: SkipReason | null }
    ) => {
      const project = projects.find((p) => p.id === projectId);
      if (!project || judgedIds.has(projectId)) return;

      const slot = streamSlots.find((s) => s.projectId === projectId);
      const wasUpcoming = slot?.status === "upcoming";

      setJudgedIds((prev) => new Set(prev).add(projectId));
      if (syncAction === "skipped") {
        setSkippedIds((prev) => new Set(prev).add(projectId));
        if (extras?.skipReason) {
          setSkipReasons((prev) => ({ ...prev, [projectId]: extras.skipReason! }));
        }
      }
      if (wasUpcoming) {
        setEarlyMarkedIds((prev) => new Set(prev).add(projectId));
      }

      const nextId = getNextUnjudgedProjectId(
        streamSlots,
        new Set([...judgedIds, projectId]),
        projectId
      );
      const nextProject = nextId ? projects.find((p) => p.id === nextId) : undefined;

      setFeedback({
        message: feedbackMessage,
        detail: nextProject ? `Up next: ${nextProject.name}` : project.name,
        actionLabel: "Undo",
        onAction: () => {
          unmarkJudging(projectId);
          queueJudgment(projectId, "unmarked");
          setActiveProjectId(projectId);
          scrollToTop();
          setFeedback(null);
        },
      });

      queueJudgment(projectId, syncAction, { skipReason: extras?.skipReason ?? null });

      setSkipPickerProjectId(null);
      setPendingSkipReason(null);

      if (nextId) {
        setActiveProjectId(nextId);
        scrollToTop();
      }
    },
    [projects, streamSlots, judgedIds, unmarkJudging, queueJudgment]
  );

  const completeJudging = useCallback(
    (
      projectId: string,
      mode: "reviewed" | "skipped",
      reason: SkipReason | null = null
    ) => {
      const skipLabel =
        reason === "absent"
          ? "Skipped - absent"
          : reason === "not_ready"
            ? "Skipped - not ready"
            : reason === "wrong_track"
              ? "Skipped - wrong track"
              : "Skipped";

      finishDecision(
        projectId,
        mode === "skipped" ? skipLabel : "Marked reviewed",
        mode === "skipped" ? "skipped" : "reviewed",
        { skipReason: reason }
      );
    },
    [finishDecision]
  );

  const toggleWinner = useCallback(
    (projectId: string) => {
      const project = projects.find((p) => p.id === projectId);
      if (!project) return;

      const nextPicked = !winnerIds.has(projectId);
      setWinnerIds((prev) => {
        const next = new Set(prev);
        if (nextPicked) next.add(projectId);
        else next.delete(projectId);
        return next;
      });

      void syncWinnerNow({
        judgeId,
        streamId: activeStreamId,
        projectId,
        round: JUDGING_ROUND,
        winner: nextPicked,
      });
      refreshPending();

      if (nextPicked) {
        // Winner pick implies you've reviewed this project.
        if (!judgedIds.has(projectId)) {
          finishDecision(projectId, "Winner pick · marked reviewed", "reviewed");
          return;
        }
        setFeedback({
          message: "Added to your winner picks",
          detail: project.name,
        });
        return;
      }

      setFeedback({
        message: "Removed from winner picks",
        detail: project.name,
      });
    },
    [
      projects,
      winnerIds,
      judgedIds,
      judgeId,
      activeStreamId,
      refreshPending,
      finishDecision,
    ]
  );

  const rateProject = useCallback(
    (projectId: string, rating: number | null) => {
      setRatings((prev) => {
        const next = { ...prev };
        if (rating === null) delete next[projectId];
        else next[projectId] = rating;
        return next;
      });

      void syncRatingNow({
        judgeId,
        streamId: activeStreamId,
        projectId,
        round: JUDGING_ROUND,
        rating,
      });
      refreshPending();
    },
    [judgeId, activeStreamId, refreshPending]
  );

  const unmarkWithToast = useCallback(
    (projectId: string) => {
      const project = projects.find((p) => p.id === projectId);
      if (!project || !judgedIds.has(projectId)) return;

      unmarkJudging(projectId);
      queueJudgment(projectId, "unmarked");

      setFeedback({
        message: "Unmarked as judged",
        detail: project.name,
        actionLabel: "Redo",
        onAction: () => {
          completeJudging(projectId, "reviewed");
          setFeedback(null);
        },
      });
    },
    [projects, judgedIds, unmarkJudging, completeJudging, queueJudgment]
  );

  function confirmResetStream() {
    setJudgedIds(new Set());
    setSkippedIds(new Set());
    setSkipReasons({});
    setEarlyMarkedIds(new Set());
    setWinnerIds(new Set());
    setRatings({});
    clearJudgingStorage(activeStreamId, JUDGING_ROUND);
    setShowResetConfirm(false);

    const first = streamSlots[0]?.projectId;
    if (first) setActiveProjectId(first);
    setFeedback({ message: "Stream progress reset" });
    scrollToTop();
  }

  function updateNotes(value: string) {
    if (!activeProject) return;
    setNotes((prev) => ({ ...prev, [activeProject.id]: value }));

    if (notesDebounceRef.current) clearTimeout(notesDebounceRef.current);
    notesDebounceRef.current = window.setTimeout(() => {
      void syncNotesNow({
        judgeId,
        streamId: activeStreamId,
        projectId: activeProject.id,
        round: JUDGING_ROUND,
        notes: value,
      });
    }, 400);
  }

  const selectProject = useCallback((id: string) => {
    setActiveProjectId((prev) => (prev === id ? prev : id));
    setSkipPickerProjectId(null);
    setQueueOpen(false);
    scrollToTop();
  }, []);

  function startSkipFlow(projectId: string) {
    setSkipPickerProjectId(projectId);
    setPendingSkipReason(null);
  }

  const keyHandlerRef = useRef({
    skipPickerProjectId,
    activeProject,
    isJudged,
    liveSlot,
    streamSlots,
    completeJudging,
    unmarkWithToast,
    toggleWinner,
    selectProject,
    startSkipFlow,
  });

  keyHandlerRef.current = {
    skipPickerProjectId,
    activeProject,
    isJudged,
    liveSlot,
    streamSlots,
    completeJudging,
    unmarkWithToast,
    toggleWinner,
    selectProject,
    startSkipFlow,
  };

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.repeat) return;
      const ctx = keyHandlerRef.current;
      if (ctx.skipPickerProjectId) return;

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT") return;
      if (target?.isContentEditable) return;

      if (e.key === "j" && !ctx.isJudged && ctx.activeProject) {
        e.preventDefault();
        ctx.completeJudging(ctx.activeProject.id, "reviewed");
      }
      if (e.key === "s" && !ctx.isJudged && ctx.activeProject) {
        e.preventDefault();
        ctx.startSkipFlow(ctx.activeProject.id);
      }
      if (e.key === "u" && ctx.isJudged && ctx.activeProject) {
        e.preventDefault();
        ctx.unmarkWithToast(ctx.activeProject.id);
      }
      if (e.key === "w" && ctx.activeProject) {
        e.preventDefault();
        ctx.toggleWinner(ctx.activeProject.id);
      }
      if (e.key === "g" && ctx.liveSlot) {
        e.preventDefault();
        ctx.selectProject(ctx.liveSlot.projectId);
      }
      if (e.key === "ArrowRight" && ctx.activeProject) {
        const { next } = getAdjacentProjectIds(
          ctx.streamSlots,
          ctx.activeProject.id
        );
        if (next) {
          e.preventDefault();
          ctx.selectProject(next);
        }
      }
      if (e.key === "ArrowLeft" && ctx.activeProject) {
        const { prev } = getAdjacentProjectIds(
          ctx.streamSlots,
          ctx.activeProject.id
        );
        if (prev) {
          e.preventDefault();
          ctx.selectProject(prev);
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (!hydrated) {
    return <LoadingShell />;
  }

  const headerProps = {
    streams,
    activeStreamId,
    streamLocked,
    progressByStream,
    onSelectStream: persistAndSwitchStream,
  };

  if (!activeProject || streamSlots.length === 0) {
    return (
      <div className="flex min-h-dvh flex-col">
        <DeskHeader {...headerProps} doneCount={0} totalCount={0} />
        <div className="mx-auto flex max-w-lg flex-1 flex-col justify-center px-6 py-24 text-center">
          <h1 className="text-3xl font-black text-[var(--brand-secondary)]">Nothing scheduled</h1>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            {streamLocked
              ? "No projects are assigned to this stream yet."
              : streams.length > 1
                ? "Pick another stream in the header, or wait until projects are assigned to this block."
                : "Your judging block will show up here once projects are assigned."}
          </p>
        </div>
      </div>
    );
  }

  const orderedProjectIds: string[] = [];
  for (const slot of streamSlots) {
    if (!orderedProjectIds.includes(slot.projectId)) orderedProjectIds.push(slot.projectId);
  }
  const position = orderedProjectIds.indexOf(activeProject.id) + 1;
  const { prev: prevId, next: nextId } = getAdjacentProjectIds(streamSlots, activeProject.id);
  const skipping = skipPickerProjectId === activeProject.id;

  const queue = (
    <ProjectQueue
      slots={streamSlots}
      projects={projects}
      activeProjectId={activeProject.id}
      judgedIds={judgedIds}
      skippedIds={skippedIds}
      winnerIds={winnerIds}
      onSelect={selectProject}
      scheduleApproximate={scheduleApproximate}
      className="min-h-0 flex-1"
    />
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <DeskHeader
        {...headerProps}
        doneCount={judgedCount + skippedCount}
        totalCount={totalCount}
        syncStatus={syncStatus}
        pendingCount={pendingCount}
        pendingSummary={pendingSummary}
        scheduleOffsetLabel={scheduleOffsetLabel}
        onOpenQueue={() => setQueueOpen(true)}
      />

      <div className="mx-auto grid w-full max-w-[1400px] flex-1 gap-6 px-4 pb-36 pt-5 sm:px-6 sm:pb-28 lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* Desktop: project list. Mobile: same list in a sheet (header button). */}
        <aside
          aria-label="Projects in this stream"
          className="sticky top-[5.25rem] hidden h-[calc(100dvh-5.25rem-6.5rem)] flex-col gap-3 lg:flex"
        >
          {queue}
          <DelayControl offsetMinutes={scheduleOffsetMinutes} onApplied={handleOffsetChange} />
        </aside>

        <main className="flex min-w-0 flex-col gap-4">
          {showLiveRibbon && liveSlot && liveProject ? (
            <DeskNotice
              tone="live"
              icon={<Radio className="size-4 text-[var(--text-danger)]" aria-hidden />}
              title={`${liveProject.name} is pitching now`}
              actions={
                <NoticeButton onClick={() => selectProject(liveSlot.projectId)}>Go to live</NoticeButton>
              }
            >
              You&apos;re looking at a different project.
            </DeskNotice>
          ) : breakState && breakNextProject ? (
            <DeskNotice
              tone="info"
              icon={<Coffee className="size-4 text-[var(--text-primary)]" aria-hidden />}
              title={`Break · next pitch in ${breakState.minutesUntil} min`}
              actions={
                activeProject.id !== breakState.nextProjectId ? (
                  <NoticeButton variant="secondary" onClick={() => selectProject(breakState.nextProjectId)}>
                    Open next
                  </NoticeButton>
                ) : undefined
              }
            >
              Up next: {breakNextProject.name}
            </DeskNotice>
          ) : null}

          {streamAllDone && activeStream ? (
            showResetConfirm ? (
              <DeskNotice
                tone="warning"
                title={`Reset all progress for ${activeStream.name}?`}
                actions={
                  <>
                    <NoticeButton variant="secondary" onClick={() => setShowResetConfirm(false)}>
                      Cancel
                    </NoticeButton>
                    <NoticeButton onClick={confirmResetStream}>Reset</NoticeButton>
                  </>
                }
              >
                Clears {judgedIds.size} marks on this device. Notes are kept.
              </DeskNotice>
            ) : (
              <DeskNotice
                tone="success"
                icon={<PartyPopper className="size-4 text-emerald-600" aria-hidden />}
                title="Stream complete. Thank you!"
                actions={
                  <NoticeButton variant="secondary" onClick={() => setShowResetConfirm(true)}>
                    Reset stream
                  </NoticeButton>
                }
              >
                {judgedCount} reviewed, {skippedCount} skipped of {totalCount}.
              </DeskNotice>
            )
          ) : null}

          <ProjectPanel
            project={activeProject}
            slotStartTime={activeSlot?.startTime}
            slotEndTime={activeSlot?.endTime}
            slotRoom={activeSlot?.room}
            isJudged={isJudged}
            isSkipped={isSkipped}
            skipReason={skipReasons[activeProject.id]}
            notScheduled={notScheduled}
            multipleSlots={multipleSlots}
            nowMs={adjustedNow}
            position={position}
            total={orderedProjectIds.length}
            onPrev={prevId ? () => selectProject(prevId) : undefined}
            onNext={nextId ? () => selectProject(nextId) : undefined}
          />

          <JudgeNotesPanel
            project={activeProject}
            notes={notes[activeProject.id] ?? ""}
            onChange={updateNotes}
            syncStatus={syncStatus}
            pendingNotesCount={pendingSummary.notesOnly}
            rating={ratings[activeProject.id] ?? null}
            onRate={(value) => rateProject(activeProject.id, value)}
          />

          <DelayControl
            className="lg:hidden"
            offsetMinutes={scheduleOffsetMinutes}
            onApplied={handleOffsetChange}
          />
          {judgedEarly && !isSkipped ? (
            <p className="text-center text-xs text-[var(--text-secondary)]">
              Marked before its slot started.
            </p>
          ) : null}
        </main>
      </div>

      <Sheet open={queueOpen} onOpenChange={setQueueOpen}>
        <SheetContent side="left" className="flex w-[min(22rem,90vw)] flex-col gap-0 bg-[var(--bg-light)] p-4 pt-5">
          <SheetHeader className="p-0 pb-3">
            <SheetTitle className="flex items-center gap-2 text-lg font-bold text-[var(--brand-secondary)]">
              <ListChecks className="size-5" aria-hidden />
              Projects
            </SheetTitle>
            <SheetDescription className="text-[var(--text-secondary)]">
              {judgedCount + skippedCount} of {totalCount} done in {activeStream?.shortName ?? activeStream?.name}
            </SheetDescription>
          </SheetHeader>
          {queue}
        </SheetContent>
      </Sheet>

      {feedback ? (
        <ActionFeedback
          message={feedback.message}
          detail={feedback.detail}
          actionLabel={feedback.actionLabel}
          onAction={feedback.onAction}
          onDismiss={() => setFeedback(null)}
        />
      ) : null}

      <DecisionBar
        projectName={activeProject.name}
        isJudged={isJudged}
        isSkipped={isSkipped}
        isWinner={winnerIds.has(activeProject.id)}
        onReviewed={() => completeJudging(activeProject.id, "reviewed")}
        onStartSkip={() => startSkipFlow(activeProject.id)}
        onUnmark={() => unmarkWithToast(activeProject.id)}
        onToggleWinner={() => toggleWinner(activeProject.id)}
        skipping={skipping}
        skipReason={pendingSkipReason}
        onSkipReason={setPendingSkipReason}
        onConfirmSkip={() => completeJudging(activeProject.id, "skipped", pendingSkipReason)}
        onCancelSkip={() => {
          setSkipPickerProjectId(null);
          setPendingSkipReason(null);
        }}
      />
    </div>
  );
}
