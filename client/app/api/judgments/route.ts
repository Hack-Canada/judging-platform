import { ensureJudgingTables } from "@/lib/judging/db-setup";
import { getSql } from "@/lib/db";

/** Marks per request; a desk's offline backlog is far smaller. */
const MAX_ITEMS = 1000;
/** Marks per database transaction. */
const CHUNK_ITEMS = 100;

type SyncItem = {
  syncKey?: string;
  judgeId: string;
  streamId: string;
  projectId: string;
  round?: number;
  action: string;
  notes?: string;
  skipReason?: string | null;
  winner?: boolean;
  rating?: number | null;
  clientTimestamp: string;
};

function itemRating(item: SyncItem): number | null {
  if (item.rating === null || item.rating === undefined) return null;
  const n = Math.round(Number(item.rating));
  if (!Number.isFinite(n) || n < 1 || n > 5) return null;
  return n;
}

function itemRound(item: SyncItem): number {
  const n = Number(item.round ?? 1);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
}

function itemSyncKey(item: SyncItem): string {
  const round = itemRound(item);
  return item.syncKey ?? `${item.judgeId}:${item.streamId}:${item.projectId}:r${round}`;
}

/** Hydrate judge state for a stream + round from authoritative judgments table. */
export async function GET(request: Request) {
  if (!process.env.DATABASE_URL) {
    return Response.json({ items: [] });
  }

  const url = new URL(request.url);
  const judgeId = url.searchParams.get("judgeId")?.trim();
  const streamId = url.searchParams.get("streamId")?.trim();
  const round = Math.max(1, Math.floor(Number(url.searchParams.get("round") ?? 1)));

  if (!judgeId || !streamId) {
    return Response.json({ error: "judgeId and streamId are required" }, { status: 400 });
  }

  try {
    await ensureJudgingTables();
    const sql = getSql();
    const rows = await sql`
      SELECT project_id, action, skip_reason, notes, winner_pick, rating, client_timestamp
      FROM judgments
      WHERE judge_id = ${judgeId}
        AND stream_id = ${streamId}
        AND round = ${round}
    `;
    return Response.json({ items: rows });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to load judgments" },
      { status: 500 }
    );
  }
}

/**
 * Authoritative store: `judgments` (composite PK incl. round).
 * Upserts only when incoming client_timestamp >= existing row (offline retries may arrive out of order).
 * judging_sync_log is append-only audit, never read for state.
 */
export async function POST(request: Request) {
  if (!process.env.DATABASE_URL) {
    try {
      const body = (await request.json()) as { items?: SyncItem[] };
      const items = body.items ?? [];
      return Response.json({
        ok: true,
        syncedKeys: items.map((i) => itemSyncKey(i)),
      });
    } catch {
      return Response.json({ error: "Invalid body" }, { status: 400 });
    }
  }

  try {
    const body = (await request.json()) as { items?: SyncItem[] };
    const items = body.items ?? [];
    if (!items.length) {
      return Response.json({ ok: true, syncedKeys: [] });
    }

    if (items.length > MAX_ITEMS) {
      return Response.json(
        { error: `Send at most ${MAX_ITEMS} marks at a time.` },
        { status: 413 }
      );
    }

    await ensureJudgingTables();
    const sql = getSql();
    const syncedKeys: string[] = [];
    // Every write for a chunk goes to the database in one transaction (one
    // round trip) instead of two awaited queries per mark. Order within the
    // transaction matches the old loop, so the timestamp rules are unchanged.
    let queries: ReturnType<typeof sql>[] = [];
    let pendingKeys: string[] = [];
    const flush = async () => {
      if (queries.length) await sql.transaction(queries);
      syncedKeys.push(...pendingKeys);
      queries = [];
      pendingKeys = [];
    };

    for (const item of items) {
      if (!item.judgeId || !item.streamId || !item.projectId || !item.action) continue;
      // A bad timestamp would fail the whole transaction (and the desk would
      // retry it forever); leave it out like any other malformed mark.
      if (!Number.isFinite(Date.parse(item.clientTimestamp))) continue;

      const round = itemRound(item);
      const syncKey = itemSyncKey(item);

      if (item.action === "notes") {
        queries.push(sql`
          INSERT INTO judgments (
            judge_id, stream_id, project_id, round, action, skip_reason, notes, client_timestamp
          ) VALUES (
            ${item.judgeId},
            ${item.streamId},
            ${item.projectId},
            ${round},
            'notes',
            NULL,
            ${item.notes ?? null},
            ${item.clientTimestamp}
          )
          ON CONFLICT (judge_id, stream_id, project_id, round) DO UPDATE SET
            notes = EXCLUDED.notes,
            client_timestamp = EXCLUDED.client_timestamp,
            updated_at = now()
          WHERE judgments.client_timestamp <= EXCLUDED.client_timestamp
        `);
      } else if (item.action === "winner") {
        // Field-level update: never clobbers the review/skip action.
        queries.push(sql`
          INSERT INTO judgments (
            judge_id, stream_id, project_id, round, action, skip_reason, notes, winner_pick, client_timestamp
          ) VALUES (
            ${item.judgeId},
            ${item.streamId},
            ${item.projectId},
            ${round},
            'winner',
            NULL,
            ${item.notes ?? null},
            ${item.winner ?? false},
            ${item.clientTimestamp}
          )
          ON CONFLICT (judge_id, stream_id, project_id, round) DO UPDATE SET
            winner_pick = EXCLUDED.winner_pick,
            client_timestamp = EXCLUDED.client_timestamp,
            updated_at = now()
          WHERE judgments.client_timestamp <= EXCLUDED.client_timestamp
        `);
      } else if (item.action === "rating") {
        queries.push(sql`
          INSERT INTO judgments (
            judge_id, stream_id, project_id, round, action, skip_reason, notes, rating, client_timestamp
          ) VALUES (
            ${item.judgeId},
            ${item.streamId},
            ${item.projectId},
            ${round},
            'rating',
            NULL,
            ${item.notes ?? null},
            ${itemRating(item)},
            ${item.clientTimestamp}
          )
          ON CONFLICT (judge_id, stream_id, project_id, round) DO UPDATE SET
            rating = EXCLUDED.rating,
            client_timestamp = EXCLUDED.client_timestamp,
            updated_at = now()
          WHERE judgments.client_timestamp <= EXCLUDED.client_timestamp
        `);
      } else if (item.action === "unmarked") {
        queries.push(sql`
          DELETE FROM judgments
          WHERE judge_id = ${item.judgeId}
            AND stream_id = ${item.streamId}
            AND project_id = ${item.projectId}
            AND round = ${round}
            AND client_timestamp <= ${item.clientTimestamp}
        `);
      } else {
        queries.push(sql`
          INSERT INTO judgments (
            judge_id, stream_id, project_id, round, action, skip_reason, notes, winner_pick, rating, client_timestamp
          ) VALUES (
            ${item.judgeId},
            ${item.streamId},
            ${item.projectId},
            ${round},
            ${item.action},
            ${item.skipReason ?? null},
            ${item.notes ?? null},
            ${item.winner ?? false},
            ${itemRating(item)},
            ${item.clientTimestamp}
          )
          ON CONFLICT (judge_id, stream_id, project_id, round) DO UPDATE SET
            action = EXCLUDED.action,
            skip_reason = EXCLUDED.skip_reason,
            notes = COALESCE(EXCLUDED.notes, judgments.notes),
            winner_pick = COALESCE(${item.winner ?? null}::boolean, judgments.winner_pick),
            rating = COALESCE(${itemRating(item)}::int, judgments.rating),
            client_timestamp = EXCLUDED.client_timestamp,
            updated_at = now()
          WHERE judgments.client_timestamp <= EXCLUDED.client_timestamp
        `);
      }

      queries.push(sql`
        INSERT INTO judging_sync_log (
          judge_id, stream_id, project_id, round, action, skip_reason, notes, winner_pick, rating, client_timestamp
        ) VALUES (
          ${item.judgeId},
          ${item.streamId},
          ${item.projectId},
          ${round},
          ${item.action},
          ${item.skipReason ?? null},
          ${item.notes ?? null},
          ${item.winner ?? null},
          ${itemRating(item)},
          ${item.clientTimestamp}
        )
      `);

      pendingKeys.push(syncKey);
      if (pendingKeys.length >= CHUNK_ITEMS) await flush();
    }
    await flush();

    return Response.json({ ok: true, syncedKeys });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Sync failed" },
      { status: 500 }
    );
  }
}
