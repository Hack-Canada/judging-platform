import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const rows = vi.hoisted(() => ({ current: [] as unknown[] }));

vi.mock("@/lib/db", () => ({
  getSql: () => async () => rows.current,
}));

vi.mock("@/lib/server-cache", () => ({
  CACHE_KEYS: { projectRows: "projectRows" },
  cached: (_key: string, _ttl: number, load: () => Promise<unknown>) => load(),
}));

import { getJudgingDataset, JudgingLoadError, pickInitialStream } from "../get-data";

const originalUrl = process.env.DATABASE_URL;

beforeEach(() => {
  process.env.DATABASE_URL = "postgres://test";
  rows.current = [];
});

afterEach(() => {
  process.env.DATABASE_URL = originalUrl;
});

describe("getJudgingDataset", () => {
  it("returns an empty dataset when there are no projects", async () => {
    const data = await getJudgingDataset();
    expect(data).toEqual({ projects: [], streams: [], slots: [], scheduleApproximate: false });
    expect(pickInitialStream(data.streams, data.slots)).toBe("general");
  });

  it("still errors when a ?projects= allow list matches nothing", async () => {
    rows.current = [
      {
        id: "a",
        project_name: "Alpha",
        tracks: ["AI"],
        members: [],
        submitter_name: null,
        devpost_link: null,
        git_repo: null,
        live_post_demo: null,
        youtube_demo: null,
        room: null,
      },
    ];
    await expect(getJudgingDataset({ projectAllowList: ["missing"] })).rejects.toBeInstanceOf(
      JudgingLoadError
    );
  });

  it("still errors when DATABASE_URL is missing", async () => {
    delete process.env.DATABASE_URL;
    await expect(getJudgingDataset()).rejects.toBeInstanceOf(JudgingLoadError);
  });
});
