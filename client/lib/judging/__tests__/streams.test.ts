import { describe, expect, it } from "vitest";
import { buildStreamsFromProjects, filterProjectsByAllowList } from "../streams";
import type { JudgingProject } from "../types";

const sample: JudgingProject[] = [
  {
    id: "a",
    name: "Alpha",
    team: "T1",
    tracks: ["AI", "Health"],
    members: [],
    description: null,
    room: null,
    links: [],
  },
  {
    id: "b",
    name: "Beta",
    team: "T2",
    tracks: ["Web"],
    members: [],
    description: null,
    room: null,
    links: [],
  },
];

describe("buildStreamsFromProjects", () => {
  it("collects all distinct tracks, plus General", () => {
    const streams = buildStreamsFromProjects(sample);
    expect(streams.map((s) => s.name).sort()).toEqual(["AI", "General", "Health", "Web"]);
  });

  it("doesn't duplicate General when a project already lists it", () => {
    const streams = buildStreamsFromProjects([{ ...sample[0], tracks: ["general", "AI"] }]);
    expect(streams.map((s) => s.id).sort()).toEqual(["ai", "general"]);
  });
});

describe("filterProjectsByAllowList", () => {
  it("returns all when allow list empty", () => {
    expect(filterProjectsByAllowList(sample)).toHaveLength(2);
  });

  it("filters to allowed ids", () => {
    expect(filterProjectsByAllowList(sample, ["b"]).map((p) => p.id)).toEqual(["b"]);
  });
});
