import { describe, expect, it } from "vitest";
import {
  buildSponsorJudgingHref,
  checkAdminPick,
  effectiveConfig,
  normalizeOverrides,
  checkLock,
  checkPick,
  picksFinal,
  sponsorStatus,
  getSelectionWindow,
  normalizeSelectionConfig,
  projectInTrack,
  type SelectionWindow,
} from "../selection";

const OPEN: SelectionWindow = {
  phase: "open",
  opensAt: "2026-07-05T14:00:00.000Z",
  closesAt: "2026-07-05T15:00:00.000Z",
};

describe("normalizeSelectionConfig", () => {
  it("falls back to defaults for junk", () => {
    expect(normalizeSelectionConfig(null)).toEqual({
      opensAt: null,
      durationMinutes: 60,
      maxPicks: 10,
    });
    expect(
      normalizeSelectionConfig({ opensAt: "not a date", durationMinutes: -5, maxPicks: "x" })
    ).toEqual({ opensAt: null, durationMinutes: 1, maxPicks: 10 });
  });

  it("keeps valid values", () => {
    expect(
      normalizeSelectionConfig({
        opensAt: "2026-07-05T14:00:00.000Z",
        durationMinutes: 45,
        maxPicks: 6,
      })
    ).toEqual({ opensAt: "2026-07-05T14:00:00.000Z", durationMinutes: 45, maxPicks: 6 });
  });
});

describe("getSelectionWindow", () => {
  const config = { opensAt: "2026-07-05T14:00:00.000Z", durationMinutes: 60, maxPicks: 5 };

  it("is not open until an organizer opens it", () => {
    expect(getSelectionWindow({ ...config, opensAt: null }, new Date()).phase).toBe("not_open");
  });

  it("is open for exactly the duration", () => {
    expect(getSelectionWindow(config, new Date("2026-07-05T13:59:59Z")).phase).toBe("not_open");
    expect(getSelectionWindow(config, new Date("2026-07-05T14:00:00Z")).phase).toBe("open");
    expect(getSelectionWindow(config, new Date("2026-07-05T14:59:59Z")).phase).toBe("open");
    const closed = getSelectionWindow(config, new Date("2026-07-05T15:00:00Z"));
    expect(closed.phase).toBe("closed");
    expect(closed.closesAt).toBe("2026-07-05T15:00:00.000Z");
  });
});

describe("projectInTrack", () => {
  it("matches tracks by slug, ignoring case and punctuation", () => {
    expect(projectInTrack(["General", "Google - Build with AI Track"], "google build with ai track")).toBe(true);
    expect(projectInTrack(["Cloudinary Challenge"], "Google - Build with AI Track")).toBe(false);
  });

  it("treats projects without tracks as General", () => {
    expect(projectInTrack([], "General")).toBe(true);
  });
});

describe("checkPick", () => {
  const base = {
    window: OPEN,
    maxPicks: 2,
    locked: false,
    sponsorTrack: "Cloudinary Challenge",
    projectTracks: ["General", "Cloudinary Challenge"],
    currentPickIds: [] as string[],
    projectId: "p1",
    picked: true,
  };

  it("allows a pick in the sponsor's track while open", () => {
    expect(checkPick(base)).toEqual({ ok: true });
  });

  it("rejects picks outside the window", () => {
    expect(checkPick({ ...base, window: { ...OPEN, phase: "not_open" } }).ok).toBe(false);
    expect(checkPick({ ...base, window: { ...OPEN, phase: "closed" } }).ok).toBe(false);
    // Removing is also locked once closed.
    expect(checkPick({ ...base, picked: false, window: { ...OPEN, phase: "closed" } }).ok).toBe(
      false
    );
  });

  it("rejects projects from another track or that don't exist", () => {
    expect(checkPick({ ...base, projectTracks: ["Reactiv - ClipKit Lab"] })).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(checkPick({ ...base, projectTracks: null })).toMatchObject({ ok: false, status: 404 });
  });

  it("enforces the pick limit but lets re-picks and removals through", () => {
    const full = { ...base, currentPickIds: ["a", "b"] };
    expect(checkPick(full)).toMatchObject({ ok: false, status: 409 });
    expect(checkPick({ ...full, projectId: "a" })).toEqual({ ok: true });
    expect(checkPick({ ...full, projectId: "a", picked: false })).toEqual({ ok: true });
  });

  it("rejects any change once the sponsor has locked in", () => {
    expect(checkPick({ ...base, locked: true })).toMatchObject({ ok: false, status: 409 });
    expect(checkPick({ ...base, locked: true, picked: false })).toMatchObject({ ok: false });
  });

  it("requires the sponsor to have a track", () => {
    expect(checkPick({ ...base, sponsorTrack: null }).ok).toBe(false);
  });
});

describe("buildSponsorJudgingHref", () => {
  it("locks the desk to the track and picked projects", () => {
    const href = buildSponsorJudgingHref({
      companyName: "Northwind Labs",
      track: "Google - Build with AI Track",
      projectIds: ["a", "b"],
    });
    const url = new URL(href, "http://x");
    expect(url.pathname).toBe("/judging");
    expect(url.searchParams.get("code")).toBe("sponsor-northwind-labs");
    expect(url.searchParams.get("stream")).toBe("google-build-with-ai-track");
    expect(url.searchParams.get("projects")).toBe("a,b");
  });
});

describe("checkLock / picksFinal", () => {
  it("only locks while open with at least one pick", () => {
    expect(checkLock({ window: OPEN, locked: false, pickCount: 1 })).toEqual({ ok: true });
    expect(checkLock({ window: OPEN, locked: false, pickCount: 0 }).ok).toBe(false);
    expect(checkLock({ window: { ...OPEN, phase: "not_open" }, locked: false, pickCount: 3 }).ok).toBe(false);
    expect(checkLock({ window: { ...OPEN, phase: "closed" }, locked: false, pickCount: 3 }).ok).toBe(false);
    // Locking twice is a no-op, not an error.
    expect(checkLock({ window: { ...OPEN, phase: "closed" }, locked: true, pickCount: 3 })).toEqual({ ok: true });
  });

  it("treats picks as final when locked or when the window closes", () => {
    expect(picksFinal(OPEN, false)).toBe(false);
    expect(picksFinal(OPEN, true)).toBe(true);
    expect(picksFinal({ ...OPEN, phase: "closed" }, false)).toBe(true);
  });
});

describe("sponsorStatus", () => {
  it("summarises where each sponsor is", () => {
    const w = (phase: SelectionWindow["phase"]) => ({ ...OPEN, phase });
    expect(sponsorStatus({ track: null, window: w("open"), locked: false })).toBe("no_track");
    expect(sponsorStatus({ track: "X", window: w("not_open"), locked: false })).toBe("waiting");
    expect(sponsorStatus({ track: "X", window: w("open"), locked: false })).toBe("picking");
    expect(sponsorStatus({ track: "X", window: w("open"), locked: true })).toBe("locked");
    expect(sponsorStatus({ track: "X", window: w("closed"), locked: false })).toBe("closed");
  });
});

describe("effectiveConfig", () => {
  const config = { opensAt: "2026-07-05T14:00:00.000Z", durationMinutes: 60, maxPicks: 10 };

  it("uses the global settings when there are no overrides", () => {
    expect(effectiveConfig(config, { maxPicks: null, extraMinutes: 0 })).toEqual(config);
  });

  it("applies a sponsor's own limit and extra time", () => {
    const eff = effectiveConfig(config, { maxPicks: 4, extraMinutes: 15 });
    expect(eff).toMatchObject({ maxPicks: 4, durationMinutes: 75 });
    // Extra time moves only this sponsor's deadline.
    expect(getSelectionWindow(eff, new Date("2026-07-05T15:10:00Z")).phase).toBe("open");
    expect(getSelectionWindow(config, new Date("2026-07-05T15:10:00Z")).phase).toBe("closed");
  });
});

describe("normalizeOverrides", () => {
  it("accepts valid values and null to clear the limit", () => {
    expect(normalizeOverrides({ maxPicks: 3, extraMinutes: 10 })).toEqual({
      ok: true,
      value: { maxPicks: 3, extraMinutes: 10 },
    });
    expect(normalizeOverrides({ maxPicks: null })).toEqual({ ok: true, value: { maxPicks: null } });
  });

  it("rejects bad numbers", () => {
    expect(normalizeOverrides({ maxPicks: 0 }).ok).toBe(false);
    expect(normalizeOverrides({ maxPicks: 2.5 }).ok).toBe(false);
    expect(normalizeOverrides({ extraMinutes: -5 }).ok).toBe(false);
    expect(normalizeOverrides({ extraMinutes: "10" }).ok).toBe(false);
  });
});

describe("checkAdminPick", () => {
  const base = {
    maxPicks: 2,
    sponsorTrack: "Cloudinary Challenge",
    projectTracks: ["Cloudinary Challenge"],
    currentPickIds: [] as string[],
    projectId: "p1",
    picked: true,
  };

  it("ignores the window and lock but keeps track and limit rules", () => {
    expect(checkAdminPick(base)).toEqual({ ok: true });
    expect(checkAdminPick({ ...base, projectTracks: ["Other"] })).toMatchObject({ ok: false, status: 400 });
    expect(checkAdminPick({ ...base, currentPickIds: ["a", "b"] })).toMatchObject({ ok: false, status: 409 });
    expect(checkAdminPick({ ...base, currentPickIds: ["a", "b"], picked: false })).toEqual({ ok: true });
    expect(checkAdminPick({ ...base, sponsorTrack: null }).ok).toBe(false);
  });
});
