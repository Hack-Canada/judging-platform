import { describe, expect, it } from "vitest";

import { GENERAL_TRACK, isGeneralTrack, withGeneralTrack } from "../general-track";
import { projectInTrack } from "../sponsor/selection";

describe("withGeneralTrack", () => {
  it("adds General after the team's picks, keeping their first track first", () => {
    expect(withGeneralTrack(["Track #3", "Track #1"])).toEqual(["Track #3", "Track #1", GENERAL_TRACK]);
  });

  it("gives a project with no tracks just General", () => {
    expect(withGeneralTrack([])).toEqual([GENERAL_TRACK]);
    expect(withGeneralTrack(null)).toEqual([GENERAL_TRACK]);
    expect(withGeneralTrack(undefined)).toEqual([GENERAL_TRACK]);
  });

  it("doesn't duplicate General in any spelling, and moves it to the end", () => {
    expect(withGeneralTrack(["general", "AI", " GENERAL "])).toEqual(["AI", GENERAL_TRACK]);
  });

  it("drops blanks and case-insensitive duplicates", () => {
    expect(withGeneralTrack(["AI", "", "  ", "ai"])).toEqual(["AI", GENERAL_TRACK]);
  });

  it("is idempotent", () => {
    const once = withGeneralTrack(["Web", "AI"]);
    expect(withGeneralTrack(once)).toEqual(once);
  });
});

describe("isGeneralTrack", () => {
  it("matches any spelling of General", () => {
    expect(isGeneralTrack("General")).toBe(true);
    expect(isGeneralTrack("  general ")).toBe(true);
    expect(isGeneralTrack("General AI")).toBe(false);
  });
});

describe("sponsor eligibility", () => {
  it("puts every project in General, not only ones without tracks", () => {
    expect(projectInTrack(["Track #4"], "General")).toBe(true);
    expect(projectInTrack([], "General")).toBe(true);
    expect(projectInTrack(["Track #4"], "Track #5")).toBe(false);
  });
});
