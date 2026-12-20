import { getSql } from "@/lib/db";
import { CACHE_KEYS, cached } from "@/lib/server-cache";
import {
  generateBoundedSyntheticSlots,
  readSlotGenerationConfig,
} from "./slot-generation";
import { buildProjectLinks } from "./format";
import { buildStreamsFromProjects, filterProjectsByAllowList } from "./streams";
import type { JudgingProject, JudgingSlot, JudgingStream } from "./types";

type ProjectRow = {
  id: string;
  project_name: string;
  tracks: string[] | null;
  members: string[] | null;
  submitter_name: string | null;
  devpost_link: string | null;
  git_repo: string | null;
  live_post_demo: string | null;
  youtube_demo: string | null;
  room: string | null;
};

function mapProject(row: ProjectRow): JudgingProject {
  return {
    id: row.id,
    name: row.project_name,
    team: row.submitter_name ?? "Independent team",
    tracks: row.tracks ?? [],
    members: row.members ?? [],
    description: null,
    room: row.room?.trim() || null,
    links: buildProjectLinks({
      devpost: row.devpost_link,
      github: row.git_repo,
      demo: row.live_post_demo,
      video: row.youtube_demo,
    }),
  };
}

export class JudgingLoadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "JudgingLoadError";
  }
}

export type JudgingDataset = {
  projects: JudgingProject[];
  streams: JudgingStream[];
  slots: JudgingSlot[];
  /** Synthetic times compressed to fit judging window; order > clock. */
  scheduleApproximate: boolean;
};

/**
 * Every project as the judge desk sees it (links + room), ordered by name.
 * Cached 10s per instance (judge desks and sponsor pages all read the same
 * list); admin edits to submissions clear it.
 */
export function loadProjectRows(): Promise<JudgingProject[]> {
  return cached(CACHE_KEYS.projectRows, 10_000, readProjectRows);
}

async function readProjectRows(): Promise<JudgingProject[]> {
  try {
    const sql = getSql();
    // Link and room columns aren't guaranteed to exist (links come from the
    // Devpost import; room from db/projects.sql); reading them via to_jsonb
    // yields NULL instead of failing when absent.
    const rows = (await sql`
      SELECT
        id,
        project_name,
        tracks,
        members,
        submitter_name,
        to_jsonb(p) ->> 'devpost_link' AS devpost_link,
        to_jsonb(p) ->> 'git_repo' AS git_repo,
        to_jsonb(p) ->> 'live_post_demo' AS live_post_demo,
        to_jsonb(p) ->> 'youtube_demo' AS youtube_demo,
        to_jsonb(p) ->> 'room' AS room
      FROM projects p
      ORDER BY project_name
    `) as ProjectRow[];
    return rows.map(mapProject);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new JudgingLoadError(`Could not load projects from the database: ${detail}`);
  }
}

export async function getJudgingDataset(options?: {
  projectAllowList?: string[];
}): Promise<JudgingDataset> {
  const allowList = options?.projectAllowList;

  if (!process.env.DATABASE_URL) {
    throw new JudgingLoadError(
      "DATABASE_URL is not set. Add your Neon connection string to client/.env.local."
    );
  }

  const rows = await loadProjectRows();

  // No submissions yet: hand the portal an empty dataset so it renders its
  // "Nothing scheduled" state instead of an error screen.
  if (!rows.length) {
    return { projects: [], streams: [], slots: [], scheduleApproximate: false };
  }

  const projects = filterProjectsByAllowList(rows, allowList);

  if (!projects.length) {
    throw new JudgingLoadError(
      "No projects match the assignment filter. Check the ?projects= link."
    );
  }

  const { slots, scheduleApproximate } = generateBoundedSyntheticSlots(
    projects,
    readSlotGenerationConfig()
  );

  return {
    projects,
    streams: buildStreamsFromProjects(projects),
    slots,
    scheduleApproximate,
  };
}

export function pickInitialStream(
  streams: JudgingStream[],
  slots: JudgingSlot[],
  preferredStreamId?: string
): string {
  if (preferredStreamId && streams.some((s) => s.id === preferredStreamId)) {
    return preferredStreamId;
  }
  const general = streams.find((s) => s.id === "general");
  if (general) return general.id;
  return streams[0]?.id ?? slots[0]?.streamId ?? "general";
}

export function parseProjectAllowList(raw?: string): string[] | undefined {
  if (!raw?.trim()) return undefined;
  const ids = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return ids.length ? ids : undefined;
}
