# Judge portal (`/judging`)

In-person judging desk for HackCanada. Judges review projects in a locked track, mark reviewed or skip, and optionally leave notes. Votes sync to Neon when online.

## Judge link

Share one private URL per judge and stream:

```
/judging?code=J42&stream=google-build-with-ai-track
```

| Param | Required | Purpose |
|-------|----------|---------|
| `code` | Yes (for sync) | Judge identity stamped on every vote |
| `stream` | Yes (recommended) | Locks the judge to one track — stream tabs hidden |
| `projects` | No | Comma-separated project IDs — client-only assignment filter |
| `room` | No | General room desk, e.g. `Room 103`: only the teams scheduled to pitch General in that room, at their real schedule times. Implies `stream=general`. |

### General judging

Every project is in General (`lib/general-track.ts`). **Admin → Schedule → General judging** sets how many times each team is judged there: 1×, 2×, 3× or a custom number up to the room count. Applying it rebuilds the pitch schedule as a rotation (`lib/judging/general-rotation.ts`). Each team pitches once per round, in a different room each round, and no room is double-booked. The card links one desk per room (`/judging?code=general-room-103&stream=general&room=Room%20103`) and tracks how many teams have been reviewed in General by N different judges.

Example: `/judging?code=J42&stream=google-build-with-ai-track&projects=abc,def`

## Sponsor judging (`/sponsor/judging`)

Sponsors don't judge every project in their track. Instead:

0. Each sponsor gets a personal link from **Admin → Sponsors** (copy icon on their row): `/sponsor/start?s=<sponsor id>`. It stores the sponsor in an httpOnly cookie (`lib/sponsor/identity.ts`), and every sponsor page and `/api/sponsor/*` call uses it. Without it the portal asks for their link. The seeded demo sponsor is only a local-dev fallback.
1. An organizer assigns each sponsor a track and opens the selection window from **Admin → Sponsors** (default 60 min, 10 picks).
2. Each sponsor sees the projects in their track and picks up to N. The window, track, limit and lock are enforced by `POST /api/sponsor/picks`.
3. The sponsor can **lock in** early (`POST /api/sponsor/picks/lock`); otherwise picks lock when the window closes. Organizers can **Unlock** a sponsor from Admin → Sponsors. Changing a sponsor's track clears their picks.
   Per sponsor, organizers can also set a **pick limit** (overrides the global one), give **extra time** (+5/+10/+15 min, moves only that sponsor's deadline), and **Manage picks** — add/remove projects for them even after the window closes or they've locked in (track and limit still apply).
4. Once picks are final, **Start judging** opens this desk as
   `/judging?code=sponsor-<company>&stream=<track>&projects=<picked ids>`.

Data: `sponsors.track`, `sponsors.picks_locked_at`, `sponsor_project_picks` (migration `0002_sponsor_track_picks`); `sponsors.max_picks`, `sponsors.extra_minutes` (migration `0003_sponsor_overrides`); window config in `judging_event_config` key `sponsor_selection`. Rooms come from `projects.room`, set in **Admin → Submissions**.

## Flow

1. Open link → current project + project list (search, To judge / Done / All)
2. **Mark reviewed** (`J`) or **Skip** (`S`, optional reason); **Pick winner** (`W`); `←` `→` browse
3. Auto-advances to next unreviewed project, with an Undo toast
4. Notes debounce-sync to `judgments.notes`

On phones the project list opens from the counter button in the header.

No login, no organizer UI, no multi-round voting.

## Data

- **Projects** — `projects` table in Neon (requires `DATABASE_URL`)
- **Votes** — `judgments` table (`action`: `reviewed`, `skipped`, `unmarked`, `notes`)
- **Offline** — localStorage queue flushes via `POST /api/judgments`

## Env

```bash
DATABASE_URL=postgresql://...
JUDGING_SCHEDULE_OFFSET_MINUTES=0   # Optional; shifts displayed slot times
```

Schedule offset also lives in `judging_event_config` key `schedule`. Organizers set it from **Admin → Schedule → Judges running behind**. Judges poll `/api/judging-config` about every 10s so the delay appears without a refresh.

## API

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/judgments` | GET | Hydrate judge state for stream + round |
| `/api/judgments` | POST | Upsert marks / notes |
| `/api/judging-config` | GET | Schedule offset + server clock |
| `/api/judging-config` | PATCH | Organizer sets schedule offset (`scheduleOffsetMinutes` or `addMinutes`) |
| `/api/sponsor/picks` | GET / POST | Sponsor selection window + picks; pick/unpick a project |
| `/api/sponsor/picks/lock` | POST | Sponsor locks in their picks early |
| `/api/admin/sponsor-selection` | GET / PATCH | Organizer opens/resets the window, sets max picks and duration |
| `/api/admin/sponsors` | GET | Sponsors with track, pick count and lock state |
| `/api/admin/sponsors/[id]` | PATCH | Set a sponsor's track (`{ track }`), unlock (`{ unlock: true }`), or overrides (`{ maxPicks: n \| null, extraMinutes: n }`) |
| `/api/admin/sponsors/[id]/picks` | GET / POST | Organizer views / adds / removes a sponsor's picks (ignores window and lock) |

## Load and caching

Built to hold ~1,000 concurrent users (`npm run load:test`, see `scripts/load-test.mjs`):

- Hot reads go through `lib/server-cache.ts` (per-instance memo + in-flight dedupe + serve-stale-on-error): schedule and judging offset 2s, project lists 10s, schema discovery 60s. Writes on the same instance invalidate; other instances converge within the TTL.
- `GET /api/schedule` also sends `s-maxage=2, stale-while-revalidate=5`; admin views poll `?fresh=1` (no cache).
- Pollers (`hooks/use-live-schedule.ts`) add ±20% jitter and back off to 60s on errors.
- No DDL on request paths: `ensureJudgingTables` does one catalog check per instance; submission schema lives in `db/projects.sql`.
- Load tests write judgments with `judge_id` `loadtest-*`; remove them with `npm run load:test -- --cleanup`.

## Key files

```
app/judging/
  page.tsx              Server load + search params
  judging-portal.tsx    Main client orchestrator (state, sync, keyboard)

components/judging/
  desk-header.tsx       Stream, progress, delay + sync status
  project-queue.tsx     Searchable/filterable project list (sidebar + mobile sheet)
  project-panel.tsx     Current project: status, time, location, tracks, description
  judge-notes-panel.tsx Private notes + optional rating
  decision-bar.tsx      Reviewed / Skip (with reason) / Winner / Undo
  desk-notice.tsx       Live-elsewhere, break, stream-complete notices
  delay-control.tsx     Shared "schedule pace" offset

lib/judging/
  get-data.ts           Projects, streams, slots from DB
  offline-queue.ts      Sync queue + flush
  storage.ts            Per-stream localStorage
  slots.ts              Live/upcoming/done derivation
```

## Tests

```bash
cd client && npm test
```

Coverage: format, slots, streams, slot-generation, offline-queue.

## Querying results

There is no in-app results dashboard. Tally votes in SQL, e.g.:

```sql
SELECT stream_id, action, COUNT(*)
FROM judgments
WHERE round = 1
GROUP BY stream_id, action;
```
