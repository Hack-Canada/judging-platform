// Populates the database with a realistic test event.
//
//   - Organizer tracks "Track #1" … "Track #10"
//   - N projects (default 60), each entered in a random 1–10 tracks, so some
//     pick one track and some pick all of them
//   - 8 judging rooms (Room 101–108): every project gets a room, and the
//     whole pitch schedule is rebuilt as the General rotation: every team
//     (test and real) pitches General N times, each in a different room. N is
//     the Admin → Schedule → General judging setting (default 1).
//   - 20 judges, 2 per track: one sponsor judge (also a row in `sponsors`
//     with that track) and one general judge. Judges are desk links:
//     /judging?code=<code>&stream=track-<n> locks the desk to their track.
//
// Everything is tagged so it can be removed: projects and sponsors are named
// "[sim] …" (same prefix as scripts/simulate-submissions.mjs) and judge codes
// start with "sim-". Real rows are never touched.
//
//   npm run db:populate -- --dry-run                 # print the plan only
//   npm run db:populate -- --yes                     # replace any previous run
//   npm run db:populate -- --yes --projects 120 --seed 7
//   npm run db:populate -- --yes --cleanup           # remove the test event
//
// Re-running replaces the previous test event in one transaction.

import { randomUUID } from "node:crypto";
import { neon } from "@neondatabase/serverless";

const SIM_PREFIX = "[sim] ";
const JUDGE_PREFIX = "sim-";
const TRACK_COUNT = 10;
const TRACKS = Array.from({ length: TRACK_COUNT }, (_, i) => `Track #${i + 1}`);
const GENERAL_TRACK = "General"; // lib/general-track.ts
// Keep in sync with DEFAULT_ROOMS in lib/schedule.ts.
const ROOMS = Array.from({ length: 8 }, (_, i) => `Room ${101 + i}`);
const SLOT_MINUTES = 5; // DEFAULT_DURATION_MINUTES in lib/schedule.ts
const TRACKS_CONFIG_KEY = "tracks"; // lib/tracks.ts CONFIG_KEY
const GENERAL_CONFIG_KEY = "general_judging"; // lib/judging/general-config.ts

// --- Args ------------------------------------------------------------------

function parseArgs(argv) {
  const opts = {
    projects: 60,
    seed: 1,
    base: "http://localhost:3000",
    dryRun: false,
    yes: false,
    cleanup: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const [flag, inline] = argv[i].split("=", 2);
    const value = () => inline ?? argv[++i];
    const int = (min, max) => {
      const n = Number(value());
      if (!Number.isInteger(n) || n < min || n > max) {
        throw new Error(`${flag} needs a whole number from ${min} to ${max}`);
      }
      return n;
    };
    switch (flag) {
      case "--projects": opts.projects = int(1, 2000); break;
      case "--seed": opts.seed = int(0, 2 ** 31); break;
      case "--base": opts.base = value().replace(/\/$/, ""); break;
      case "--dry-run": opts.dryRun = true; break;
      case "--yes": opts.yes = true; break;
      case "--cleanup": opts.cleanup = true; break;
      case "--help":
      case "-h":
        console.log(
          "Usage: npm run db:populate -- [--dry-run] [--yes] [--cleanup] [--projects N] [--seed N] [--base URL]",
        );
        process.exit(0);
      default:
        throw new Error(`Unknown flag: ${argv[i]}`);
    }
  }
  return opts;
}

// --- Seeded randomness -------------------------------------------------------

function createRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min, max) => min + Math.floor(next() * (max - min + 1));
  const pick = (list) => list[Math.floor(next() * list.length)];
  const shuffle = (list) => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  return { next, int, pick, shuffle, chance: (p) => next() < p };
}

// --- Fake data ---------------------------------------------------------------

const ADJECTIVES = ["Swift", "Quiet", "Bright", "Maple", "Polar", "Lucid", "Nimbus", "Echo", "Cedar", "Pixel", "Harbor", "Aurora", "Granite", "Tidal", "Copper", "Boreal"];
const NOUNS = ["Ledger", "Compass", "Relay", "Garden", "Beacon", "Pulse", "Forge", "Lens", "Signal", "Canvas", "Orbit", "Atlas", "Harvest", "Bridge", "Sprout", "Lantern"];
const FIRST = ["Ava", "Noah", "Priya", "Liam", "Mei", "Omar", "Zoe", "Ethan", "Aisha", "Lucas", "Sofia", "Kenji", "Maya", "Arjun", "Chloe", "Daniel"];
const LAST = ["Tremblay", "Singh", "Chen", "Roy", "Martin", "Ali", "Nguyen", "Gagnon", "Patel", "Wilson", "Kim", "Côté", "Lavoie", "Okafor", "Haddad", "Fraser"];
const STACKS = ["Next.js, Postgres", "React Native, Firebase", "Python, FastAPI", "Rust, WebAssembly", "Swift, Core ML", "Go, Redis", "Flutter, Supabase", "Vue, Django"];
const PITCHES = ["Turns messy data into a clear next step.", "A friendlier way to coordinate volunteers.", "Real-time alerts for people who need them most.", "Helps students study smarter, not longer.", "Makes city services one tap away."];
const SENTENCES = [
  "The team interviewed hackers on site to shape the problem.",
  "It works offline and syncs when the network comes back.",
  "The prototype handles the happy path end to end.",
  "Most of the time went into the data pipeline and the map view.",
  "Accessibility was a priority from the first sketch.",
];
const RELATIONSHIPS = ["Parent", "Sibling", "Friend", "Partner", "Roommate"];

const slugify = (v) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const pad = (n) => String(n).padStart(2, "0");

function paragraph(rng, sentences) {
  return Array.from({ length: sentences }, () => rng.pick(SENTENCES)).join(" ");
}

// --- General rotation --------------------------------------------------------
// Same layout as buildGeneralRotation in lib/judging/general-rotation.ts (keep
// in sync): in round k team i pitches in room (i + k) mod R at position
// floor(i / R); rounds run back to back.

function generalRotation(projects, passes, slotMinutes = SLOT_MINUTES) {
  if (!projects.length) return [];
  const R = ROOMS.length;
  const rounds = Math.min(R, Math.max(1, passes));
  const perRound = Math.ceil(projects.length / R);
  // 10:00 local on the earliest submission day (defaultScheduleStart).
  const times = projects.map((p) => Date.parse(p.submitted_at)).filter(Number.isFinite);
  const start = new Date(times.length ? Math.min(...times) : Date.now());
  start.setHours(10, 0, 0, 0);
  const slots = [];
  for (let k = 0; k < rounds; k++) {
    projects.forEach((p, i) => {
      slots.push({
        project_id: p.id,
        room: ROOMS[(i + k) % R],
        track: `General · Round ${k + 1}`,
        scheduled_at: new Date(start.getTime() + (k * perRound + Math.floor(i / R)) * slotMinutes * 60_000).toISOString(),
        duration_minutes: slotMinutes,
      });
    });
  }
  return slots;
}

function buildEvent(opts) {
  const rng = createRng(opts.seed);

  const projects = Array.from({ length: opts.projects }, (_, i) => {
    const n = i + 1;
    const name = `${rng.pick(ADJECTIVES)} ${rng.pick(NOUNS)}`;
    const slug = `${slugify(name)}-${n}`;
    const room = ROOMS[i % ROOMS.length];
    // Uniform 1–10, in random order (the first track is the pitch's track),
    // plus General: every project is entered in it (lib/general-track.ts).
    const picked = rng.shuffle(TRACKS).slice(0, rng.int(1, TRACK_COUNT));
    const tracks = [...picked, GENERAL_TRACK];
    const members = Array.from({ length: rng.int(1, 4) }, () => `${rng.pick(FIRST)} ${rng.pick(LAST)}`);
    return {
      id: randomUUID(),
      project_name: `${SIM_PREFIX}${name} #${n}`,
      tracks,
      members,
      submitter_name: members[0],
      submitter_email: `sim.project.${n}@example.com`,
      elevator_pitch: rng.pick(PITCHES),
      full_description: paragraph(rng, 3),
      built_with: rng.pick(STACKS),
      git_repo: `https://github.com/sim-team/${slug}`,
      live_post_demo: rng.chance(0.7) ? `https://${slug}.vercel.app/` : null,
      youtube_demo: rng.chance(0.6) ? `https://youtu.be/sim${pad(n)}` : null,
      challenges_faced: rng.chance(0.7) ? paragraph(rng, 2) : null,
      lessons_learned: rng.chance(0.6) ? paragraph(rng, 2) : null,
      next_steps: rng.chance(0.5) ? paragraph(rng, 1) : null,
      room,
      contact: {
        contact_name: `${rng.pick(FIRST)} ${rng.pick(LAST)}`,
        contact_phone: `555-01${pad(n % 100)}`,
        relationship: rng.pick(RELATIONSHIPS),
      },
    };
  });

  const sponsors = TRACKS.map((track, i) => ({
    company_name: `${SIM_PREFIX}Sponsor #${i + 1}`,
    contact_name: `Sponsor Judge ${i + 1}`,
    contact_email: `sim-sponsor-${i + 1}@example.com`,
    track,
  }));

  // Two judges per track: the track's sponsor judge and one general judge.
  const judges = TRACKS.flatMap((track, i) => [
    { code: `${JUDGE_PREFIX}sponsor-${pad(i + 1)}`, kind: "Sponsor", track, sponsor: sponsors[i].company_name },
    { code: `${JUDGE_PREFIX}judge-${pad(i + 1)}`, kind: "General", track, sponsor: null },
  ]).map((j) => ({ ...j, link: `${opts.base}/judging?code=${j.code}&stream=${slugify(j.track)}` }));

  return { projects, sponsors, judges };
}

// --- DB --------------------------------------------------------------------

async function existingTables(sql, names) {
  const rows = await sql`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = ANY(${names})`;
  return new Set(rows.map((r) => r.table_name));
}

async function assertProjectColumns(sql) {
  const needed = ["room", "elevator_pitch", "full_description", "built_with", "git_repo", "live_post_demo", "youtube_demo", "challenges_faced", "lessons_learned", "next_steps", "submitter_name", "submitter_email"];
  const rows = await sql`
    SELECT column_name FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'projects'`;
  const have = new Set(rows.map((r) => r.column_name));
  const missing = needed.filter((c) => !have.has(c));
  if (missing.length) throw new Error(`projects is missing ${missing.join(", ")}. Apply client/db/projects.sql first.`);
}

/** DELETE statements for a previous test event, in dependency order. */
function cleanupQueries(sql, tables) {
  const like = `${SIM_PREFIX}%`;
  const q = [];
  if (tables.has("judgments")) {
    q.push(sql`
      DELETE FROM judgments
      WHERE judge_id LIKE ${JUDGE_PREFIX + "%"}
         OR project_id IN (SELECT id::text FROM projects WHERE project_name LIKE ${like})
      RETURNING 'judgments' AS t`);
  }
  if (tables.has("sponsor_project_picks")) {
    q.push(sql`
      DELETE FROM sponsor_project_picks
      WHERE project_id IN (SELECT id FROM projects WHERE project_name LIKE ${like})
      RETURNING 'picks' AS t`);
  }
  if (tables.has("sponsors")) {
    // Their picks and booth assignments cascade.
    q.push(sql`DELETE FROM sponsors WHERE company_name LIKE ${like} RETURNING 'sponsors' AS t`);
  }
  // Emergency contacts and schedule slots cascade.
  q.push(sql`DELETE FROM projects WHERE project_name LIKE ${like} RETURNING 'projects' AS t`);
  // Clear organizer tracks only if they're still exactly the test list.
  q.push(sql`
    DELETE FROM judging_event_config
    WHERE key = ${TRACKS_CONFIG_KEY} AND value = ${JSON.stringify({ tracks: TRACKS })}::jsonb
    RETURNING 'tracks' AS t`);
  return q;
}

function insertQueries(sql, event, tables) {
  const q = [];
  q.push(sql`
    INSERT INTO judging_event_config (key, value, updated_at)
    VALUES (${TRACKS_CONFIG_KEY}, ${JSON.stringify({ tracks: TRACKS })}::jsonb, now())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`);

  // The contact goes to its own table below.
  const projectRows = event.projects.map((p) => {
    const row = { ...p };
    delete row.contact;
    return row;
  });
  q.push(sql`
    INSERT INTO projects (
      id, project_name, tracks, members, submitter_name, submitter_email, submitted_at,
      elevator_pitch, full_description, built_with, git_repo, live_post_demo, youtube_demo,
      challenges_faced, lessons_learned, next_steps, room
    )
    SELECT
      r.id, r.project_name, r.tracks, r.members, r.submitter_name, r.submitter_email, now(),
      r.elevator_pitch, r.full_description, r.built_with, r.git_repo, r.live_post_demo, r.youtube_demo,
      r.challenges_faced, r.lessons_learned, r.next_steps, r.room
    FROM jsonb_to_recordset(${JSON.stringify(projectRows)}::jsonb) AS r(
      id uuid, project_name text, tracks text[], members text[], submitter_name text,
      submitter_email text, elevator_pitch text, full_description text, built_with text,
      git_repo text, live_post_demo text, youtube_demo text, challenges_faced text,
      lessons_learned text, next_steps text, room text
    )`);

  if (tables.has("project_emergency_contacts")) {
    const rows = event.projects.map((p) => ({ project_id: p.id, ...p.contact }));
    q.push(sql`
      INSERT INTO project_emergency_contacts (project_id, contact_name, contact_phone, relationship)
      SELECT r.project_id, r.contact_name, r.contact_phone, r.relationship
      FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS r(
        project_id uuid, contact_name text, contact_phone text, relationship text
      )`);
  }

  if (tables.has("schedule_slots")) {
    // Rebuild the whole pitch schedule (all teams) as the General rotation.
    const rows = event.schedule;
    q.push(sql`DELETE FROM schedule_slots`);
    q.push(sql`
      INSERT INTO schedule_slots (project_id, room, track, scheduled_at, duration_minutes)
      SELECT r.project_id, r.room, r.track, r.scheduled_at, r.duration_minutes
      FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS r(
        project_id uuid, room text, track text, scheduled_at timestamptz, duration_minutes int
      )`);
  }

  if (tables.has("sponsors")) {
    q.push(sql`
      INSERT INTO sponsors (company_name, contact_name, contact_email, track)
      SELECT r.company_name, r.contact_name, r.contact_email, r.track
      FROM jsonb_to_recordset(${JSON.stringify(event.sponsors)}::jsonb) AS r(
        company_name text, contact_name text, contact_email text, track text
      )`);
  }
  return q;
}

function tally(results) {
  const counts = {};
  for (const rows of results) for (const r of rows) if (r.t) counts[r.t] = (counts[r.t] ?? 0) + 1;
  return counts;
}

// --- Output ----------------------------------------------------------------

function printPlan(event, host) {
  const hist = new Map();
  for (const p of event.projects) hist.set(p.tracks.length, (hist.get(p.tracks.length) ?? 0) + 1);
  const perTrack = new Map(TRACKS.map((t) => [t, 0]));
  for (const p of event.projects) for (const t of p.tracks) perTrack.set(t, perTrack.get(t) + 1);

  console.log(`Target DB: ${host}`);
  console.log(`\nTracks (${TRACKS.length}): ${TRACKS.join(", ")}`);
  console.log(`Rooms (${ROOMS.length}): ${ROOMS.join(", ")}`);
  console.log(`\nProjects: ${event.projects.length}, named "${SIM_PREFIX}…"`);
  console.log("  tracks picked → projects");
  for (let k = 1; k <= TRACK_COUNT; k++) console.log(`  ${String(k).padStart(2)} → ${hist.get(k) ?? 0}`);
  console.log("  projects per track: " + TRACKS.map((t) => `${t.replace("Track ", "")}=${perTrack.get(t)}`).join(" "));
  console.log(`\nSponsors: ${event.sponsors.length} ("${SIM_PREFIX}Sponsor #1–#10"), one per track`);
}

function printJudges(event) {
  console.log(`\nJudges: ${event.judges.length} (2 per track)\n`);
  console.log("| Track | Judge | Type | Desk link |");
  console.log("|---|---|---|---|");
  for (const j of event.judges) {
    console.log(`| ${j.track} | ${j.code} | ${j.kind}${j.sponsor ? ` (${j.sponsor})` : ""} | ${j.link} |`);
  }
}

// --- Main ------------------------------------------------------------------

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const url = process.env.DATABASE_URL;
  const host = url ? new URL(url).host : "(DATABASE_URL not set)";

  if (opts.cleanup) {
    console.log(`Target DB: ${host}`);
    console.log(`Plan: remove "${SIM_PREFIX}" projects and sponsors, "${JUDGE_PREFIX}" judges' marks, and the Track #1–#10 list.`);
    if (opts.dryRun) return;
    if (!opts.yes) throw new Error("Refusing to delete without --yes.");
    if (!url) throw new Error("DATABASE_URL is not set. Add it to client/.env.local first.");
    const sql = neon(url);
    const tables = await existingTables(sql, ["judgments", "sponsor_project_picks", "sponsors"]);
    console.log("Removed:", tally(await sql.transaction(cleanupQueries(sql, tables))));
    return;
  }

  const event = buildEvent(opts);
  printPlan(event, host);
  printJudges(event);

  if (opts.dryRun) {
    console.log("\nDry run: nothing written.");
    return;
  }
  if (!opts.yes) throw new Error("Refusing to write without --yes. Re-run with --dry-run to preview, or --yes to proceed.");
  if (!url) throw new Error("DATABASE_URL is not set. Add it to client/.env.local first.");

  const sql = neon(url);
  await assertProjectColumns(sql);
  const tables = await existingTables(sql, [
    "judgments", "sponsor_project_picks", "sponsors", "project_emergency_contacts", "schedule_slots", "judging_event_config",
  ]);
  if (!tables.has("judging_event_config")) {
    throw new Error("judging_event_config doesn't exist yet. Open /judging once (it creates the judging tables), then re-run.");
  }

  // General rotation over every team: real ones (as Admin orders them) plus this run's.
  const [config] = await sql`SELECT value FROM judging_event_config WHERE key = ${GENERAL_CONFIG_KEY}`;
  const passes = Math.min(ROOMS.length, Math.max(1, Math.round(Number(config?.value?.passes) || 1)));
  const realProjects = await sql`
    SELECT id, submitted_at FROM projects
    WHERE project_name NOT LIKE ${SIM_PREFIX + "%"}
    ORDER BY submitted_at ASC NULLS LAST, project_name ASC`;
  const now = new Date().toISOString();
  const simProjects = [...event.projects]
    .sort((a, b) => a.project_name.localeCompare(b.project_name))
    .map((p) => ({ id: p.id, submitted_at: now }));
  event.schedule = generalRotation([...realProjects, ...simProjects], passes);

  const started = performance.now();
  const results = await sql.transaction([...cleanupQueries(sql, tables), ...insertQueries(sql, event, tables)]);
  const removed = tally(results);
  console.log(
    `\nDone in ${((performance.now() - started) / 1000).toFixed(1)}s.` +
      (Object.keys(removed).length ? ` Replaced a previous run (${JSON.stringify(removed)}).` : ""),
  );
  console.log(`Wrote ${event.projects.length} projects, ${event.sponsors.length} sponsors, ${TRACKS.length} tracks.`);
  if (tables.has("schedule_slots")) {
    console.log(
      `Rebuilt the pitch schedule: ${event.schedule.length} General pitches, ` +
        (passes === 1 ? "every team in one room" : `every team in ${passes} different rooms`) +
        " (Admin → Schedule → General judging).",
    );
  } else {
    console.log("  (schedule_slots doesn't exist; skipped pitch slots)");
  }
  console.log("Remove it all with: npm run db:populate -- --yes --cleanup");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
