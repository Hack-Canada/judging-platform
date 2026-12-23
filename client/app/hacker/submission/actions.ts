"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";

import { getSql } from "@/lib/db";
import { withGeneralTrack } from "@/lib/general-track";
import { getGeneralPassesSafe } from "@/lib/judging/general-config";
import { DEFAULT_ROOMS, scheduleTeams } from "@/lib/schedule";
import { getHackerPortalSettingsSafe } from "@/lib/portal-settings";
import { CACHE_KEYS, invalidate } from "@/lib/server-cache";
import { normalizeUrl } from "@/lib/submission/urls";
import { getOrganizerTracksSafe, pickAllowedTracks } from "@/lib/tracks";

// The submission tables used to be created/altered on every submit. ALTER TABLE
// takes an exclusive lock on `projects`, so during a submission rush every
// reader (judges, schedule, admin) queued behind it. The schema now lives in
// db/projects.sql (applied once); this guard only checks that the columns the
// insert needs exist, once per server instance.
const SUBMISSION_COLUMNS = [
  "projects.elevator_pitch",
  "projects.full_description",
  "projects.built_with",
  "projects.git_repo",
  "projects.live_post_demo",
  "projects.youtube_demo",
  "projects.challenges_faced",
  "projects.lessons_learned",
  "projects.next_steps",
  "project_emergency_contacts.contact_name",
];

let schemaChecked: Promise<void> | null = null;

function ensureSubmissionSchema(): Promise<void> {
  schemaChecked ??= (async () => {
    const sql = getSql();
    const rows = await sql`
      SELECT table_name || '.' || column_name AS col
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name IN ('projects', 'project_emergency_contacts')
    `;
    const have = new Set(rows.map((r) => String(r.col)));
    const missing = SUBMISSION_COLUMNS.filter((c) => !have.has(c));
    if (missing.length) {
      throw new Error(
        `Submissions are not set up yet (missing ${missing.join(", ")}). Apply client/db/projects.sql.`
      );
    }
  })().catch((error) => {
    schemaChecked = null; // retry on the next submission
    throw error;
  });
  return schemaChecked;
}

function optionalText(formData: FormData, key: string) {
  const value = formData.get(key);
  if (typeof value !== "string") return null;

  const trimmed = value.trim();
  return trimmed || null;
}

/** Accepts links with or without https:// and stores them with it. */
function optionalUrl(formData: FormData, key: string, label: string) {
  const value = optionalText(formData, key);
  if (!value) return null;
  const url = normalizeUrl(value);
  if (!url) {
    throw new Error(`${label} doesn't look like a link. Try something like github.com/team/project.`);
  }
  return url;
}

function requiredText(formData: FormData, key: string, label: string) {
  const value = optionalText(formData, key);
  if (!value) {
    throw new Error(`${label} is required.`);
  }

  return value;
}

export async function submitProject(formData: FormData) {
  const { submissionsOpen } = await getHackerPortalSettingsSafe();
  if (!submissionsOpen) {
    throw new Error("Submissions are closed right now.");
  }

  const projectName = requiredText(formData, "projectName", "Project title");
  const fullDescription = requiredText(
    formData,
    "description",
    "Project information",
  );
  const elevatorPitch = optionalText(formData, "tagline");
  const teamMembers = requiredText(formData, "teamMembers", "Team members");
  const builtWith = requiredText(formData, "builtWith", "Tech stack");
  requiredText(formData, "githubLink", "GitHub URL");
  const gitRepo = optionalUrl(formData, "githubLink", "GitHub URL");
  const youtubeDemo = optionalUrl(formData, "youtubeLink", "YouTube demo");
  const livePostDemo = optionalUrl(formData, "demoLink", "Live demo");
  // Only tracks the organizers listed; anything else is dropped. Every
  // project is also entered in General.
  const tracks = withGeneralTrack(
    pickAllowedTracks(formData.getAll("tracks"), await getOrganizerTracksSafe()),
  );
  const emergencyContactName = requiredText(
    formData,
    "emergencyContactName",
    "Emergency contact name",
  );
  const emergencyContactPhone = requiredText(
    formData,
    "emergencyContactPhone",
    "Emergency contact phone number",
  );
  const emergencyContactRelationship = requiredText(
    formData,
    "emergencyContactRelationship",
    "Emergency contact relationship",
  );
  const challengesFaced = optionalText(formData, "challengesFaced");
  const lessonsLearned = optionalText(formData, "lessonsLearned");
  const nextSteps = optionalText(formData, "nextSteps");

  const sql = getSql();

  await ensureSubmissionSchema();

  const rows = await sql`
    WITH inserted_project AS (
      INSERT INTO projects (
        project_name,
        tracks,
        members,
        submitted_at,
        elevator_pitch,
        full_description,
        built_with,
        git_repo,
        live_post_demo,
        youtube_demo,
        challenges_faced,
        lessons_learned,
        next_steps
      )
      VALUES (
        ${projectName},
        ${tracks}::text[],
        ARRAY(
          SELECT trim(member)
          FROM regexp_split_to_table(${teamMembers}, E'[\\n,;]+') AS member
          WHERE trim(member) <> ''
        ),
        now(),
        ${elevatorPitch},
        ${fullDescription},
        ${builtWith},
        ${gitRepo},
        ${livePostDemo},
        ${youtubeDemo},
        ${challengesFaced},
        ${lessonsLearned},
        ${nextSteps}
      )
      RETURNING id
    )
    INSERT INTO project_emergency_contacts (
      project_id,
      contact_name,
      contact_phone,
      relationship
    )
    SELECT
      id,
      ${emergencyContactName},
      ${emergencyContactPhone},
      ${emergencyContactRelationship}
    FROM inserted_project
    RETURNING project_id
  `;
  const projectId = rows[0]?.project_id ? String(rows[0].project_id) : null;

  // If judging is already scheduled, give this team its General pitch slot(s)
  // right after the response is sent, so a submission rush isn't slowed down.
  if (projectId) {
    after(async () => {
      try {
        await scheduleTeams([projectId], await getGeneralPassesSafe(DEFAULT_ROOMS.length));
      } catch (error) {
        console.error("Couldn't schedule a late submission", projectId, error);
      }
    });
  }

  // Show the new project right away on this instance's cached project list.
  invalidate(CACHE_KEYS.hackerProjects, CACHE_KEYS.projectRows);
  redirect("/hacker/projects");
}
