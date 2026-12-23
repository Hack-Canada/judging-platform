import { describe, expect, it } from "vitest";

import {
  buildGeneralRotation,
  clampPasses,
  defaultScheduleStart,
  generalRoundLabel,
  parseGeneralRound,
  summarizeRotation,
} from "../general-rotation";

const ROOMS = Array.from({ length: 8 }, (_, i) => `Room ${101 + i}`);
const START = new Date("2026-07-06T14:00:00.000Z");
const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

describe("clampPasses", () => {
  it("keeps 1..rooms and rounds", () => {
    expect(clampPasses(3, 8)).toBe(3);
    expect(clampPasses(2.6, 8)).toBe(3);
    expect(clampPasses("4", 8)).toBe(4);
  });

  it("caps at the room count so no team repeats a room", () => {
    expect(clampPasses(20, 8)).toBe(8);
  });

  it("falls back to 1 for junk or < 1", () => {
    expect(clampPasses(0, 8)).toBe(1);
    expect(clampPasses(-3, 8)).toBe(1);
    expect(clampPasses("abc", 8)).toBe(1);
    expect(clampPasses(undefined, 8)).toBe(1);
  });
});

describe("round labels", () => {
  it("round-trips", () => {
    expect(parseGeneralRound(generalRoundLabel(3))).toBe(3);
    expect(parseGeneralRound("Track #1")).toBeNull();
    expect(parseGeneralRound(null)).toBeNull();
  });
});

describe("buildGeneralRotation", () => {
  for (const [teams, passes] of [[60, 1], [60, 3], [61, 3], [5, 2], [64, 8]] as const) {
    describe(`${teams} teams × ${passes}`, () => {
      const slots = buildGeneralRotation(ids(teams), ROOMS, passes, START, 5);

      it("gives every team exactly N General pitches", () => {
        expect(slots).toHaveLength(teams * passes);
        const perTeam = new Map<string, number>();
        for (const s of slots) perTeam.set(s.projectId, (perTeam.get(s.projectId) ?? 0) + 1);
        expect(perTeam.size).toBe(teams);
        expect([...perTeam.values()].every((n) => n === passes)).toBe(true);
      });

      it("never sends a team to the same room twice", () => {
        const byTeam = new Map<string, string[]>();
        for (const s of slots) byTeam.set(s.projectId, [...(byTeam.get(s.projectId) ?? []), s.room]);
        for (const rooms of byTeam.values()) expect(new Set(rooms).size).toBe(rooms.length);
      });

      it("never double-books a room", () => {
        const keys = slots.map((s) => `${s.room}@${s.scheduledAt}`);
        expect(new Set(keys).size).toBe(keys.length);
      });

      it("never puts a team in two places at once", () => {
        const keys = slots.map((s) => `${s.projectId}@${s.scheduledAt}`);
        expect(new Set(keys).size).toBe(keys.length);
      });

      it("runs rounds in order, back to back", () => {
        const lastOfRound = (k: number) =>
          Math.max(...slots.filter((s) => s.round === k).map((s) => Date.parse(s.scheduledAt)));
        const firstOfRound = (k: number) =>
          Math.min(...slots.filter((s) => s.round === k).map((s) => Date.parse(s.scheduledAt)));
        for (let k = 2; k <= passes; k++) expect(firstOfRound(k)).toBeGreaterThan(lastOfRound(k - 1));
      });
    });
  }

  it("starts at the given time with the given slot length", () => {
    const [first, second] = buildGeneralRotation(ids(16), ROOMS, 1, START, 5).filter((s) => s.room === "Room 101");
    expect(first.scheduledAt).toBe(START.toISOString());
    expect(Date.parse(second.scheduledAt) - Date.parse(first.scheduledAt)).toBe(5 * 60_000);
  });

  it("returns nothing without teams or rooms", () => {
    expect(buildGeneralRotation([], ROOMS, 2, START, 5)).toEqual([]);
    expect(buildGeneralRotation(ids(3), [], 2, START, 5)).toEqual([]);
  });
});

describe("summarizeRotation", () => {
  it("adds up pitches and time", () => {
    expect(summarizeRotation(60, 8, 3, 5)).toEqual({
      teams: 60,
      rooms: 8,
      passes: 3,
      pitches: 180,
      perRoomPerRound: 8,
      roundMinutes: 40,
      totalMinutes: 120,
    });
  });
});

describe("defaultScheduleStart", () => {
  it("uses 10:00 local on the earliest submission day", () => {
    const start = defaultScheduleStart(["2026-07-06T18:00:00", null, "2026-07-05T23:00:00"]);
    expect(start.getDate()).toBe(5);
    expect([start.getHours(), start.getMinutes()]).toEqual([10, 0]);
  });

  it("falls back to today", () => {
    const now = new Date("2026-07-06T15:30:00");
    const start = defaultScheduleStart([null], now);
    expect(start.getDate()).toBe(now.getDate());
    expect(start.getHours()).toBe(10);
  });
});
