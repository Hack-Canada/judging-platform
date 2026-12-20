import { describe, expect, it } from "vitest";
import { MAX_TRACK_LENGTH, normalizeTrackList, pickAllowedTracks } from "../tracks";

describe("normalizeTrackList", () => {
  it("trims, collapses spaces, and dedupes case-insensitively in order", () => {
    expect(normalizeTrackList(["  Best AI  ", "best ai", "Cloudinary   Challenge", "", 3])).toEqual([
      "Best AI",
      "Cloudinary Challenge",
    ]);
  });

  it("reads the stored { tracks } shape and ignores junk", () => {
    expect(normalizeTrackList({ tracks: ["Web"] })).toEqual(["Web"]);
    expect(normalizeTrackList(undefined)).toEqual([]);
    expect(normalizeTrackList("Web")).toEqual([]);
  });

  it("drops names that are too long", () => {
    expect(normalizeTrackList(["x".repeat(MAX_TRACK_LENGTH + 1), "ok"])).toEqual(["ok"]);
  });
});

describe("pickAllowedTracks", () => {
  const allowed = ["Best AI", "Cloudinary Challenge"];

  it("keeps known tracks in the organizer's spelling, once each", () => {
    expect(pickAllowedTracks(["best ai", "Cloudinary Challenge", "BEST AI"], allowed)).toEqual([
      "Best AI",
      "Cloudinary Challenge",
    ]);
  });

  it("drops unknown names and non-strings", () => {
    expect(pickAllowedTracks(["Made Up", 4, null], allowed)).toEqual([]);
  });
});
