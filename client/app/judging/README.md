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

Example: `/judging?code=J42&stream=google-build-with-ai-track&projects=abc,def`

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
